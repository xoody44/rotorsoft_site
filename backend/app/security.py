from datetime import datetime, timedelta, timezone
import bcrypt
import jwt
from app.config import settings


def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")


def verify_password(p: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode("utf-8"), h.encode("utf-8"))
    except Exception:
        return False


def create_token(sub: str) -> str:
    exp = datetime.now(timezone.utc) + timedelta(hours=settings.JWT_EXPIRE_HOURS)
    return jwt.encode({"sub": sub, "exp": exp}, settings.SECRET_KEY, algorithm="HS256")


def decode_token(t: str) -> dict | None:
    try:
        return jwt.decode(t, settings.SECRET_KEY, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
