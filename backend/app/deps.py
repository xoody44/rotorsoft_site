from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.database import SessionLocal
from app.security import decode_token


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


_bearer = HTTPBearer()


def require_admin(cred: HTTPAuthorizationCredentials = Depends(_bearer)) -> str:
    payload = decode_token(cred.credentials)
    if not payload:
        raise HTTPException(401, "Неверный токен")
    return payload["sub"]
