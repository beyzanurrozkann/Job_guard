from io import BytesIO
from pathlib import Path
from PIL import Image
import os
import tempfile
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient


def png_fixture():
    buffer = BytesIO()
    Image.new("RGB", (2, 2), "white").save(buffer, format="PNG")
    return buffer.getvalue()


_test_database_directory = tempfile.TemporaryDirectory(prefix="job-guard-test-")
os.environ["DATABASE_URL"] = (
    f"sqlite:///{_test_database_directory.name}/backend-test.sqlite3"
)
os.environ.pop("GEMINI_API_KEY", None)
os.environ["JOB_GUARD_TOKEN_SECRET"] = "unit-test-only-token-signing-secret-32-bytes"

from backend.database import (
    Analysis,
    SessionLocal,
    User,
    hash_password,
    seed_database,
    verify_password,
)
from backend.database.connection import Base, engine
from backend.detection.ml_model import EMSCADMachineLearningModel, TransformerLayer
from backend.detection.rule_engine import RuleEngine
from backend.detection.score_combiner import combine_all_scores
from backend.main import app


class BackendTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        seed_database()
        cls.client = TestClient(app)
        cls.client.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client.__exit__(None, None, None)
        Base.metadata.drop_all(bind=engine)
        engine.dispose()

    def test_imports_healthcheck_and_database_connection(self):
        response = self.client.get("/api/v1/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "healthy")
        self.assertEqual(response.json()["database"]["dialect"], "sqlite")
        self.assertTrue(response.json()["database"]["connected"])

        with SessionLocal() as db:
            self.assertEqual(db.query(User).count(), 4)

    def test_rule_engine_and_score_combination(self):
        text = (
            "Trendyol adına haftada 20.000 TL kazanç. Başvuru için WhatsApp "
            "kullanın ve 650 TL kayıt ücreti yatırın."
        )
        rule_result = RuleEngine().evaluate(text)
        ml_result = EMSCADMachineLearningModel().predict(text)
        bert_result = TransformerLayer().predict_safe(
            text, ml_result["ml_score"], rule_result["rule_score"]
        )
        company_result = {
            "risk_penalty": 45,
            "is_spoofing": True,
            "findings": ["Mock şirket kontrol sonucu."],
        }

        result = combine_all_scores(
            rule_result, ml_result, bert_result, company_result
        )
        self.assertGreaterEqual(rule_result["rule_score"], 40)
        self.assertEqual(result["risk_label"], "High")
        self.assertGreaterEqual(result["final_score"], 70)

    def test_configured_missing_models_are_unavailable(self):
        with tempfile.TemporaryDirectory() as directory:
            missing = str(Path(directory) / "missing")
            with patch.dict(os.environ, {
                "JOB_GUARD_EMSCAD_MODEL": missing,
                "JOB_GUARD_BERT_CHECKPOINT": missing,
            }), self.assertLogs("backend.detection.ml_model", level="WARNING") as logs:
                self.assertFalse(EMSCADMachineLearningModel().predict("Test listing")["available"])
                self.assertFalse(TransformerLayer().predict_safe("Test listing")["available"])
            self.assertEqual(len(logs.output), 2)
            with patch.dict(os.environ, {"JOB_GUARD_BERT_CHECKPOINT": directory}):
                self.assertFalse(TransformerLayer().predict_safe("Test listing")["available"])

    def test_password_hash_verification(self):
        password_hash = hash_password("test-password")
        self.assertTrue(verify_password("test-password", password_hash))
        self.assertFalse(verify_password("incorrect-password", password_hash))

    def test_text_analysis_endpoint_with_mocked_company_provider(self):
        company_result = {
            "company_name": "Acme",
            "target_site": "https://example.com/careers",
            "career_url": "https://example.com/careers",
            "corporate_url": "https://example.com",
            "site_title": "Acme Careers",
            "google_search_url": "https://example.com/search",
            "kariyer_search_url": "https://example.com/jobs",
            "linkedin_search_url": "https://example.com/linkedin",
            "google_jobs_url": "https://example.com/google-jobs",
            "extracted_job_url": None,
            "site_reachable": True,
            "has_career_page": True,
            "has_free_email": False,
            "is_spoofing": False,
            "spoofing_risk": "Low",
            "risk_penalty": 0,
            "findings": ["Mock şirket doğrulaması."],
            "agent_verdict": "Mock provider.",
            "ai_confidence": 0.9,
            "llm_powered": False,
        }
        with patch(
            "backend.main.company_agent.verify_company_online",
            new=AsyncMock(return_value=company_result),
        ):
            response = self.client.post(
                "/api/v1/analyze",
                json={
                    "text": "İşe başlamadan önce 650 TL kayıt ücreti yatırın.",
                },
            )

        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertGreaterEqual(body["final_score"], 0)
        self.assertTrue(body["reasons"])

        with SessionLocal() as db:
            self.assertEqual(
                db.query(Analysis).filter_by(id=body["id"]).count(), 1
            )

    def test_image_upload_without_ocr_provider_does_not_fake_analysis(self):
        response = self.client.post(
            "/api/v1/analyze-image",
            files={"file": ("posting.png", png_fixture(), "image/png")},
        )
        self.assertEqual(response.status_code, 503)
        self.assertIn("OCR", response.json()["detail"])

    def test_image_upload_with_mocked_ocr_provider(self):
        company_result = {
            "company_name": "Acme",
            "target_site": "https://example.com/careers",
            "career_url": "https://example.com/careers",
            "corporate_url": "https://example.com",
            "site_title": "Acme Careers",
            "google_search_url": "https://example.com/search",
            "kariyer_search_url": "https://example.com/jobs",
            "linkedin_search_url": "https://example.com/linkedin",
            "google_jobs_url": "https://example.com/google-jobs",
            "extracted_job_url": None,
            "site_reachable": True,
            "has_career_page": True,
            "has_free_email": False,
            "is_spoofing": False,
            "spoofing_risk": "Low",
            "risk_penalty": 0,
            "findings": ["Mock şirket doğrulaması."],
            "agent_verdict": "Mock provider.",
            "ai_confidence": 0.9,
            "llm_powered": False,
        }
        with (
            patch(
                "backend.main._extract_text_from_image",
                new=AsyncMock(return_value="OCR provider test output"),
            ),
            patch(
                "backend.main.company_agent.verify_company_online",
                new=AsyncMock(return_value=company_result),
            ),
        ):
            response = self.client.post(
                "/api/v1/analyze-image",
                files={"file": ("posting.png", png_fixture(), "image/png")},
            )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["extracted_text"], "OCR provider test output")

    def test_invalid_analysis_and_non_image_upload_return_client_errors(self):
        empty_text = self.client.post("/api/v1/analyze", json={"text": "   "})
        self.assertEqual(empty_text.status_code, 400)

        non_image = self.client.post(
            "/api/v1/analyze-image",
            files={"file": ("posting.txt", b"not-an-image", "text/plain")},
        )
        self.assertEqual(non_image.status_code, 400)

        empty_image = self.client.post(
            "/api/v1/analyze-image",
            files={"file": ("empty.png", b"", "image/png")},
        )
        self.assertEqual(empty_image.status_code, 400)


if __name__ == "__main__":
    unittest.main()
