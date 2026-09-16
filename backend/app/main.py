import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.models import AdminUser
from app.routers import admin_auth, admin_news, admin_orders, admin_products, public
from app.security import hash_password


@asynccontextmanager
async def lifespan(app: FastAPI):
    for d in ("invoices", "products", "results"):
        os.makedirs(f"{settings.MEDIA_DIR}/{d}", exist_ok=True)
    try:
        Base.metadata.create_all(
            bind=engine
        )  # dev-fallback; в проде — alembic upgrade head
    except Exception:
        pass  # таблицы уже созданы другим воркером
    db = SessionLocal()
    try:
        if not db.query(AdminUser).first():
            db.add(
                AdminUser(
                    username=settings.ADMIN_USERNAME,
                    password_hash=hash_password(settings.ADMIN_PASSWORD),
                )
            )
            db.commit()
    except Exception:
        db.rollback()  # защита от гонки при старте нескольких воркеров gunicorn
    finally:
        db.close()
    yield


app = FastAPI(title="RotorSoft API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_methods=["*"],
    allow_headers=["*"],
)
os.makedirs(settings.MEDIA_DIR, exist_ok=True)
app.mount("/media", StaticFiles(directory=settings.MEDIA_DIR), name="media")
app.include_router(public.router)
app.include_router(admin_auth.router)
app.include_router(admin_orders.router)
app.include_router(admin_products.router)
app.include_router(admin_news.router)
