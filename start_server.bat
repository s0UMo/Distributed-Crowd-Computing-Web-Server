@echo off
setlocal EnableDelayedExpansion
title Distributed Crowd Computing Server

:: ============================================================
::  COLOR CODES
::  0=Black 1=Blue 2=Green 3=Aqua 4=Red 5=Purple 6=Yellow 7=White
:: ============================================================

call :header
echo.

:: ─── STEP 1: Python Check ───────────────────────────────────
call :step "1" "Checking Python installation..."
python --version >nul 2>&1
if errorlevel 1 (
    call :error "Python is not installed or not in your PATH."
    echo.
    echo   Please download and install Python from:
    echo   ^> https://www.python.org/downloads/
    echo.
    echo   During installation, make sure to check:
    echo   [*] Add Python to PATH
    goto end
)
for /f "tokens=*" %%v in ('python --version 2^>^&1') do set PYVER=%%v
call :ok "Found !PYVER!"

:: ─── STEP 2: Virtual Environment ────────────────────────────
call :step "2" "Setting up virtual environment..."
if exist venv (
    call :ok "Virtual environment already exists, skipping creation."
) else (
    echo       Creating new virtual environment...
    python -m venv venv
    if errorlevel 1 (
        call :error "Failed to create virtual environment."
        echo.
        echo   Try running:  python -m pip install virtualenv
        goto end
    )
    call :ok "Virtual environment created."
)

:: ─── STEP 3: Activate venv ──────────────────────────────────
call :step "3" "Activating virtual environment..."
call venv\Scripts\activate
if errorlevel 1 (
    call :error "Could not activate the virtual environment."
    echo.
    echo   Try deleting the 'venv' folder and re-running this script.
    goto end
)
call :ok "Virtual environment active."

:: ─── STEP 4: Dependencies ───────────────────────────────────
call :step "4" "Installing / updating dependencies..."
echo.
python -m pip install --upgrade pip -q
pip install -r requirements.txt
if errorlevel 1 (
    echo.
    call :error "Dependency installation failed."
    echo.
    echo   Check that 'requirements.txt' exists in this folder.
    echo   You can also try:  pip install -r requirements.txt --no-cache-dir
    goto end
)
call :ok "All dependencies up to date."

:: ─── STEP 5: Migrations ─────────────────────────────────────
call :step "5" "Running database migrations..."
echo.
python manage.py migrate
if errorlevel 1 (
    echo.
    call :error "Database migration failed."
    echo.
    echo   Common fixes:
    echo     - Delete 'db.sqlite3' and re-run to start fresh
    echo     - Check for syntax errors in your models
    goto end
)
call :ok "Database is up to date."

:: ─── LAUNCH ─────────────────────────────────────────────────
echo.
echo  ============================================================
echo   Server is starting...
echo  ============================================================
echo.
echo   Access the dashboard from any device on your network:
echo.

set FOUND=0
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /C:"IPv4"') do (
    for /f "tokens=1" %%b in ("%%a") do (
        echo     http://%%b:8000/
        set FOUND=1
    )
)
if "!FOUND!"=="0" echo     http://localhost:8000/    ^(could not detect local IP^)

echo.
echo   Press Ctrl+C to stop the server at any time.
echo  ============================================================
echo.

python manage.py runserver 0.0.0.0:8000 --noreload
goto end


:: ============================================================
::  HELPER SUBROUTINES
:: ============================================================

:header
cls
color 0A
echo.
echo  ============================================================
echo.
echo      Distributed Crowd Computing  ^|  Server Launcher
echo.
echo  ============================================================
exit /b

:step
echo.
echo  [STEP %~1] %~2
exit /b

:ok
echo         [  OK  ]  %~1
exit /b

:error
echo.
color 0C
echo  ============================================================
echo   ERROR: %~1
echo  ============================================================
color 0A
exit /b

:end
echo.
echo  ============================================================
echo   Session ended. Press any key to close this window.
echo  ============================================================
echo.
pause >nul