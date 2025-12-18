@echo off
REM ============================================================
REM Excel AI - Stop All Servers
REM ============================================================

echo Stopping all Excel AI servers...

REM Kill Node.js processes (backend and frontend)
taskkill /F /IM node.exe /T 2>nul

REM Kill Python processes (Guardrails)
taskkill /F /IM python.exe /T 2>nul

echo.
echo All servers stopped.
pause
