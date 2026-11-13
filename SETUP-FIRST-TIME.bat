@echo off
REM ============================================================
REM  TombFinder - FIRST-TIME SETUP (run once, needs internet)
REM  Installs everything so the system can run fully offline.
REM ============================================================
cd /d "%~dp0"
title TombFinder - First-time setup

echo.
echo [1/5] Installing Node.js packages...
call npm install || goto :error

echo.
echo [2/5] Creating Python virtual environment (backend\venv)...
if not exist "backend\venv\Scripts\python.exe" (
  python -m venv backend\venv || goto :error
)

echo.
echo [3/5] Installing Python OCR packages (PaddleOCR) - this can take a while...
call backend\venv\Scripts\python.exe -m pip install --upgrade pip
call backend\venv\Scripts\python.exe -m pip install -r backend\requirements.txt || goto :error

echo.
echo [4/5] Downloading PaddleOCR PP-OCRv4 Server models for offline high-accuracy use...
call backend\venv\Scripts\python.exe backend\setup_ocr_models.py || goto :error

echo.
echo [5/5] Downloading offline map tiles for the cemetery area...
call npm run download-tiles

echo.
echo Building the web app...
call npm run build || goto :error

echo.
echo ============================================================
echo  Setup complete! You can now go offline.
echo  Start the system any time with START-TOMBFINDER.bat
echo ============================================================
pause
exit /b 0

:error
echo.
echo *** Setup failed. Read the error above, fix it, and run this file again. ***
pause
exit /b 1

