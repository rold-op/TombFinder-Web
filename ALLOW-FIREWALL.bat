@echo off
:: BatchSubclass - Request Admin Elevation
>nul 2>&1 "%SYSTEMROOT%\system32\cacls.exe" "%SYSTEMROOT%\system32\config\system"
if '%errorlevel%' NEQ '0' (
    echo Requesting Administrative Privileges...
    goto UACPrompt
) else ( goto gotAdmin )

:UACPrompt
    echo Set UAC = CreateObject^("Shell.Application"^) > "%temp%\getadmin.vbs"
    echo UAC.ShellExecute "%~s0", "", "", "runas", 1 >> "%temp%\getadmin.vbs"
    "%temp%\getadmin.vbs"
    exit /B

:gotAdmin
    if exist "%temp%\getadmin.vbs" ( del "%temp%\getadmin.vbs" )
    pushd "%CD%"
    CD /D "%~dp0"

echo ============================================================
echo  Opening Windows Firewall for TombFinder (Ports 3000 & 5173)
echo ============================================================
netsh advfirewall firewall delete rule name="TombFinder Backend Server (3000)" >nul 2>&1
netsh advfirewall firewall delete rule name="TombFinder Mobile App (5173)" >nul 2>&1

netsh advfirewall firewall add rule name="TombFinder Backend Server (3000)" dir=in action=allow protocol=TCP localport=3000
netsh advfirewall firewall add rule name="TombFinder Mobile App (5173)" dir=in action=allow protocol=TCP localport=5173

echo.
echo ============================================================
echo  SUCCESS! Ports 3000 and 5173 are now open in Windows Firewall.
echo  Your phone can now connect over Wi-Fi.
echo ============================================================
pause
