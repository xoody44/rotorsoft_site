from datetime import date

from fpdf import FPDF
from fpdf.fonts import FontFace

from app.config import settings


def build_invoice_pdf(o, product_name: str) -> bytes:
    pdf = FPDF()
    pdf.add_page()
    pdf.add_font("DejaVu", "", settings.FONT_PATH)
    pdf.set_font("DejaVu", size=11)
    s = settings

    pdf.multi_cell(
        0,
        6,
        (
            f"{s.SELLER_NAME}\n"
            f"ИНН {s.SELLER_INN} / КПП {s.SELLER_KPP}\n"
            f"Адрес: {s.SELLER_ADDRESS}\n"
            f"Банк: {s.SELLER_BANK}, БИК {s.SELLER_BIK}\n"
            f"Р/с {s.SELLER_ACCOUNT}, К/с {s.SELLER_CORR}\n"
            f"Система налогообложения: {s.SELLER_TAX_REGIME}, без НДС"
        ),
    )
    pdf.ln(4)

    pdf.set_font("DejaVu", size=14)
    pdf.cell(
        0,
        8,
        f"Счёт № {o.invoice_number} от {date.today().strftime('%d.%m.%Y')}",
        new_x="LMARGIN",
        new_y="NEXT",
    )
    pdf.set_font("DejaVu", size=11)

    pdf.multi_cell(
        0,
        6,
        (
            f"Покупатель: {o.company or '—'}\n"
            f"ИНН {o.inn or '—'} / КПП {o.kpp or '—'}\n"
            f"Адрес: {o.legal_address or '—'}\n"
            f"Контактное лицо: {o.contact_person or '—'}"
        ),
    )
    pdf.ln(4)

    with pdf.table(
        col_widths=(10, 100, 20, 30, 30), line_height=7, headings_style=FontFace()
    ) as table:
        hdr = table.row()
        hdr.cell("№")
        hdr.cell("Наименование")
        hdr.cell("Кол-во")
        hdr.cell("Цена, ₽")
        hdr.cell("Сумма, ₽")
        row = table.row()
        row.cell("1")
        row.cell(product_name or "Услуги по заказу")
        row.cell("1")
        row.cell(f"{o.amount}")
        row.cell(f"{o.amount}")

    pdf.ln(4)
    pdf.cell(
        0,
        7,
        f"Итого: {o.amount} ₽. Без НДС (продавец применяет {s.SELLER_TAX_REGIME}).",
        new_x="LMARGIN",
        new_y="NEXT",
    )
    pdf.cell(
        0,
        7,
        f"Назначение платежа: оплата по счёту № {o.invoice_number} за {product_name or 'услуги'}. Без НДС.",
        new_x="LMARGIN",
        new_y="NEXT",
    )

    pdf.ln(10)
    pdf.cell(70, 7, "Директор", new_x="END")
    pdf.cell(50, 7, "____________________", new_x="END")
    pdf.cell(0, 7, f"/ {s.SELLER_DIRECTOR} /", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(70, 7, "Главный бухгалтер", new_x="END")
    pdf.cell(50, 7, "____________________", new_x="END")
    pdf.cell(0, 7, f"/ {s.SELLER_ACCOUNTANT} /", new_x="LMARGIN", new_y="NEXT")

    return bytes(pdf.output())
