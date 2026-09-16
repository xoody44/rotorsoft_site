import os
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import select

from app.config import settings
from app.deps import get_db, require_admin
from app.models import News
from app.schemas import NewsIn, NewsOut

router = APIRouter(
    prefix="/api/admin/news", tags=["admin-news"], dependencies=[Depends(require_admin)]
)

ALLOWED_EXT = {".png", ".jpg", ".jpeg", ".webp"}


def _out(n: News) -> NewsOut:
    return NewsOut(
        id=n.id,
        text=n.text,
        image_url=n.image_url,
        status=n.status,
        created_at=n.created_at,
    )


@router.get("", response_model=list[NewsOut])
def list_news(db=Depends(get_db)):
    return [_out(n) for n in db.scalars(select(News).order_by(News.created_at.desc()))]


@router.post("", response_model=NewsOut)
def create_news(data: NewsIn, db=Depends(get_db)):
    n = News(text=data.text, status=data.status)
    db.add(n)
    db.commit()
    db.refresh(n)
    return _out(n)


@router.put("/{nid}", response_model=NewsOut)
def update_news(nid: int, data: NewsIn, db=Depends(get_db)):
    n = db.get(News, nid)
    if not n:
        raise HTTPException(404, "Новость не найдена")
    n.text = data.text
    n.status = data.status
    db.commit()
    return _out(n)


@router.delete("/{nid}")
def delete_news(nid: int, db=Depends(get_db)):
    n = db.get(News, nid)
    if not n:
        raise HTTPException(404, "Новость не найдена")
    if n.image_url:
        real = n.image_url.replace("/media/", settings.MEDIA_DIR + "/", 1)
        if os.path.exists(real):
            try:
                os.remove(real)
            except Exception:
                pass
    db.delete(n)
    db.commit()
    return {"ok": True}


@router.post("/{nid}/image", response_model=NewsOut)
def upload_image(nid: int, file: UploadFile = File(...), db=Depends(get_db)):
    n = db.get(News, nid)
    if not n:
        raise HTTPException(404, "Новость не найдена")
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXT:
        raise HTTPException(400, "Допустимы только PNG, JPG, JPEG, WEBP")
    data = file.file.read()
    if len(data) == 0:
        raise HTTPException(400, "Файл пустой")
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(400, "Файл больше 10 МБ")
    if n.image_url:
        old = n.image_url.replace("/media/", settings.MEDIA_DIR + "/", 1)
        if os.path.exists(old):
            try:
                os.remove(old)
            except Exception:
                pass
    os.makedirs(f"{settings.MEDIA_DIR}/news", exist_ok=True)
    fname = f"{uuid.uuid4().hex}{ext}"
    with open(f"{settings.MEDIA_DIR}/news/{fname}", "wb") as out:
        out.write(data)
    n.image_url = f"/media/news/{fname}"
    db.commit()
    return _out(n)


@router.delete("/{nid}/image", response_model=NewsOut)
def delete_image(nid: int, db=Depends(get_db)):
    n = db.get(News, nid)
    if not n:
        raise HTTPException(404, "Новость не найдена")
    if n.image_url:
        real = n.image_url.replace("/media/", settings.MEDIA_DIR + "/", 1)
        if os.path.exists(real):
            try:
                os.remove(real)
            except Exception:
                pass
        n.image_url = None
    db.commit()
    return _out(n)
