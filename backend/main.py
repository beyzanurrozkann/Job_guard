import asyncio
import os
import secrets
import uuid
import datetime
import httpx
from io import BytesIO
from PIL import Image
from typing import List, Dict, Any, Optional
from fastapi import FastAPI, HTTPException, status, UploadFile, File, Form, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from backend.email_auth import consume_challenge, issue_challenge
from backend.auth import authenticated_user, check_claimed_user, issue_token, optional_user, require_roles

from backend.schemas import (
    JobPostingRequest,
    AnalysisResponse,
    ReportRequest,
    FeedbackRequest,
    DetectionReason,
    ScoreBreakdown,
    CompanyVerification,
    SimilarReport,
    LoginRequest,
    RegisterRequest,
    SendCodeRequest,
    SendCodeResponse,
    VerifyCodeRequest,
    ResetPasswordRequest,
    UserResponse,
    AuthResponse
)
from backend.detection.rule_engine import RuleEngine
from backend.detection.ml_model import EMSCADMachineLearningModel, TransformerLayer
from backend.detection.company_verifier import CompanyVerificationAgent
from backend.detection.score_combiner import combine_all_scores

from backend.database import (
    get_db,
    seed_database,
    hash_password,
    verify_password,
    User as DBUser,
    Analysis as DBAnalysis,
    Report as DBReport,
    Feedback as DBFeedback,
)
from backend.database.connection import get_db_info

app = FastAPI(
    title="İlanKontrol — Fake Job Posting Detection API",
    description="Çok katmanlı kural motoru, EMSCAD makine öğrenmesi, OCR ve veritabanı destekli sahte iş ilanı tespit platformu.",
    version="1.0.0"
)

# CORS Ayarları
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Servis Nesneleri
rule_engine = RuleEngine()
ml_model = EMSCADMachineLearningModel()
transformer_layer = TransformerLayer()
company_agent = CompanyVerificationAgent(timeout=3.5)

@app.on_event("startup")
async def startup_event():
    """Uygulama açılırken veritabanı tablolarını ve seed verilerini kontrol eder."""
    seed_database(include_demo=os.getenv("JOB_GUARD_SEED_DEMO") == "true")

@app.get("/api/v1/health")
async def health_check():
    database = get_db_info()
    if not database["connected"]:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"status": "unhealthy", "database": database},
        )
    return {
        "status": "healthy",
        "service": "IlanKontrol Backend",
        "database": database,
        "timestamp": datetime.datetime.now().isoformat()
    }

# ==========================================
# 🔐 KİMLİK DOĞRULAMA (AUTH) & E-POSTA
# ==========================================

@app.post("/api/v1/auth/login", response_model=AuthResponse)
async def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """Veritabanı üzerinden kullanıcı girişi ve rol tabanlı token üretimi."""
    email = payload.email.strip().lower()
    user = db.query(DBUser).filter(DBUser.email == email, DBUser.is_active == True).first()

    if not user or not user.is_verified or user.deleted_at is not None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Geçersiz e-posta adresi veya şifre."
        )

    token = issue_token(user)

    return AuthResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse(
            id=user.id,
            full_name=user.full_name,
            email=user.email,
            role=user.role,
            is_active=user.is_active,
            is_verified=user.is_verified,
            created_at=user.created_at.isoformat()
        )
    )

def normalized_email(email: str) -> str:
    email = email.strip().lower()
    if len(email) > 255 or email.count("@") != 1 or any(c.isspace() for c in email) or not all(email.split("@")):
        raise HTTPException(400, "Geçerli bir e-posta adresi giriniz.")
    return email


@app.post("/api/v1/auth/send-code", response_model=SendCodeResponse, response_model_exclude_none=True)
def send_verification_code(payload: SendCodeRequest, db: Session = Depends(get_db)):
    email = normalized_email(payload.email)
    user = db.query(DBUser).filter_by(email=email).first()
    if user and (user.is_verified or not user.is_active or user.deleted_at is not None or user.role != "user"):
        raise HTTPException(400, "Bu hesap için kayıt doğrulaması başlatılamaz.")
    if user is None:
        user = DBUser(id=str(uuid.uuid4()), email=email, full_name=payload.full_name,
                      password_hash=hash_password(secrets.token_urlsafe(32)),
                      role="user", is_active=True, is_verified=False)
        db.add(user)
        db.flush()
    issue_challenge(db, user, "verify")
    return SendCodeResponse(status="success", message="Doğrulama kodu e-posta adresinize gönderildi.")


@app.post("/api/v1/auth/verify-code", response_model=AuthResponse)
def verify_code(payload: VerifyCodeRequest, db: Session = Depends(get_db)):
    user = db.query(DBUser).filter_by(email=normalized_email(payload.email), is_active=True, is_verified=False,
                                     deleted_at=None, role="user").first()
    if not user:
        raise HTTPException(400, "Doğrulama kodu geçersiz veya süresi dolmuş.")
    consume_challenge(db, user, "verify", payload.code)
    user.password_hash = hash_password(payload.password)
    user.is_verified = True
    user.verification_code = None
    token = issue_token(user)
    db.commit()
    return AuthResponse(access_token=token, token_type="bearer", user=UserResponse(
        id=user.id, full_name=user.full_name, email=user.email, role=user.role,
        is_active=user.is_active, is_verified=True, created_at=user.created_at.isoformat(),
    ))


@app.post("/api/v1/auth/reset/request", status_code=202)
def request_password_reset(payload: SendCodeRequest, db: Session = Depends(get_db)):
    user = db.query(DBUser).filter_by(email=normalized_email(payload.email), is_active=True,
                                     is_verified=True, deleted_at=None).first()
    if user:
        try:
            issue_challenge(db, user, "reset")
        except HTTPException as exc:
            if exc.status_code != 429:
                raise
    return {"status": "accepted"}


@app.post("/api/v1/auth/reset/confirm")
def confirm_password_reset(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(DBUser).filter_by(email=normalized_email(payload.email), is_active=True,
                                     is_verified=True, deleted_at=None).first()
    if not user:
        raise HTTPException(400, "Doğrulama kodu geçersiz veya süresi dolmuş.")
    consume_challenge(db, user, "reset", payload.code)
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"status": "success"}


@app.post("/api/v1/auth/register", response_model=AuthResponse)
async def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    """Yeni kullanıcı kaydı oluşturur ve veritabanına kaydeder."""
    email = normalized_email(payload.email)
    if len(payload.password) < 8:
        raise HTTPException(400, "En az sekiz karakterli bir parola gerekli.")
    existing = db.query(DBUser).filter(DBUser.email == email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bu e-posta adresiyle kayıtlı bir hesap zaten mevcut."
        )

    new_user = DBUser(
        id=str(uuid.uuid4()), email=email, full_name=payload.full_name, password_hash=hash_password(payload.password),
        role="user", is_active=True, is_verified=False,
    )
    db.add(new_user)
    db.commit()
    return AuthResponse(access_token="", token_type="bearer", user=UserResponse(
        id=new_user.id, full_name=new_user.full_name, email=new_user.email,
        role=new_user.role, is_active=new_user.is_active, is_verified=False,
        created_at=new_user.created_at.isoformat(),
    ))

@app.get("/api/v1/auth/users", response_model=List[UserResponse])
async def list_users(db: Session = Depends(get_db), _: DBUser = Depends(require_roles("admin"))):
    """Sistemdeki kayıtlı kullanıcıları listeler (Admin / Yönetim paneli için)."""
    users = db.query(DBUser).filter(DBUser.deleted_at == None).all()
    return [
        UserResponse(
            id=u.id,
            full_name=u.full_name,
            email=u.email,
            role=u.role,
            is_active=u.is_active,
            is_verified=u.is_verified,
            created_at=u.created_at.isoformat()
        )
        for u in users
    ]

# ==========================================
# 🔍 İLAN ANALİZİ ENDPOINT'LERİ
# ==========================================

async def _process_analysis_pipeline(text: str) -> Dict[str, Any]:
    """Çekirdek tespit işlem hattı (Kural + ML + BERT + Şirket Web Sitesi AI Ajanı)."""
    rule_res = rule_engine.evaluate(text)
    ml_res = ml_model.predict(text)
    bert_res = transformer_layer.predict_safe(
        text,
        ml_score=ml_res["ml_score"],
        rule_score=rule_res["rule_score"]
    )
    company_res = await company_agent.verify_company_online(text)
    combined = combine_all_scores(rule_res, ml_res, bert_res, company_res)

    return {
        "combined": combined,
        "company_res": company_res,
        "similar_reports": []
    }

@app.post("/api/v1/analyze", response_model=AnalysisResponse)
async def analyze_job_posting(payload: JobPostingRequest, db: Session = Depends(get_db), user: Optional[DBUser] = Depends(optional_user)):
    """Metin tabanlı iş ilanı analizi ve veritabanı kaydı."""
    check_claimed_user(payload.user_id, user)
    text = payload.text.strip()
    if not text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="İlan metni boş olamaz."
        )

    analysis_id = str(uuid.uuid4())
    pipeline_result = await _process_analysis_pipeline(text)
    combined = pipeline_result["combined"]
    company_res = pipeline_result["company_res"]

    db_analysis = DBAnalysis(
        id=analysis_id,
        user_id=user.id if user else None,
        job_title=f"{company_res['company_name']} İlanı" if company_res.get('company_name') else "İncelenen İlan",
        company_name=company_res.get("company_name"),
        source_url=company_res.get("target_site"),
        posting_text=text,
        rule_score=combined["breakdown"]["rule_score"],
        ml_score=combined["breakdown"]["ml_score"],
        bert_score=combined["breakdown"].get("bert_score"),
        final_score=combined["final_score"],
        risk_label=combined["risk_label"],
        company_verification=company_res,
        explanation={"reasons": combined["reasons"], "breakdown": combined["breakdown"]}
    )
    db.add(db_analysis)
    db.commit()

    return AnalysisResponse(
        id=analysis_id,
        final_score=combined["final_score"],
        risk_label=combined["risk_label"],
        breakdown=ScoreBreakdown(**combined["breakdown"]),
        company_verification=CompanyVerification(
            company_name=company_res["company_name"],
            target_site=company_res["target_site"],
            career_url=company_res.get("career_url"),
            corporate_url=company_res.get("corporate_url"),
            kariyer_search_url=company_res.get("kariyer_search_url"),
            linkedin_search_url=company_res.get("linkedin_search_url"),
            google_jobs_url=company_res.get("google_jobs_url"),
            google_search_url=company_res.get("google_search_url"),
            extracted_job_url=company_res.get("extracted_job_url"),
            site_reachable=company_res["site_reachable"],
            site_title=company_res["site_title"],
            has_career_page=company_res["has_career_page"],
            has_free_email=company_res["has_free_email"],
            is_spoofing=company_res["is_spoofing"],
            spoofing_risk=company_res["spoofing_risk"],
            agent_verdict=company_res["agent_verdict"],
            ai_confidence=company_res["ai_confidence"],
            findings=company_res["findings"],
            llm_powered=company_res.get("llm_powered", False)
        ),
        reasons=[DetectionReason(**r) for r in combined["reasons"]],
        similar_reports=pipeline_result["similar_reports"],
        evaluated_at=datetime.datetime.now().strftime("%H:%M:%S")
    )

async def _extract_text_from_image(image_bytes: bytes, mime_type: str) -> str:
    provider = os.getenv("JOB_GUARD_OCR_PROVIDER", "gemini")
    if provider == "tesseract":
        try:
            process = await asyncio.create_subprocess_exec(
                "tesseract", "stdin", "stdout", "-l", os.getenv("TESSERACT_LANGUAGE", "eng"),
                stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.DEVNULL,
            )
        except OSError as exc:
            raise HTTPException(503, "Yerel OCR motoru bulunamadı.") from exc
        try:
            output, _ = await asyncio.wait_for(process.communicate(image_bytes), timeout=15)
        except (TimeoutError, asyncio.CancelledError):
            if process.returncode is None:
                process.kill()
            await process.wait()
            if asyncio.current_task().cancelling():
                raise
            raise HTTPException(504, "Yerel OCR zaman aşımına uğradı.")
        text = output.decode("utf-8", errors="replace").strip()
        if process.returncode != 0 or not text:
            raise HTTPException(502, "Yerel OCR geçerli metin döndürmedi.")
        return text
    if provider != "gemini":
        raise HTTPException(503, "OCR sağlayıcı ayarı geçersiz.")
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not gemini_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Görsel OCR sağlayıcısı yapılandırılmamış."
        )

    import base64

    base64_img = base64.b64encode(image_bytes).decode("utf-8")
    payload = {
        "contents": [{
            "parts": [
                {
                    "text": (
                        "Bu bir iş veya staj ilanı ekran görüntüsüdür. Görseldeki tüm metinleri, "
                        "şirket adını, pozisyonu, iletişim bilgilerini ve başvuru koşullarını Türkçe olarak eksiksiz ayıkla (OCR). "
                        "Yalnızca tespit ettiğin net metni yaz."
                    )
                },
                {
                    "inlineData": {
                        "mimeType": mime_type,
                        "data": base64_img
                    }
                }
            ]
        }],
        "generationConfig": {"temperature": 0.1, "maxOutputTokens": 2048}
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                "https://generativelanguage.googleapis.com/v1beta/models/"
                f"{os.getenv('GEMINI_MODEL', 'gemini-2.5-flash')}:generateContent",
                headers={"x-goog-api-key": gemini_key},
                json=payload
            )
            response.raise_for_status()
            result = response.json()
            extracted_text = result["candidates"][0]["content"]["parts"][0]["text"].strip()
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Görsel OCR sağlayıcısından geçerli bir yanıt alınamadı."
        ) from exc

    if not extracted_text:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Görsel OCR sağlayıcısı metin döndürmedi."
        )
    return extracted_text


@app.post("/api/v1/analyze-image")
async def analyze_job_posting_image(file: UploadFile = File(...), db: Session = Depends(get_db), user: Optional[DBUser] = Depends(optional_user)):
    """Ekran görüntüsü yükleme ve OCR analizi endpoint'i."""
    image_bytes = await file.read(5 * 1024 * 1024 + 1)
    await file.close()
    if len(image_bytes) > 5 * 1024 * 1024:
        raise HTTPException(413, "Görsel boyutu 5 MB sınırını aşıyor.")
    accepted_formats = {"image/png": "PNG", "image/jpeg": "JPEG", "image/webp": "WEBP"}
    expected_format = accepted_formats.get(file.content_type or "")
    try:
        with Image.open(BytesIO(image_bytes)) as image:
            if image.format != expected_format or image.width * image.height > 16_000_000:
                raise ValueError("unsupported image")
            image.verify()
    except (ValueError, OSError, SyntaxError, Image.DecompressionBombError) as exc:
        raise HTTPException(400, "Geçerli bir PNG, JPEG veya WebP görseli gönderin.") from exc
    extracted_text = await _extract_text_from_image(image_bytes, file.content_type)

    analysis_id = str(uuid.uuid4())
    pipeline_result = await _process_analysis_pipeline(extracted_text)
    combined = pipeline_result["combined"]
    company_res = pipeline_result["company_res"]

    db_analysis = DBAnalysis(
        id=analysis_id,
        user_id=user.id if user else None,
        job_title="Ekran Görüntüsü Analizi (OCR)",
        company_name=company_res.get("company_name"),
        source_url=company_res.get("target_site"),
        posting_text=extracted_text,
        rule_score=combined["breakdown"]["rule_score"],
        ml_score=combined["breakdown"]["ml_score"],
        bert_score=combined["breakdown"].get("bert_score"),
        final_score=combined["final_score"],
        risk_label=combined["risk_label"],
        company_verification=company_res,
        explanation={"reasons": combined["reasons"], "breakdown": combined["breakdown"]}
    )
    db.add(db_analysis)
    db.commit()

    return {
        "id": analysis_id,
        "extracted_text": extracted_text,
        "filename": file.filename,
        "file_size_bytes": len(image_bytes),
        "final_score": combined["final_score"],
        "risk_label": combined["risk_label"],
        "breakdown": combined["breakdown"],
        "company_verification": company_res,
        "reasons": combined["reasons"],
        "similar_reports": [
            {
                "title": r.title,
                "similarity": r.similarity,
                "confirmed_fraud": r.confirmed_fraud
            }
            for r in pipeline_result["similar_reports"]
        ],
        "evaluated_at": datetime.datetime.now().strftime("%H:%M:%S")
    }

# ==========================================
# 🚩 RAPOR & MODERASYON ENDPOINT'LERİ
# ==========================================

@app.post("/api/v1/report")
async def report_posting(payload: ReportRequest, db: Session = Depends(get_db), user: DBUser = Depends(authenticated_user)):
    """Şüpheli ilanı veritabanındaki moderatör kuyruğuna ekler."""
    check_claimed_user(payload.user_id, user)
    if payload.analysis_id:
        owned_analysis(db, user, payload.analysis_id)
    report_id = str(uuid.uuid4())
    db_report = DBReport(
        id=report_id,
        analysis_id=payload.analysis_id,
        user_id=user.id,
        snippet=payload.posting_snippet[:200],
        reason=payload.reason,
        status="Pending",
        reported_by_email=user.email
    )
    db.add(db_report)
    db.commit()

    return {
        "success": True,
        "report_id": report_id,
        "status": "Pending",
        "message": "İlan inceleme için moderatör kuyruğuna alındı."
    }

@app.get("/api/v1/reports")
async def get_reports(status_filter: Optional[str] = None, db: Session = Depends(get_db), _: DBUser = Depends(require_roles("admin", "moderator"))):
    """Moderatör kuyruğundaki tüm raporları veritabanından döndürür."""
    query = db.query(DBReport)
    if status_filter:
        query = query.filter(DBReport.status == status_filter)

    db_reports = query.order_by(DBReport.created_at.desc()).all()
    reports_list = [
        {
            "id": r.id,
            "analysis_id": r.analysis_id,
            "snippet": r.snippet,
            "reason": r.reason,
            "status": r.status,
            "reported_by": r.reported_by_email or "Kayıtlı Kullanıcı",
            "timestamp": r.created_at.strftime("%d.%m.%Y %H:%M")
        }
        for r in db_reports
    ]

    return {
        "total": len(reports_list),
        "reports": reports_list
    }

@app.patch("/api/v1/reports/{report_id}")
async def update_report_status(report_id: str, payload: Dict[str, str], db: Session = Depends(get_db), _: DBUser = Depends(require_roles("admin", "moderator"))):
    """Moderatörün rapor durumunu (Approved / Rejected) güncellemesini sağlar."""
    new_status = payload.get("status")
    if new_status not in ["Approved", "Rejected", "Pending"]:
        raise HTTPException(status_code=400, detail="Geçersiz durum. (Approved, Rejected, Pending)")

    report = db.query(DBReport).filter(DBReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Rapor bulunamadı.")

    report.status = new_status
    report.reviewed_at = datetime.datetime.utcnow()
    db.commit()

    return {
        "success": True,
        "report": {
            "id": report.id,
            "status": report.status,
            "reviewed_at": report.reviewed_at.isoformat()
        }
    }

# ==========================================
# 💬 GERİ BİLDİRİM (FEEDBACK) ENDPOINT'LERİ
# ==========================================

@app.post("/api/v1/feedback")
async def submit_feedback(payload: FeedbackRequest, db: Session = Depends(get_db), user: DBUser = Depends(authenticated_user)):
    """Analiz sonucuna ilişkin kullanıcı geri bildirimini veritabanına kaydeder."""
    check_claimed_user(payload.user_id, user)
    owned_analysis(db, user, payload.analysis_id)
    feedback_id = str(uuid.uuid4())
    db_feedback = DBFeedback(
        id=feedback_id,
        user_id=user.id,
        analysis_id=payload.analysis_id,
        is_correct=payload.is_correct,
        user_label=payload.user_label,
        comment=payload.comment
    )
    db.add(db_feedback)
    db.commit()

    return {"success": True, "message": "Geri bildiriminiz veritabanına kaydedildi."}

# ==========================================
# 📊 GEÇMİŞ VE İSTATİSTİK ENDPOINT'LERİ
# ==========================================

def owned_analysis(db: Session, user: DBUser, analysis_id: str) -> DBAnalysis:
    item = db.query(DBAnalysis).filter_by(id=analysis_id, user_id=user.id).first()
    if item is None:
        raise HTTPException(404, "Analiz bulunamadı.")
    return item


def history_item(item: DBAnalysis) -> dict:
    return {
        "id": item.id, "job_title": item.job_title, "company_name": item.company_name,
        "source_url": item.source_url, "text": item.posting_text,
        "final_score": item.final_score, "risk_label": item.risk_label,
        "created_at": item.created_at.strftime("%d.%m.%Y %H:%M"),
    }


@app.get("/api/v1/history")
async def get_history(limit: int = Query(20, ge=1, le=100), user_id: Optional[str] = None,
                      db: Session = Depends(get_db), user: DBUser = Depends(authenticated_user)):
    check_claimed_user(user_id, user)
    items = (db.query(DBAnalysis).filter_by(user_id=user.id)
             .order_by(DBAnalysis.created_at.desc(), DBAnalysis.id.desc()).limit(limit).all())
    return {"total": len(items), "items": [history_item(item) for item in items]}


@app.get("/api/v1/history/{analysis_id}")
async def history_detail(analysis_id: str, db: Session = Depends(get_db),
                         user: DBUser = Depends(authenticated_user)):
    item = owned_analysis(db, user, analysis_id)
    return {**history_item(item), "company_verification": item.company_verification,
            "explanation": item.explanation}


@app.get("/api/v1/stats")
async def get_daily_statistics(db: Session = Depends(get_db), _: DBUser = Depends(require_roles("admin", "moderator"))):
    """Admin paneli için veritabanı analiz ve rapor metrikleri."""
    total_analyses = db.query(DBAnalysis).count()
    high_count = db.query(DBAnalysis).filter(DBAnalysis.risk_label == "High").count()
    med_count = db.query(DBAnalysis).filter(DBAnalysis.risk_label == "Medium").count()
    low_count = db.query(DBAnalysis).filter(DBAnalysis.risk_label == "Low").count()
    report_count = db.query(DBReport).count()

    metrics = ml_model.metrics or {}

    return {
        "total_analyses": total_analyses,
        "high_risk_detected": high_count,
        "medium_risk": med_count,
        "low_risk": low_count,
        "community_reports_count": report_count,
        "model_version": ml_model.version,
        "model_recall": metrics.get("recall"),
        "model_f1": metrics.get("f1"),
        "model_pr_auc": metrics.get("pr_auc"),
        "average_response_ms": None
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
