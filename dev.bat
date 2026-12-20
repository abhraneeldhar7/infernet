@echo off
setlocal

set "ROOT=%~dp0"

start "inf-fastapi" /D "%ROOT%fastapi" cmd /k "title inf-fastapi && call .venv\Scripts\activate.bat && uvicorn app.main:app --reload --port 8000"
start "inf-nextjs" /D "%ROOT%nextjs" cmd /k "title inf-nextjs && bun dev"
start "opencode" /D "%ROOT%" cmd /k "title opencode && opencode"
start "ngrok" /D "%ROOT%" cmd /k "title ngrok && D:\tools\ngrok.exe http 8000"

cd /d "%ROOT%"
code .

endlocal
exit /b 0
