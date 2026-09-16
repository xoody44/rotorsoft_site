@echo off
chcp 65001 >nul
cd /d "%~dp0frontend"
echo NEXT_PUBLIC_API_URL=http://localhost:8000>.env.local
if not exist node_modules call npm install
echo === Сайт запущен: http://localhost:3000 ===
call npm run dev
pause