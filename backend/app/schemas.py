import re

from pydantic import BaseModel, EmailStr, field_validator

from datetime import datetime


def _limit(v: str, n: int) -> str:
    if len(v) > n:
        raise ValueError(f"Допустимо не более {n} символов")
    return v


class DocOut(BaseModel):
    id: int
    name: str
    url: str


class ProductOut(BaseModel):
    id: int
    name: str
    slug: str
    short_description: str
    full_description: str
    price: int | None
    product_type: str
    partner_url: str | None
    seo_title: str | None
    seo_description: str | None
    documents: list[DocOut] = []
    images: list[str] = []


class LoginIn(BaseModel):
    username: str
    password: str

    @field_validator("username")
    @classmethod
    def u_len(cls, v):
        return _limit(v.strip(), 100)

    @field_validator("password")
    @classmethod
    def p_len(cls, v):
        return _limit(v, 200)


class OrderUpdate(BaseModel):
    email: EmailStr | None = None
    phone: str | None = None
    company: str | None = None
    inn: str | None = None
    kpp: str | None = None
    legal_address: str | None = None
    contact_person: str | None = None
    comment: str | None = None
    amount: int | None = None

    @field_validator(
        "phone", "company", "legal_address", "contact_person", "inn", "kpp", "comment"
    )
    @classmethod
    def required_if_present(cls, v):
        if v is None:
            return v
        v = v.strip()
        if not v:
            raise ValueError("Это обязательное поле")
        return v

    @field_validator("email")
    @classmethod
    def email_norm(cls, v):
        return v.strip().lower() if v is not None else v

    @field_validator("phone")
    @classmethod
    def phone_check(cls, v):
        if v is None:
            return v
        if not re.fullmatch(r"[+0-9\s()\-]+", v):
            raise ValueError("Телефон: только цифры и символы + ( ) -")
        if len(re.sub(r"\D", "", v)) < 10:
            raise ValueError("В телефоне не меньше 10 цифр")
        return _limit(v, 50)

    @field_validator("company")
    @classmethod
    def company_len(cls, v):
        return _limit(v, 300) if v is not None else v

    @field_validator("legal_address")
    @classmethod
    def address_len(cls, v):
        return _limit(v, 500) if v is not None else v

    @field_validator("contact_person")
    @classmethod
    def contact_len(cls, v):
        return _limit(v, 200) if v is not None else v

    @field_validator("comment")
    @classmethod
    def comment_len(cls, v):
        return _limit(v, 1000) if v is not None else v

    @field_validator("inn")
    @classmethod
    def inn_check(cls, v):
        if v is None:
            return v
        if not re.fullmatch(r"\d{10}(\d{2})?", v):
            raise ValueError("ИНН — 10 или 12 цифр")
        return v

    @field_validator("kpp")
    @classmethod
    def kpp_check(cls, v):
        if v is None:
            return v
        if not re.fullmatch(r"\d{9}", v):
            raise ValueError("КПП — 9 цифр")
        return v

    @field_validator("amount")
    @classmethod
    def amount_check(cls, v):
        if v is None:
            return v
        if v <= 0 or v > 10_000_000:
            raise ValueError("Сумма должна быть от 1 до 10 000 000")
        return v


class StatusIn(BaseModel):
    status: str


class InvoiceIn(BaseModel):
    amount: int | None = None

    @field_validator("amount")
    @classmethod
    def amount_check(cls, v):
        if v is None:
            return v
        if v <= 0 or v > 10_000_000:
            raise ValueError("Сумма должна быть от 1 до 10 000 000")
        return v


class ProductIn(BaseModel):
    name: str
    slug: str
    short_description: str = ""
    full_description: str = ""
    price: int | None = None
    status: str = "draft"
    product_type: str = "own"
    partner_url: str | None = None
    seo_title: str | None = None
    seo_description: str | None = None

    @field_validator("name")
    @classmethod
    def name_check(cls, v):
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Слишком короткое название")
        return _limit(v, 200)

    @field_validator("slug")
    @classmethod
    def slug_check(cls, v):
        v = v.strip().lower()
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", v):
            raise ValueError("Slug: только латиница в нижнем регистре, цифры и дефисы")
        return _limit(v, 200)

    @field_validator("short_description")
    @classmethod
    def short_len(cls, v):
        return _limit(v.strip(), 500)

    @field_validator("full_description")
    @classmethod
    def full_len(cls, v):
        return _limit(v.strip(), 10000)

    @field_validator("seo_title")
    @classmethod
    def seot_len(cls, v):
        return _limit(v.strip(), 300) if v else v

    @field_validator("seo_description")
    @classmethod
    def seod_len(cls, v):
        return _limit(v.strip(), 500) if v else v

    @field_validator("price")
    @classmethod
    def price_check(cls, v):
        if v is None:
            return v
        if v < 0 or v > 10_000_000:
            raise ValueError("Цена должна быть от 0 до 10 000 000")
        return v

    @field_validator("status")
    @classmethod
    def status_check(cls, v):
        if v not in ("draft", "published", "archived"):
            raise ValueError("Неизвестный статус")
        return v

    @field_validator("product_type")
    @classmethod
    def type_check(cls, v):
        if v not in ("own", "partner"):
            raise ValueError("Неизвестный тип продукта")
        return v

    @field_validator("partner_url")
    @classmethod
    def partner_url_check(cls, v, info):
        if info.data.get("product_type") == "partner":
            if not v or not re.fullmatch(r"https?://\S+\.\S+", v.strip()):
                raise ValueError("Нужна корректная ссылка http(s)://")
            return _limit(v.strip(), 500)
        return v


class NewsIn(BaseModel):
    text: str
    status: str = "draft"

    @field_validator("text")
    @classmethod
    def text_check(cls, v):
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Слишком короткий текст")
        return _limit(v, 2000)

    @field_validator("status")
    @classmethod
    def status_check(cls, v):
        if v not in ("draft", "published"):
            raise ValueError("Неизвестный статус")
        return v


class NewsOut(BaseModel):
    id: int
    text: str
    image_url: str | None
    status: str
    created_at: datetime
