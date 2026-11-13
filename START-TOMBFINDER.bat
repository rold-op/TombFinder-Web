@echo off
REM ============================================================
REM  TombFinder - START (works offline)
REM  Database : data\tombfinder.db  (SQLite)
REM  OCR      : backend\ocr_worker.py (local PaddleOCR PP-OCRv4 Server)
REM  Map      : data\map-tiles       (cached OpenStreetMap)
REM ============================================================
cd /d "%~dp0"
title TombFinder Server

if not exist "node_modules" (
  echo Node packages are missing. Run SETUP-FIRST-TIME.bat first.
  pause
  exit /b 1
)

if not exist "dist\index.html" (
  echo Building the web app for the first time...
  call npm run build || (pause & exit /b 1)
)

set "NODE_ENV=production"
echo Starting TombFinder on http://localhost:3000  (close this window to stop)
start "" /b cmd /c "timeout /t 3 >nul & start http://localhost:3000"
call node node_modules\tsx\dist\cli.mjs server.ts
pause

