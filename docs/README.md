# RotorSoft — корпоративный сайт

Презентация компании, витрина продуктов, приём заявок, формирование PDF-счетов для юрлиц (без НДС, УСН 6%), отправка результатов по email. Без онлайн-оплаты, корзины и личного кабинета клиента (согласно ТЗ).

## 1. Стек и архитектура

- Backend: FastAPI (Python 3.12), SQLAlchemy 2, Alembic, PostgreSQL 16, fpdf2 (счета), smtplib (SMTP).
- Frontend: Next.js 14 (App Router, SSR), TypeScript, Tailwind CSS.
- Инфраструктура: Docker Compose, nginx (reverse proxy + SSL), Let's Encrypt (certbot).

Схема: браузер → nginx (80/443) → /api и /media → backend:8000; всё остальное → frontend:3000.

## 2. Структура репозитория

```
rotorsoft/
├── docker-compose.yml        # все сервисы: db, backend, frontend, nginx, certbot
├── .env.example              # шаблон переменных окружения
├── .gitignore                # ОБЯЗАТЕЛЬНО: .env, media/, node_modules/, .next/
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

## 4. Деплой на VPS (rotorsoft.ru)

1. Настройте DNS: A-записи `rotorsoft.ru` и `www.rotorsoft.ru` на IP сервера.
2. `git clone`, `cp .env.example .env`, заполните значения (раздел 5.1). В проде `DATABASE_URL` должен указывать на сервис `db`: `postgresql+psycopg2://rotor:<DB_PASSWORD>@db:5432/rotorsoft`.
3. В `deploy/nginx.conf` **временно закомментируйте** блок `server { listen 443 ... }` и выполните `docker compose up -d --build`.
4. Выпустите сертификат:
   ```bash
   docker compose run --rm certbot certonly --webroot -w /var/www/certbot \
     -d rotorsoft.ru -d www.rotorsoft.ru --email info@rotorsoft.ru --agree-tos --no-eff-email
   ```
5. Раскомментируйте блок 443 в `deploy/nginx.conf`, затем `docker compose exec nginx nginx -s reload`.
6. Продление SSL (cron): `0 4 * * * cd /opt/rotorsoft && docker compose run --rm certbot renew && docker compose exec -T nginx nginx -s reload`
7. Резервные копии (cron): см. раздел 9.

## 5. ЧТО И ГДЕ ЗАМЕНЯТЬ (полный список)

### 5.1 `.env` (копия `.env.example`)
| Переменная | Что это | Пример |
|---|---|---|
| `DB_PASSWORD` | пароль PostgreSQL | сгенерируйте случайный |
| `DATABASE_URL` | строка подключения (хост `db` в docker, `localhost` локально) | см. выше |
| `SECRET_KEY` | секрет JWT админки | `openssl rand -hex 32` |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | вход в админку (создаётся при первом старте) | смените после первой авторизации? — нет, пароль читается из .env только при создании админа; чтобы сменить позже — поменяйте в .env и удалите строку admin_users, либо через SQL-хэш |
| `FRONTEND_URL` | CORS: адрес фронтенда | `https://rotorsoft.ru` |
| `NEXT_PUBLIC_API_URL` | адрес API для фронтенда (вшивается **в момент сборки**) | `https://rotorsoft.ru` |
| `SMTP_*` | почта для уведомлений | хост/порт/логин/пароль |
| `ADMIN_EMAIL` | куда слать письма администратору | `info@rotorsoft.ru` |
| `SELLER_*` | реквизиты для счёта (ИНН, КПП, банк, счета) | данные заказчика |

### 5.2 Файлы фронтенда ВНЕ `.env`
| Файл | Что заменить | Примечание |
|---|---|---|
| `app/robots.ts` | `https://rotorsoft.ru` в строке `sitemap:` | свой домен |
| `app/sitemap.ts` | `const base = "https://rotorsoft.ru"` | свой домен |
| `app/layout.tsx` | `metadataBase: new URL("https://rotorsoft.ru")` и текст `description` | домен + финальное описание компании |
| `components/Footer.tsx` | email `info@rotorsoft.ru`, телефон `+7 (495) 123-45-67`, город | реальные контакты заказчика |
| `app/page.tsx` | заголовок/подзаголовок первого экрана и абзац «О компании» (помечен комментарием «текст-заглушка») | финальные тексты |
| `app/privacy/page.tsx` | массив `sections` — шаблонный текст политики | итоговый текст заказчика |
| `app/terms/page.tsx` | массив `sections` — шаблонная оферта | итоговый текст заказчика |
| `components/Logo.tsx` | SVG-заглушка знака «R» | если заказчик дал фирменный логотип: положите `public/logo.svg` и замените содержимое `LogoMark` на `<img src="/logo.svg" className={className} alt="RotorSoft" />` |
| `public/` | favicon | положите `favicon.ico` / `icon.png` (App Router подхватит автоматически) |
| `lib/api.ts`, `lib/adminApi.ts` | fallback `http://localhost:8000` | **не менять** — это только локальный fallback; в проде значение даёт `NEXT_PUBLIC_API_URL` при сборке |

> Важно: `NEXT_PUBLIC_*` и правки домена в файлах фронтенда требуют пересборки: `docker compose build frontend && docker compose up -d frontend`.

### 5.3 Файлы бэкенда ВНЕ `.env`
| Файл | Что заменить | Примечание |
|---|---|---|
| `services/invoice_pdf.py` | формулировки счёта (шапка, «Назначение платежа…», строка про УСН) | согласовать итоговый шаблон с заказчиком/бухгалтерией; реквизиты подставляются из `.env` |
| `services/email_service.py` | словари `texts` в `notify_user` / `notify_admin` — тексты писем | правьте формулировки, не меняя ключи событий |
| `routers/public.py` | лимит антиспама: `600` сек и `5` заявок в `create_order` | при необходимости |
| `config.py` | дефолтные значения | **не менять** — всё перекрывается `.env` |

### 5.4 Деплой
| Файл | Что заменить |
|---|---|
| `deploy/nginx.conf` | `server_name rotorsoft.ru www.rotorsoft.ru;` (в двух блоках) |
| `docker-compose.yml` | имя пользователя/БД (`rotor`, `rotorsoft`) — только синхронно с `DATABASE_URL` |

## 6. Логотип и favicon
1. Положите в `frontend/public/`: `logo.svg` (или `logo.png`), `favicon.ico`.
2. Для замены заглушки в шапке/футере правьте `components/Logo.tsx` (см. 5.2). Цвета сайта уже заданы в `tailwind.config.ts` под фирменную гамму (navy `#0B0B60`, cyan `#2EE6EA`).

## 7. Контент-заглушки (до передачи текстов заказчиком)
- Главная: hero + «О компании» (`app/page.tsx`).
- Юр. страницы (`app/privacy/page.tsx`, `app/terms/page.tsx`).
- Описания продуктов и документы — заполняются через админку, не в коде.
- SEO-тексты продуктов — поля `seo_title`, `seo_description` в админке.

## 8. Почта и переход на транзакционный сервис
Письма шлются через SMTP из `.env` (функция `_send` в `backend/app/services/email_service.py`, отправка в фоновом потоке). Если доставка плохая: замените тело функции `_send` на вызов API транзакционного сервиса (Unisender / Mailgun / SendGrid) — сигнатуру `(to, subject, body, files)` сохраните, остальной код не меняется.

## 9. Резервные копии и восстановление
```bash
# ежедневно в 03:00, хранение 7 дней (cron)
0 3 * * * docker exec rotorsoft-db-1 pg_dump -U rotor rotorsoft | gzip > /backups/rotorsoft_$(date +\%F).sql.gz && find /backups -name "*.gz" -mtime +7 -delete
```
Восстановление:
```bash
gunzip -c /backups/rotorsoft_YYYY-MM-DD.sql.gz | docker exec -i rotorsoft-db-1 psql -U rotor -d rotorsoft
```
Media-файлы (счета, результаты, изображения) лежат в docker-volume `media` — включайте их в бэкап-стратегию (`docker run --rm -v rotorsoft_media:/data -v $PWD:/backup alpine tar czf /backup/media.tar.gz -C /data .`).

## 10. Инструкция по админ-панели (памятка для заказчика)
1. Вход: `https://rotorsoft.ru/admin/login` (логин/пароль из `.env`). Сессия — JWT, хранится в браузере; «Выйти» — в сайдбаре.
2. **Продукты → «+ Добавить продукт»**: название (slug сформируется сам), цена «от» (пусто = индивидуально), статус «опубликован» — продукт появится на сайте. Тип: «Наш продукт» (форма заявки) или «Партнёрский» + ссылка — тогда на сайте кнопка «Купить» ведёт на сайт партнёра, форма отключается.
3. В карточке продукта: загрузка изображений и документов (PDF/DOC).
4. **Заказы**: поиск и фильтр по статусу. Карточка заказа: «Редактировать» (реквизиты перед счётом) → «Сформировать PDF-счёт» (сумма из продукта или вручную) → «Скачать счёт» / «Отправить счёт на email» → после оплаты статус «Оплачен» → блок «Результат» (файл ≤10 МБ или ссылка + комментарий) → «Отправить результат» (заказ завершится, клиент получит письмо). История — в «Логах».

## 11. Состав передачи (по ТЗ)
Исходный код и доступ к репозиторию; доступы к серверу и админ-панели; `.env.example`; этот README; `docs/TEST_PLAN.md`; заполненный чек-лист приёмки; работающий сайт на `rotorsoft.ru` по HTTPS.

## 12. Тестирование
См. `docs/TEST_PLAN.md` — выполняется перед демонстрацией и финальной приёмкой.