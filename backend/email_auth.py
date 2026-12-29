"""Persistent, bounded email challenges and TLS SMTP delivery."""
import hashlib
import hmac
import os
import secrets
import smtplib
import ssl
import time
from email.message import EmailMessage

from fastapi import HTTPException
from sqlalchemy import delete, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.auth import token_key
from backend.database.models import EmailChallenge, User

TTL_SECONDS = 600
RESEND_SECONDS = 60
MAX_ATTEMPTS = 5


def send_code(email: str, code: str) -> None:
    host, sender = os.getenv("SMTP_HOST"), os.getenv("SMTP_FROM")
    username, password = os.getenv("SMTP_USER"), os.getenv("SMTP_PASS")
    if not host or not sender or bool(username) != bool(password):
        raise HTTPException(503, "E-posta hizmeti yapılandırılmamış.")
    message = EmailMessage()
    message["From"] = sender
    message["To"] = email
    message["Subject"] = "İlanKontrol doğrulama kodu"
    message.set_content(f"Tek kullanımlık kodunuz: {code}\nKod 10 dakika geçerlidir.")
    try:
        with smtplib.SMTP(host, int(os.getenv("SMTP_PORT", "587")), timeout=8) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            if username and password:
                smtp.login(username, password)
            smtp.send_message(message)
    except (OSError, ValueError, smtplib.SMTPException) as exc:
        raise HTTPException(503, "E-posta gönderilemedi.") from exc


def code_digest(user: User, purpose: str, code: str) -> str:
    return hmac.new(token_key().encode(), f"{user.id}:{purpose}:{code}".encode(), hashlib.sha256).hexdigest()


def issue_challenge(db: Session, user: User, purpose: str) -> None:
    now = int(time.time())
    code = f"{secrets.randbelow(1_000_000):06d}"
    values = {"code_hash": code_digest(user, purpose, code), "issued_at": now,
              "expires_at": now + TTL_SECONDS, "attempts": 0}
    row = db.get(EmailChallenge, (user.id, purpose))
    if row is None:
        db.add(EmailChallenge(user_id=user.id, purpose=purpose, **values))
        try:
            db.flush()
        except IntegrityError as exc:
            db.rollback()
            raise HTTPException(429, "E-posta kodunu istemeden önce bekleyin.") from exc
    else:
        updated = db.execute(update(EmailChallenge).where(
            EmailChallenge.user_id == user.id, EmailChallenge.purpose == purpose,
            EmailChallenge.issued_at <= now - RESEND_SECONDS,
        ).values(**values))
        if updated.rowcount != 1:
            raise HTTPException(429, "E-posta kodunu istemeden önce bekleyin.")
    send_code(user.email, code)
    db.commit()


def consume_challenge(db: Session, user: User, purpose: str, code: str) -> None:
    conditions = (
        EmailChallenge.user_id == user.id, EmailChallenge.purpose == purpose,
        EmailChallenge.expires_at > int(time.time()), EmailChallenge.attempts < MAX_ATTEMPTS,
    )
    consumed = db.execute(delete(EmailChallenge).where(
        *conditions, EmailChallenge.code_hash == code_digest(user, purpose, code),
    ))
    if consumed.rowcount == 1:
        return
    db.execute(update(EmailChallenge).where(*conditions).values(attempts=EmailChallenge.attempts + 1))
    db.commit()
    raise HTTPException(400, "Doğrulama kodu geçersiz veya süresi dolmuş.")
