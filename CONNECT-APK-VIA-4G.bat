@echo off
title TombFinder 4G/5G Remote Mobile Link
cd /d "%~dp0"

echo ============================================================
echo   TombFinder 4G/5G Remote Phone Connection (Backend 3000)
echo ============================================================
echo.
echo NOTE: Make sure START-TOMBFINDER.bat is running on this PC!
echo.
echo Creating a secure public HTTPS link for your phone...
echo (Keep this window OPEN while using the mobile app on 4G)
echo.
call npx localtunnel --port 3000
pause

