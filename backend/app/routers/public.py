import os
import re
import time
import uuid
from collections import defaultdict
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy import func, select

from app.config import settings
from app.deps import get_db
from app.models import News, Order, OrderAttachment, OrderLog, Product
from app.schemas import NewsOut, ProductOut
from app.services.email_service import notify_admin, notify_user

router = APIRouter(prefix="/api", tags=["public"])

_rate: dict[str, list[float]] = defaultdict(list)
RATE_WINDOW_SEC = 600
RATE_MAX = 5

ALLOWED_ATTACH_EXT = {
    ".pdf",
    ".doc",
    ".docx",
    ".xls",
    ".xlsx",
    ".zip",
    ".rar",
    ".png",
    ".jpg",
    ".jpeg",
    ".txt",
}
MAX_FILES = 5
MAX_FILE_MB = 10
MAX_TOTAL_MB = 30


def _out(p: Product) -> ProductOut:
    return ProductOut(
        id=p.id,
        name=p.name,
        slug=p.slug,
        short_description=p.short_description,
        full_description=p.full_description,
        price=p.price,
        product_type=p.product_type,
        partner_url=p.partner_url,
        seo_title=p.seo_title,
        seo_description=p.seo_description,
        documents=[{"id": d.id, "name": d.name, "url": d.url} for d in p.documents],
        images=[i.url for i in p.images],
    )


@router.get("/products", response_model=list[ProductOut])
def list_products(db=Depends(get_db)):
    return [
        _out(p)
        for p in db.scalars(
            select(Product).where(Product.status == "published").order_by(Product.id)
        )
    ]


@router.get("/products/{slug}", response_model=ProductOut)
def get_product(slug: str, db=Depends(get_db)):
    p = db.scalar(
        select(Product).where(Product.slug == slug, Product.status == "published")
    )
    if not p:
        raise HTTPException(404, "Продукт не найден")
    return _out(p)


@router.post("/orders", status_code=201)
def create_order(
    request: Request,
    email: str = Form(...),
    phone: str = Form(""),
    company: str = Form(...),
    inn: str = Form(...),
    kpp: str = Form(...),
    legal_address: str = Form(...),
    contact_person: str = Form(...),
    comment: str = Form(""),
    website: str = Form(""),
    product_id: int | None = Form(None),
    consent: bool = Form(...),
    files: list[UploadFile] = File([]),
    db=Depends(get_db),
):
    # --- ограничение частоты заявок ---
    ip = request.client.host if request.client else "anon"
    now = time.time()
    hits = [t for t in _rate[ip] if now - t < RATE_WINDOW_SEC]
    if len(hits) >= RATE_MAX:
        raise HTTPException(429, "Слишком много заявок, попробуйте позже.")
    hits.append(now)
    _rate[ip] = hits

    # --- honeypot: ботам не отвечаем ошибкой, просто не сохраняем ---
    if website:
        return {"id": 0, "status": "ok"}

    errors: list[dict] = []

    def err(field: str, msg: str):
        errors.append({"loc": ["body", field], "msg": msg})

    email = email.strip()
    phone = phone.strip()
    company = company.strip()
    inn = inn.strip()
    kpp = kpp.strip()
    legal_address = legal_address.strip()
    contact_person = contact_person.strip()

    # --- валидация полей ---
    if not email:
        err("email", "Укажите email — это обязательное поле.")
    elif not re.match(r"^\S+@\S+\.\S+$", email):
        err("email", "Похоже, в email опечатка. Пример: ivan@kompaniya.ru")
    if phone and (
        not re.fullmatch(r"[+0-9\s()\-]+", phone) or len(re.sub(r"\D", "", phone)) < 10
    ):
        err(
            "phone",
            "В телефоне допустимы только цифры и символы + ( ) -, не меньше 10 цифр.",
        )
    if not company:
        err("company", "Укажите название компании — это обязательное поле.")
    elif len(company) > 300:
        err("company", "Название компании длиннее 300 символов.")
    if not inn:
        err("inn", "Укажите ИНН — это обязательное поле.")
    elif not re.fullmatch(r"\d{10}(\d{2})?", inn):
        err("inn", "ИНН — это 10 или 12 цифр, без пробелов и букв.")
    if not kpp:
        err("kpp", "Укажите КПП — это обязательное поле.")
    elif not re.fullmatch(r"\d{9}", kpp):
        err("kpp", "КПП — это ровно 9 цифр.")
    if not legal_address:
        err("legal_address", "Укажите юридический адрес — это обязательное поле.")
    elif len(legal_address) > 500:
        err("legal_address", "Адрес длиннее 500 символов.")
    if not contact_person:
        err("contact_person", "Укажите контактное лицо — это обязательное поле.")
    elif len(contact_person) > 200:
        err("contact_person", "Имя контактного лица длиннее 200 символов.")
    if len(comment) > 1000:
        err("comment", "Комментарий длиннее 1000 символов — сократите, пожалуйста.")
    if not consent:
        err("consent", "Без согласия на обработку данных мы не можем принять заявку.")

    # --- валидация файлов ---
    stored: list[tuple[str, bytes, int]] = []
    if len(files) > MAX_FILES:
        err("files", f"Не более {MAX_FILES} файлов.")
    total = 0
    for f in files:
        ext = os.path.splitext(f.filename or "")[1].lower()
        if ext not in ALLOWED_ATTACH_EXT:
            err("files", f"Недопустимый тип файла: {f.filename}.")
            continue
        data = f.file.read()
        if len(data) == 0:
            err("files", f"Файл {f.filename} пустой.")
            continue
        if len(data) > MAX_FILE_MB * 1024 * 1024:
            err("files", f"Файл {f.filename} больше {MAX_FILE_MB} МБ.")
            continue
        total += len(data)
        stored.append((f.filename or "file", data, len(data)))
    if total > MAX_TOTAL_MB * 1024 * 1024:
        err("files", f"Суммарный объём файлов больше {MAX_TOTAL_MB} МБ.")

    if errors:
        raise HTTPException(422, detail=errors)

    email = email.lower()

    # --- проверка продукта ---
    product = None
    if product_id:
        product = db.get(Product, product_id)
        if not product or product.status != "published":
            raise HTTPException(400, "Продукт недоступен")
        if product.product_type == "partner":
            raise HTTPException(400, "По партнёрским продуктам заявки не принимаются")

    # --- создание заказа ---
    number = (db.scalar(select(func.max(Order.number))) or 1000) + 1
    o = Order(
        number=number,
        product_id=product_id,
        email=email,
        phone=phone,
        company=company,
        inn=inn,
        kpp=kpp,
        legal_address=legal_address,
        contact_person=contact_person,
        comment=comment,
        consent=consent,
        consent_at=datetime.now(timezone.utc),
        amount=product.price if product else None,
    )
    db.add(o)
    db.flush()

    # --- сохранение прикреплённых файлов ---
    os.makedirs(f"{settings.MEDIA_DIR}/orders", exist_ok=True)
    for orig, data, size in stored:
        fname = f"{uuid.uuid4().hex}{os.path.splitext(orig)[1].lower()}"
        with open(f"{settings.MEDIA_DIR}/orders/{fname}", "wb") as out:
            out.write(data)
        db.add(
            OrderAttachment(
                order_id=o.id,
                original_name=orig[:255],
                stored_path=f"/media/orders/{fname}",
                size=size,
            )
        )

    db.add(
        OrderLog(
            order_id=o.id,
            action="created",
            detail=f"Заявка с сайта{f', файлов: {len(stored)}' if stored else ''}",
        )
    )
    db.commit()

    notify_user("received", o)
    notify_admin("new", o)
    return {"id": o.id, "number": o.number}


@router.get("/news", response_model=list[NewsOut])
def list_news(db=Depends(get_db)):
    return [
        NewsOut(
            id=n.id,
            text=n.text,
            image_url=n.image_url,
            status=n.status,
            created_at=n.created_at,
        )
        for n in db.scalars(
            select(News)
            .where(News.status == "published")
            .order_by(News.created_at.desc())
        )
    ]
