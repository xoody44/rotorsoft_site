from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DATABASE_URL: str = "postgresql+psycopg2://rotor:rotor@localhost:5432/rotorsoft"
    SECRET_KEY: str = "change-me"
    ADMIN_USERNAME: str = "admin"
    ADMIN_PASSWORD: str = "change-me"
    JWT_EXPIRE_HOURS: int = 12
    FRONTEND_URL: str = "http://localhost:3000"
    BASE_URL: str = "https://rotorsoft.ru"

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "no-reply@rotorsoft.ru"
    ADMIN_EMAIL: str = "info@rotorsoft.ru"

    SELLER_NAME: str = "ООО «РоторСофт»"
    SELLER_INN: str = "7700000000"
    SELLER_KPP: str = "7700001001"
    SELLER_ADDRESS: str = "г. Москва"
    SELLER_BANK: str = "АО «Банк»"
    SELLER_BIK: str = "044525225"
    SELLER_ACCOUNT: str = "40702810000000000000"
    SELLER_CORR: str = "30101810000000000000"

    MEDIA_DIR: str = "media"
    MAX_UPLOAD_MB: int = 10
    FONT_PATH: str = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

    VIRUSTOTAL_API_KEY: str = ""

    REVALIDATE_SECRET: str = ""

    SELLER_DIRECTOR: str = "Мельников И. А."
    SELLER_ACCOUNTANT: str = "Мельников И. А."
    SELLER_TAX_REGIME: str = "АУСН 8%"


settings = Settings()
