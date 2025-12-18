@echo off
REM Update Guardrails from Git
REM Run this to sync with latest Guardrails AI updates

echo Updating Guardrails AI from GitHub...

cd /d "%~dp0"

REM Update git submodule
cd lib
git fetch origin
git pull origin main
cd ..

REM Reinstall from source
call venv\Scripts\activate
pip install -e lib

echo.
echo Guardrails AI updated successfully!
pause
