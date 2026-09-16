import os
import re
import uuid
from datetime import date

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import or_, select

from app.config import settings
from app.deps import get_db, require_admin
from app.models import Order, OrderLog
from app.schemas import InvoiceIn, OrderUpdate, StatusIn
from app.services.email_service import STATUS_RU, notify_admin, notify_user
from app.services.invoice_pdf import build_invoice_pdf
from app.models import Order, OrderAttachment, OrderLog
from app.services.virustotal import scan_file

router = APIRouter(
    prefix="/api/admin/orders",
    tags=["admin-orders"],
    dependencies=[Depends(require_admin)],
)
ALLOWED_RESULT_EXT = {".pdf", ".zip", ".doc", ".docx", ".xlsx"}


def _log(db, o, action, detail=""):
    db.add(OrderLog(order_id=o.id, action=action, detail=detail))


def _order_or_404(db, oid):
    o = db.get(Order, oid)
    if not o:
        raise HTTPException(404, "Заказ не найден")
    return o


def _order_dict(o):
    d = {c.name: getattr(o, c.name) for c in Order.__table__.columns}
    d["product_name"] = o.product.name if o.product else None
    d["logs"] = [
        {
            "id": l.id,
            "action": l.action,
            "detail": l.detail,
            "created_at": l.created_at.isoformat(),
        }
        for l in o.logs
    ]
    d["attachments"] = [
        {
            "id": a.id,
            "original_name": a.original_name,
            "size": a.size,
            "vt_status": a.vt_status,
            "vt_report": a.vt_report,
        }
        for a in o.attachments
    ]
    return d


@router.get("")
def list_orders(status: str | None = None, q: str | None = None, db=Depends(get_db)):
    if q and len(q) > 100:
        raise HTTPException(422, "Слишком длинный поисковый запрос")
    query = select(Order).order_by(Order.id.desc())
    if status:
        query = query.where(Order.status == status)
    if q:
        like = f"%{q}%"
        cond = or_(
            Order.company.ilike(like),
            Order.email.ilike(like),
            Order.contact_person.ilike(like),
        )
        if q.lstrip("#").isdigit():
            cond = or_(cond, Order.number == int(q.lstrip("#")))
        query = query.where(cond)
    return [_order_dict(o) for o in db.scalars(query)]


@router.get("/{oid}")
def get_order(oid: int, db=Depends(get_db)):
    return _order_dict(_order_or_404(db, oid))


@router.put("/{oid}")
def update_order(oid: int, body: OrderUpdate, db=Depends(get_db)):
    o = _order_or_404(db, oid)
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(o, k, v)
    _log(db, o, "edited", "Данные заказа отредактированы")
    db.commit()
    return {"ok": True}


@router.post("/{oid}/status")
def change_status(oid: int, body: StatusIn, db=Depends(get_db)):
    if body.status not in STATUS_RU:
        raise HTTPException(422, "Неизвестный статус")
    o = _order_or_404(db, oid)
    o.status = body.status
    _log(db, o, "status", f"Статус: {STATUS_RU[body.status]}")
    db.commit()
    if body.status == "paid":
        notify_user("paid", o)
    if body.status == "cancelled":
        notify_user("cancelled", o)
    notify_admin("status", o)
    return {"ok": True}


@router.post("/{oid}/invoice")
def generate_invoice(oid: int, body: InvoiceIn, db=Depends(get_db)):
    o = _order_or_404(db, oid)
    if body.amount:
        o.amount = body.amount
    if not o.amount:
        raise HTTPException(422, "Укажите сумму счёта")
    o.invoice_number = f"{date.today().year}-{o.number}"
    try:
        pdf = build_invoice_pdf(o, o.product.name if o.product else "Услуги")
        path = f"{settings.MEDIA_DIR}/invoices/inv_{o.invoice_number}.pdf"
        with open(path, "wb") as f:
            f.write(pdf)
    except Exception:
        raise HTTPException(500, "Не удалось сформировать PDF-счёт")
    o.invoice_file = path
    if o.status == "new":
        o.status = "invoice_issued"
    _log(db, o, "invoice", f"Сформирован счёт {o.invoice_number} на {o.amount} ₽")
    db.commit()
    notify_admin("invoice", o)
    return {"ok": True, "invoice_number": o.invoice_number}


@router.get("/{oid}/invoice")
def download_invoice(oid: int, db=Depends(get_db)):
    o = _order_or_404(db, oid)
    if not o.invoice_file or not os.path.exists(o.invoice_file):
        raise HTTPException(404, "Счёт ещё не сформирован")
    return FileResponse(
        o.invoice_file,
        filename=f"invoice_{o.invoice_number}.pdf",
        media_type="application/pdf",
    )


@router.post("/{oid}/invoice/send")
def send_invoice(oid: int, db=Depends(get_db)):
    o = _order_or_404(db, oid)
    if not o.invoice_file or not os.path.exists(o.invoice_file):
        raise HTTPException(404, "Сначала сформируйте счёт")
    try:
        with open(o.invoice_file, "rb") as f:
            data = f.read()
    except Exception:
        raise HTTPException(500, "Не удалось прочитать файл счёта")
    o.status = "awaiting_payment"
    _log(db, o, "invoice_sent", f"Счёт {o.invoice_number} отправлен на {o.email}")
    db.commit()
    notify_user("invoice", o, files=[(f"invoice_{o.invoice_number}.pdf", data)])
    return {"ok": True}


@router.post("/{oid}/result")
def attach_result(
    oid: int,
    db=Depends(get_db),
    file: UploadFile | None = File(None),
    result_link: str = Form(""),
    result_comment: str = Form(""),
):
    o = _order_or_404(db, oid)
    result_link = result_link.strip()
    if result_link and not re.fullmatch(r"https?://\S+\.\S+", result_link):
        raise HTTPException(422, "Ссылка должна начинаться с http:// или https://")
    if len(result_comment) > 1000:
        raise HTTPException(422, "Комментарий длиннее 1000 символов")
    if file and file.filename:
        ext = os.path.splitext(file.filename)[1].lower()
        if ext not in ALLOWED_RESULT_EXT:
            raise HTTPException(415, "Недопустимый тип файла")
        data = file.file.read()
        if len(data) > settings.MAX_UPLOAD_MB * 1024 * 1024:
            raise HTTPException(413, "Файл больше 10 МБ — используйте ссылку на облако")
        name = f"{uuid.uuid4().hex}{ext}"
        try:
            with open(f"{settings.MEDIA_DIR}/results/{name}", "wb") as f:
                f.write(data)
        except Exception:
            raise HTTPException(500, "Не удалось сохранить файл")
        o.result_file = f"/media/results/{name}"
    o.result_link = result_link
    o.result_comment = result_comment
    _log(db, o, "result_attached", "Прикреплён результат")
    db.commit()
    return {"ok": True}


@router.post("/{oid}/result/send")
def send_result(oid: int, db=Depends(get_db)):
    o = _order_or_404(db, oid)
    if not o.result_file and not o.result_link:
        raise HTTPException(422, "Прикрепите файл или ссылку")
    files = []
    if o.result_file:
        real = o.result_file.replace("/media/", settings.MEDIA_DIR + "/", 1)
        if os.path.exists(real):
            try:
                with open(real, "rb") as f:
                    files.append((os.path.basename(real), f.read()))
            except Exception:
                raise HTTPException(500, "Не удалось прочитать файл результата")
    o.status = "done"
    _log(db, o, "result_sent", "Результат отправлен клиенту")
    db.commit()
    notify_user("result", o, files=files)
    return {"ok": True}


@router.get("/{oid}/attachments/{aid}")
def download_attachment(oid: int, aid: int, db=Depends(get_db)):
    o = _order_or_404(db, oid)
    att = next((a for a in o.attachments if a.id == aid), None)
    if not att:
        raise HTTPException(404, "Файл не найден")
    real = att.stored_path.replace("/media/", settings.MEDIA_DIR + "/", 1)
    if not os.path.exists(real):
        raise HTTPException(404, "Файл не найден")
    return FileResponse(real, filename=att.original_name)


@router.post("/{oid}/attachments/{aid}/vt-scan")
def vt_scan(oid: int, aid: int, db=Depends(get_db)):
    o = _order_or_404(db, oid)
    att = next((a for a in o.attachments if a.id == aid), None)
    if not att:
        raise HTTPException(404, "Файл не найден")
    real = att.stored_path.replace("/media/", settings.MEDIA_DIR + "/", 1)
    if not os.path.exists(real):
        raise HTTPException(404, "Файл не найден на сервере")
    res = scan_file(real)
    att.vt_status = res["status"]
    att.vt_report = res["report"]
    _log(db, o, "vt_scan", f"Файл {att.original_name}: {res['status']}")
    db.commit()
    return {"status": att.vt_status, "report": att.vt_report}
