"""Server-side identity for existing Bearer clients."""
import hashlib
import os
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from backend.database import User, get_db

ISSUER = "job-guard"


def token_key() -> str:
    key = os.getenv("JOB_GUARD_TOKEN_SECRET", "")
    if len(key.encode()) < 32:
        raise HTTPException(503, "Kimlik doğrulama anahtarı yapılandırılmamış.")
    return key


def password_version(user: User) -> str:
    return hashlib.sha256(user.password_hash.encode()).hexdigest()


def issue_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {"sub": user.id, "iss": ISSUER, "iat": now, "exp": now + timedelta(hours=1),
         "pv": password_version(user)},
        token_key(), algorithm="HS256",
    )


def optional_user(request: Request, db: Session = Depends(get_db)) -> User | None:
    header = request.headers.get("Authorization")
    if header is None:
        return None
    scheme, _, token = header.partition(" ")
    denied = HTTPException(401, "Geçerli bir oturum gerekli.", headers={"WWW-Authenticate": "Bearer"})
    if scheme.lower() != "bearer" or not token:
        raise denied
    try:
        claims = jwt.decode(token, token_key(), algorithms=["HS256"], issuer=ISSUER,
                            options={"require": ["sub", "iss", "iat", "exp", "pv"]})
    except jwt.InvalidTokenError as exc:
        raise denied from exc
    user = db.get(User, claims["sub"])
    if (user is None or not user.is_active or not user.is_verified or user.deleted_at is not None
            or claims["pv"] != password_version(user)):
        raise denied
    return user


def authenticated_user(user: User | None = Depends(optional_user)) -> User:
    if user is None:
        raise HTTPException(401, "Geçerli bir oturum gerekli.", headers={"WWW-Authenticate": "Bearer"})
    return user


def require_roles(*roles: str):
    def authorize(user: User = Depends(authenticated_user)) -> User:
        if user.role not in roles:
            raise HTTPException(403, "Bu işlem için yetkiniz yok.")
        return user
    return authorize


def check_claimed_user(claimed: str | None, user: User | None) -> None:
    if claimed is not None and (user is None or claimed != user.id):
        raise HTTPException(403, "Kullanıcı kimliği oturumla eşleşmiyor.")
