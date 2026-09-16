# RotorSoft — корпоративный сайт

Презентация компании, витрина продуктов, приём заявок, формирование PDF-счетов для юрлиц (без НДС, АУСН 8%), отправка результатов по email..

## 1. Стек и архитектура

- Backend: FastAPI (Python 3.13), SQLAlchemy 2, Alembic, PostgreSQL 16, fpdf2 (счета), smtplib (SMTP).
- Frontend: Next.js 14 (App Router, SSR), TypeScript, Tailwind CSS.
- Инфраструктура: Docker Compose, nginx (reverse proxy + SSL), Let's Encrypt (certbot).

Схема: браузер → nginx (80/443) → /api и /media → backend:8000; всё остальное → frontend:3000.

## 2. Структура репозитория

```
rotorsoft/
├── docker-compose.yml        # все сервисы: db, backend, frontend, nginx, certbot
├── .env.example              # шаблон переменных окружения
├── .gitignore                # .env, media/, node_modules/, .next/
├── deploy/nginx.conf         # конфиг nginx (домен, SSL, proxy)
├── backend/                  # FastAPI
│   ├── app/
│   │   ├── config.py         # чтение .env + дефолты для локалки
│   │   ├── models.py         # Product, Order, OrderLog, AdminUser
│   │   ├── routers/          # public, admin_auth, admin_orders, admin_products
│   │   └── services/         # email_service.py, invoice_pdf.py
│   ├── alembic/              # миграции
│   └── Dockerfile
├── frontend/                 # Next.js
│   ├── app/                  # страницы (публичные + /admin)
│   ├── components/           # Header, Footer, Logo, OrderForm, admin/*
│   ├── lib/                  # api.ts, adminApi.ts, statuses.ts
│   ├── public/               # favicon, логотипы (положите файлы сюда)
│   └── Dockerfile
└── docs/TEST_PLAN.md         # план тестирования перед сдачей
```

## 3. Локальный запуск

### 3.1 Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env   # для локалки: DATABASE_URL=postgresql+psycopg2://rotor:rotor@localhost:5432/rotorsoft
alembic revision --autogenerate -m init   # только первый раз
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```
При первом старте автоматически создаётся админ из `ADMIN_USERNAME` / `ADMIN_PASSWORD` (пароль хранится в БД как bcrypt-хэш).

> Локально без Docker для кириллицы в PDF нужен шрифт: скачайте `DejaVuSans.ttf` и укажите путь в `.env` → `FONT_PATH=/path/to/DejaVuSans.ttf`. В Docker он уже установлен.

### 3.2 Frontend
```bash
cd frontend
npm install
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local
npm run dev   # http://localhost:3000, админка: /admin/login
```