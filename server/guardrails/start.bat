@echo off
REM Guardrails Server Startup Script for Windows

echo Starting Guardrails AI Server...

cd /d "%~dp0"

REM Activate venv and start server
call venv\Scripts\activate
guardrails start --config=./config.py --port=8000
