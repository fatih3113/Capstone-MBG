@echo off
cd /d "%~dp0ml-service"
if not exist "venv\Scripts\uvicorn.exe" (
  echo [ERROR] venv\Scripts\uvicorn.exe tidak ditemukan di %cd%
  pause
  exit /b 1
)
echo Menjalankan ML Service di http://localhost:8000 ...
"venv\Scripts\uvicorn.exe" app.main:app --host 0.0.0.0 --port 8000
pause
