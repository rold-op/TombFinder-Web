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
  if exist "backend\venv" (
    echo Removing incomplete or incompatible backend\venv...
    rmdir /s /q "backend\venv"
  )
  call :find_python
  if not defined PYTHON_EXE (
    echo ERROR: Could not find a standard Windows Python 3.10-3.12 installation.
    echo MSYS2 Python ^(which creates venv\bin instead of venv\Scripts^) is not compatible with PaddleOCR.
    echo Please install Python 3.11 from https://www.python.org/downloads/ and run this file again.
    goto :error
  )
  echo Using Python: "%PYTHON_EXE%"
  "%PYTHON_EXE%" -m venv backend\venv || goto :error
  if not exist "backend\venv\Scripts\python.exe" (
    echo ERROR: Created virtual environment is missing backend\venv\Scripts\python.exe.
    goto :error
  )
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

:find_python
set "PYTHON_EXE="
for %%V in (3.11 3.12 3.10) do (
  for /f "delims=" %%P in ('py -%%V -c "import sys; print(sys.executable)" 2^>nul') do (
    if exist "%%P" (
      set "PYTHON_EXE=%%P"
      exit /b 0
    )
  )
)
for %%P in (
  "%LOCALAPPDATA%\Programs\Python\Python311\python.exe"
  "%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
  "%LOCALAPPDATA%\Programs\Python\Python310\python.exe"
  "%ProgramFiles%\Python311\python.exe"
  "%ProgramFiles%\Python312\python.exe"
  "%ProgramFiles%\Python310\python.exe"
  "C:\Python311\python.exe"
  "C:\Python312\python.exe"
  "C:\Python310\python.exe"
) do (
  if exist %%P (
    set "PYTHON_EXE=%%~P"
    exit /b 0
  )
)
for /f "delims=" %%P in ('where python 2^>nul') do (
  echo "%%P" | findstr /i "msys WindowsApps" >nul
  if errorlevel 1 (
    set "PYTHON_EXE=%%P"
    exit /b 0
  )
)
exit /b 1

