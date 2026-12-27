import unittest
from unittest.mock import patch

from backend import test_backend
from backend.database import SessionLocal, User, hash_password


class FinalAuthenticationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        test_backend.BackendTests.setUpClass()
        cls.client = test_backend.BackendTests.client
        with SessionLocal() as db:
            for key, role in (("principal-a", "user"), ("principal-b", "user"), ("principal-mod", "moderator")):
                db.add(User(id=key, email=f"{key}@example.test", role=role,
                            password_hash=hash_password("isolated-fixture"), is_verified=True))
            db.commit()

    @classmethod
    def tearDownClass(cls):
        test_backend.BackendTests.tearDownClass()

    def bearer(self, key, password="isolated-fixture"):
        response = self.client.post("/api/v1/auth/login", json={
            "email": f"{key}@example.test", "password": password,
        })
        self.assertEqual(response.status_code, 200)
        return {"Authorization": "Bearer " + response.json()["access_token"]}

    def test_history_and_moderation_are_scoped(self):
        client = self.client
        headers_a, headers_b = self.bearer("principal-a"), self.bearer("principal-b")
        with SessionLocal() as db:
            from backend.database import Analysis
            db.add(Analysis(id="owned-test-analysis", user_id="principal-a", posting_text="Fixture",
                            final_score=15, risk_label="Low"))
            db.commit()
        self.assertEqual(client.get("/api/v1/history").status_code, 401)
        self.assertEqual(client.get("/api/v1/history", headers={"Authorization": "Bearer jwt_admin_fake"}).status_code, 401)
        self.assertEqual(client.get("/api/v1/history", headers=headers_a).json()["total"], 1)
        self.assertEqual(client.get("/api/v1/history", headers=headers_b).json()["total"], 0)
        self.assertEqual(client.get("/api/v1/history?user_id=principal-a", headers=headers_b).status_code, 403)
        path = "/api/v1/history/owned-test-analysis"
        self.assertEqual(client.get(path, headers=headers_a).status_code, 200)
        self.assertEqual(client.get(path, headers=headers_b).status_code, 404)
        self.assertEqual(client.post("/api/v1/analyze", headers=headers_b,
                                     json={"text": "Fixture", "user_id": "principal-a"}).status_code, 403)
        self.assertEqual(client.get("/api/v1/reports", headers=headers_b).status_code, 403)
        self.assertEqual(client.get("/api/v1/reports", headers=self.bearer("principal-mod")).status_code, 200)
        self.assertEqual(client.get("/api/v1/auth/users", headers=self.bearer("principal-mod")).status_code, 403)

    def test_expired_email_code_is_rejected(self):
        from backend.database.models import EmailChallenge
        with patch("backend.email_auth.send_code") as send:
            email = "expired@example.test"
            self.assertEqual(self.client.post("/api/v1/auth/send-code", json={"email": email}).status_code, 200)
            code = send.call_args.args[1]
        with SessionLocal() as db:
            user = db.query(User).filter_by(email=email).one()
            challenge = db.get(EmailChallenge, (user.id, "verify"))
            challenge.expires_at = 0
            db.commit()
        response = self.client.post("/api/v1/auth/verify-code", json={
            "email": email, "code": code, "password": "isolated-fixture",
        })
        self.assertEqual(response.status_code, 400)

    def test_email_challenge_and_password_reset(self):
        client = self.client
        email = "new-account@example.test"
        with patch("backend.email_auth.send_code") as send:
            response = client.post("/api/v1/auth/send-code", json={"email": email})
            self.assertEqual(response.status_code, 200)
            self.assertNotIn("dev_code", response.json())
            code = send.call_args.args[1]
            self.assertEqual(client.post("/api/v1/auth/send-code", json={"email": email}).status_code, 429)
            payload = {"email": email, "code": code, "password": "new-fixture-password"}
            wrong = "000000" if code != "000000" else "111111"
            self.assertEqual(client.post("/api/v1/auth/verify-code",
                                         json={**payload, "code": wrong}).status_code, 400)
            self.assertEqual(client.post("/api/v1/auth/verify-code", json=payload).status_code, 200)
            self.assertEqual(client.post("/api/v1/auth/verify-code", json=payload).status_code, 400)
            old_headers = self.bearer("new-account", "new-fixture-password")
            self.assertEqual(client.post("/api/v1/auth/reset/request", json={"email": email}).status_code, 202)
            reset = {"email": email, "code": send.call_args.args[1], "new_password": "changed-fixture-password"}
            self.assertEqual(client.post("/api/v1/auth/reset/confirm", json=reset).status_code, 200)
            self.assertEqual(client.post("/api/v1/auth/reset/confirm", json=reset).status_code, 400)
            self.assertEqual(client.get("/api/v1/history", headers=old_headers).status_code, 401)
            self.bearer("new-account", "changed-fixture-password")
        with patch.dict("os.environ", {"SMTP_HOST": "", "SMTP_FROM": ""}):
            self.assertEqual(client.post("/api/v1/auth/send-code",
                                         json={"email": "unsent@example.test"}).status_code, 503)
        with SessionLocal() as db:
            self.assertIsNone(db.query(User).filter_by(email="unsent@example.test").first())
