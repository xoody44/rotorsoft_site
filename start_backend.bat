@echo off
chcp 65001 >nul
cd /d "%~dp0backend"
echo REVALIDATE_SECRET=rotorsoft-revalidate-2026>>.env.local
if not exist .env copy .env.windows-demo .env
if not exist .venv python -m venv .venv
call .venv\Scripts\activate.bat
pip install -r requirements.txt -q
echo.
echo === Бэкенд запущен: http://localhost:8000 ===
uvicorn app.main:app --port 8000
pause