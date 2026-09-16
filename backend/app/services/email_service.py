import re
import smtplib
from email import encoders
from email.mime.base import MIMEBase
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from threading import Thread

from app.config import settings

STATUS_RU = {
    "new": "Новая",
    "invoice_issued": "Счёт выставлен",
    "awaiting_payment": "Ожидает оплаты",
    "paid": "Оплачен",
    "in_progress": "В работе",
    "done": "Завершён",
    "cancelled": "Отменён",
}

_SURNAME = re.compile(
    r"(ов|ев|ёв|ин|ын|ский|цкой|ской|ой|ич|ая|яя|ева|ова|ина|ына)$", re.I
)


def _greeting(contact: str) -> str:
    parts = (contact or "").split()
    if not parts:
        return "Здравствуйте!"
    if len(parts) >= 2 and _SURNAME.search(parts[0]):
        return f"Здравствуйте, {parts[1]}!"
    return f"Здравствуйте, {parts[0]}!"


def _send(
    to: str, subject: str, body: str, files: list[tuple[str, bytes]] | None = None
):
    def task():
        try:
            msg = MIMEMultipart()
            msg["From"] = settings.SMTP_FROM
            msg["To"] = to
            msg["Subject"] = subject
            msg.attach(MIMEText(body, "plain", "utf-8"))
            for name, data in files or []:
                part = MIMEBase("application", "octet-stream")
                part.set_payload(data)
                encoders.encode_base64(part)
                part.add_header("Content-Disposition", f'attachment; filename="{name}"')
                msg.attach(part)
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20) as s:
                s.starttls()
                s.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                s.send_message(msg)
        except Exception as e:
            print("SMTP error:", e)

    Thread(target=task, daemon=True).start()


def _head(o) -> str:
    return f"Заказ №{o.number}" + (f", продукт: {o.product.name}" if o.product else "")


def notify_user(event: str, o, files=None):
    head = _head(o)
    hi = _greeting(o.contact_person)
    texts = {
        "received": (
            "Заявка получена — " + head,
            f"{hi}\n\nМы получили вашу заявку ({head}). Мы свяжемся с вами по email.",
        ),
        "invoice": (
            "Счёт выставлен — " + head,
            f"{hi}\n\nПо вашему заказу ({head}) сформирован счёт на сумму {o.amount} ₽. "
            f"Счёт во вложении. Оплата — безналичный перевод для юридических лиц.",
        ),
        "paid": (
            "Оплата подтверждена — " + head,
            f"{hi}\n\nМы подтвердили оплату заказа ({head}). Работа взята в выполнение.",
        ),
        "result": (
            "Результат отправлен — " + head,
            f"{hi}\n\nЗаказ ({head}) завершён. Результат: {o.result_link or 'файл во вложении'}. "
            f"Комментарий: {o.result_comment or '—'}",
        ),
        "cancelled": (
            "Заказ отменён — " + head,
            f"{hi}\n\nЗаказ ({head}) отменён. Если это ошибка — напишите нам.",
        ),
    }
    s, b = texts[event]
    _send(o.email, s, b, files)


def notify_admin(event: str, o):
    head = _head(o)
    texts = {
        "new": (
            "Новая заявка на сайте",
            f"Поступила новая заявка: {head}. Email: {o.email}, компания: {o.company or '—'}"
            + (f", файлов приложено: {len(o.attachments)}" if o.attachments else "")
            + ".",
        ),
        "invoice": (
            "Счёт сформирован",
            f"По заказу {head} сформирован счёт на {o.amount} ₽.",
        ),
        "status": (
            "Статус заказа изменён — " + head,
            f"Заказ {head} переведён в статус: {STATUS_RU.get(o.status, o.status)}.",
        ),
    }
    s, b = texts[event]
    _send(settings.ADMIN_EMAIL, s, b)
