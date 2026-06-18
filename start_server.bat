@echo off
echo ===================================================
echo   Distributed Crowd Computing Server Setup ^& Start
echo ===================================================
echo.

:: Check if Python is installed
python --version >nul 2>&1
if errorlevel 1 goto nopython

:: Create virtual environment if it doesn't exist
if exist venv goto activate_venv
echo [INFO] Creating Python virtual environment (venv)...
python -m venv venv
if errorlevel 1 goto venvfail

:activate_venv
:: Activate virtual environment
echo [INFO] Activating virtual environment...
call venv\Scripts\activate
if errorlevel 1 goto activatefail

:: Install / Update dependencies
echo [INFO] Installing/Updating dependencies from requirements.txt...
python -m pip install --upgrade pip
pip install -r requirements.txt
if errorlevel 1 goto pipfail

:: Run Django migrations
echo [INFO] Running database migrations...
python manage.py migrate
if errorlevel 1 goto migratefail

:: Start Daphne development server
echo [INFO] Starting Django channels server on port 8000...
echo [INFO] Access the dashboard on your network at:
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr IPv4') do (
    for /f "tokens=1" %%b in ("%%a") do echo   - http://%%b:8000/
)
echo.
echo Press Ctrl+C to stop the server.
echo.
python manage.py runserver 0.0.0.0:8000 --noreload
goto end

:nopython
echo [ERROR] Python is not installed or not in your PATH.
echo Please install Python and add it to your System PATH variables.
goto end

:venvfail
echo [ERROR] Failed to create virtual environment.
goto end

:activatefail
echo [ERROR] Failed to activate virtual environment.
goto end

:pipfail
echo [ERROR] Failed to install dependencies.
goto end

:migratefail
echo [ERROR] Database migration failed.
goto end

:end
echo.
pause
