@echo off
echo ===================================================
echo   Stopping Distributed Crowd Computing Server
echo ===================================================
echo.

:: Find the PID on port 8000 and terminate it
set found=0
for /f "tokens=5" %%a in ('netstat -aon ^| findstr 8000 ^| findstr LISTENING') do (
    echo [INFO] Found process %%a listening on port 8000. Terminating...
    taskkill /f /pid %%a
    set found=1
)

if %found%==1 (
    echo [INFO] Server stopped successfully.
) else (
    echo [INFO] No server process found running on port 8000.
)

echo.
pause
