@echo off
REM ============================================================
REM Excel AI - Start All Servers
REM ============================================================
REM Starts: Frontend + Backend + Guardrails in separate windows
REM ============================================================

echo.
echo ========================================
echo   Excel AI - Starting All Servers
echo ========================================
echo.

cd /d "%~dp0"

REM Start Guardrails Server (Python) in new window
echo [1/3] Starting Guardrails AI Server...
start "Guardrails Server" cmd /c "cd server\guardrails && call venv\Scripts\activate && guardrails start --config=./config.py --port=8000"

REM Wait a moment for Guardrails to start
timeout /t 3 /nobreak > nul

REM Start Backend Server (Node.js) in new window
echo [2/3] Starting Backend Server...
start "Backend Server" cmd /c "cd server && npm run dev"

REM Wait a moment for Backend to start
timeout /t 2 /nobreak > nul

REM Start Frontend (Webpack) in new window
echo [3/3] Starting Frontend...
start "Frontend" cmd /c "npm run start"

echo.
echo ========================================
echo   All Servers Starting!
echo ========================================
echo.
echo   Guardrails: http://localhost:8000
echo   Backend:    http://localhost:4000
echo   Frontend:   http://localhost:3000
echo.
echo   Press any key to exit this window.
echo   (Servers will keep running)
echo ========================================
pause > nul
