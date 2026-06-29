@echo off
setlocal EnableDelayedExpansion
title Distributed Crowd Computing HTTPS Launcher

cd /d "d:\Distributed Crowd Computing Web Server"

:: Verify virtual environment exists
if not exist venv (
    echo [ERROR] Virtual environment 'venv' not found. Please run start_server.bat first.
    pause
    exit /b
)

:: Generate SSL keys if missing
if not exist cert.pem (
    echo [*] SSL Certificate not found. Generating self-signed keys...
    venv\Scripts\python.exe generate_cert.py
)

if not exist cert.pem (
    echo [ERROR] Failed to generate SSL cert.pem. Exiting.
    pause
    exit /b
)

:: Launch Daphne
echo.
echo ============================================================
echo  Daphne is starting over HTTPS (SSL)...
echo ============================================================
echo.
echo  Access the dashboard securely:
echo    - On this machine:  https://localhost:8000/admin-dashboard/
echo.

set FOUND=0
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /C:"IPv4"') do (
    for /f "tokens=1" %%b in ("%%a") do (
        echo    - On local network: https://%%b:8000/admin-dashboard/
        set FOUND=1
    )
)
if "!FOUND!"=="0" (
    echo    - On local network: https://localhost:8000/admin-dashboard/ ^(could not detect local IP^)
)

echo.
echo  Note: Since this is a self-signed certificate, your browser
echo        will display a warning. You can safely click:
echo        "Advanced" -^> "Proceed to ... (unsafe)" to continue.
echo ============================================================
echo.

venv\Scripts\daphne.exe -e ssl:8000:privateKey=key.pem:certKey=cert.pem crowd_computing.asgi:application
pause
