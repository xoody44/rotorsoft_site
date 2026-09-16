from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select

from app.deps import get_db
from app.models import AdminUser
from app.schemas import LoginIn
from app.security import create_token, verify_password

router = APIRouter(prefix="/api/admin", tags=["auth"])


@router.post("/login")
def login(body: LoginIn, db=Depends(get_db)):
    u = db.scalar(select(AdminUser).where(AdminUser.username == body.username))
    if not u or not verify_password(body.password, u.password_hash):
        raise HTTPException(401, "Неверный логин или пароль")
    return {"access_token": create_token(u.username)}
