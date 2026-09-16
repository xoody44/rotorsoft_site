import os
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select

from app.config import settings
from app.deps import get_db, require_admin
from app.models import Product, ProductDocument, ProductImage
from app.schemas import ProductIn
from app.services.cache import revalidate_frontend

router = APIRouter(
    prefix="/api/admin/products",
    tags=["admin-products"],
    dependencies=[Depends(require_admin)],
)
IMG_EXT = {".png", ".jpg", ".jpeg", ".webp", ".svg"}
DOC_EXT = {".pdf", ".doc", ".docx"}


def _save(upload: UploadFile, allowed: set, folder: str) -> str:
    ext = os.path.splitext(upload.filename or "")[1].lower()
    if ext not in allowed:
        raise HTTPException(415, "Недопустимый тип файла")
    data = upload.file.read()
    if len(data) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(413, "Файл слишком большой")
    if len(data) == 0:
        raise HTTPException(422, "Файл пустой")
    name = f"{uuid.uuid4().hex}{ext}"
    try:
        with open(f"{settings.MEDIA_DIR}/{folder}/{name}", "wb") as f:
            f.write(data)
    except Exception:
        raise HTTPException(500, "Не удалось сохранить файл")
    return f"/media/{folder}/{name}"


def _product_dict(p):
    d = {c.name: getattr(p, c.name) for c in Product.__table__.columns}
    d["images"] = [{"id": i.id, "url": i.url} for i in p.images]
    d["documents"] = [{"id": x.id, "name": x.name, "url": x.url} for x in p.documents]
    return d


@router.get("")
def list_products(db=Depends(get_db)):
    return [_product_dict(p) for p in db.scalars(select(Product).order_by(Product.id))]


@router.post("", status_code=201)
def create_product(body: ProductIn, db=Depends(get_db)):
    if db.scalar(select(Product).where(Product.slug == body.slug)):
        raise HTTPException(409, "Slug занят")
    p = Product(**body.model_dump())
    db.add(p)
    db.commit()
    revalidate_frontend()
    return {"id": p.id}


@router.put("/{pid}")
def update_product(pid: int, body: ProductIn, db=Depends(get_db)):
    p = db.get(Product, pid)
    if not p:
        raise HTTPException(404, "Продукт не найден")
    other = db.scalar(
        select(Product).where(Product.slug == body.slug, Product.id != pid)
    )
    if other:
        raise HTTPException(409, "Slug занят другим продуктом")
    for k, v in body.model_dump().items():
        setattr(p, k, v)
    db.commit()
    revalidate_frontend()
    return {"ok": True}


@router.post("/{pid}/archive")
def archive_product(pid: int, db=Depends(get_db)):
    p = db.get(Product, pid)
    if not p:
        raise HTTPException(404, "Продукт не найден")
    p.status = "archived"
    db.commit()
    revalidate_frontend()
    return {"ok": True}


@router.delete("/{pid}")
def delete_product(pid: int, db=Depends(get_db)):
    p = db.get(Product, pid)
    if not p:
        raise HTTPException(404, "Продукт не найден")
    db.delete(p)
    db.commit()
    revalidate_frontend()
    return {"ok": True}


@router.post("/{pid}/images")
def upload_image(pid: int, file: UploadFile = File(...), db=Depends(get_db)):
    if not db.get(Product, pid):
        raise HTTPException(404, "Продукт не найден")
    url = _save(file, IMG_EXT, "products")
    db.add(ProductImage(product_id=pid, url=url))
    db.commit()
    return {"url": url}


@router.post("/{pid}/documents")
def upload_document(
    pid: int,
    name: str = Form(..., max_length=200),
    file: UploadFile = File(...),
    db=Depends(get_db),
):
    if not db.get(Product, pid):
        raise HTTPException(404, "Продукт не найден")
    url = _save(file, DOC_EXT, "products")
    db.add(ProductDocument(product_id=pid, name=name.strip(), url=url))
    db.commit()
    return {"url": url}


@router.delete("/{pid}/images/{iid}")
def delete_image(pid: int, iid: int, db=Depends(get_db)):
    p = db.get(Product, pid)
    if not p:
        raise HTTPException(404, "Продукт не найден")
    img = next((i for i in p.images if i.id == iid), None)
    if not img:
        raise HTTPException(404, "Изображение не найдено")
    # удаляем файл с диска
    real = img.url.replace("/media/", settings.MEDIA_DIR + "/", 1)
    if os.path.exists(real):
        try:
            os.remove(real)
        except Exception:
            pass
    db.delete(img)
    db.commit()
    return {"ok": True}


@router.delete("/{pid}/documents/{did}")
def delete_document(pid: int, did: int, db=Depends(get_db)):
    p = db.get(Product, pid)
    if not p:
        raise HTTPException(404, "Продукт не найден")
    doc = next((d for d in p.documents if d.id == did), None)
    if not doc:
        raise HTTPException(404, "Документ не найден")
    # удаляем файл с диска
    real = doc.url.replace("/media/", settings.MEDIA_DIR + "/", 1)
    if os.path.exists(real):
        try:
            os.remove(real)
        except Exception:
            pass
    db.delete(doc)
    db.commit()
    return {"ok": True}
