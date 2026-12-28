import base64
import hashlib
import hmac
import secrets

from sqlalchemy import select

from backend.database.connection import Base, SessionLocal, engine
from backend.database.models import ModelVersion, Report, User


PASSWORD_ITERATIONS = 310_000
SEED_USERS = (
    {
        "id": "usr-admin-01",
        "full_name": "Sistem Yöneticisi",
        "email": "admin@ilankontrol.com",
        "password_hash": "pbkdf2_sha256$310000$MS2WIpa790H2NG6YZQ9ewg==$6J3Zz_OGJeBjiCuQJSz-3-uqcEYEiOhx9D2YvhLJTKM=",
        "role": "admin",
    },
    {
        "id": "usr-mod-01",
        "full_name": "Moderatör Yetkilisi",
        "email": "moderator@ilankontrol.com",
        "password_hash": "pbkdf2_sha256$310000$FLSwglFoP3Y8brKE54CdNQ==$hY7vAXSJF3x2lEi8ycfxee14gMxMy037OBI1HagTCHA=",
        "role": "moderator",
    },
    {
        "id": "usr-user-01",
        "full_name": "Ahmet Yılmaz",
        "email": "kullanici@ilankontrol.com",
        "password_hash": "pbkdf2_sha256$310000$COVdfAFmkD1vm7ZcJwSaRA==$6_V7jJGKgBx2PWbqaJu4-3BFk8IyUOTC4tcaVefcr1k=",
        "role": "user",
    },
    {
        "id": "usr-visitor-01",
        "full_name": "Misafir Ziyaretçi",
        "email": "ziyaretci@ilankontrol.com",
        "password_hash": "pbkdf2_sha256$310000$Pdh20kcP8E19fx7AOz90ww==$e5e9qMhKbFpYuXk0lG4dbqFW3c5Uhh8VNEVqjGwJFKQ=",
        "role": "visitor",
    },
)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS
    )
    return "$".join(
        (
            "pbkdf2_sha256",
            str(PASSWORD_ITERATIONS),
            base64.urlsafe_b64encode(salt).decode("ascii"),
            base64.urlsafe_b64encode(digest).decode("ascii"),
        )
    )


def verify_password(password: str, password_hash: str) -> bool:
    try:
        algorithm, iteration_text, salt_text, digest_text = password_hash.split("$")
        if algorithm != "pbkdf2_sha256":
            return False
        iterations = int(iteration_text)
        if iterations <= 0:
            return False
        salt = base64.urlsafe_b64decode(salt_text.encode("ascii"))
        expected_digest = base64.urlsafe_b64decode(digest_text.encode("ascii"))
    except (ValueError, TypeError):
        return False

    actual_digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, iterations
    )
    return hmac.compare_digest(actual_digest, expected_digest)


def seed_database(*, include_demo: bool = True) -> None:
    Base.metadata.create_all(bind=engine)
    if not include_demo:
        return
    with SessionLocal() as db:
        for values in SEED_USERS:
            existing_user = db.scalar(
                select(User).where(User.email == values["email"])
            )
            if existing_user is None:
                db.add(User(**values, is_active=True, is_verified=True))

        model = db.get(ModelVersion, "mv-init-01")
        if model is None:
            db.add(
                ModelVersion(
                    id="mv-init-01",
                    created_by="usr-admin-01",
                    version_tag="EMSCAD-LR-v1.0",
                    recall=0.86,
                    f1_score=0.74,
                    pr_auc=0.79,
                    is_active=True,
                )
            )

        report = db.get(Report, "rep-sample-01")
        if report is None:
            db.add(
                Report(
                    id="rep-sample-01",
                    snippet="Trendyol adına evden çalışacak e-ticaret onay personeli. "
                    "650 TL IBAN teminatı istendi.",
                    reason="WhatsApp yönlendirmeli ön ücret ve IBAN talebi var.",
                    status="Pending",
                    reported_by_email="ahmet.y@gmail.com",
                )
            )
        db.commit()
