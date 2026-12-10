@echo off
setlocal

set "ROOT=%~dp0"
set "FASTAPI_VENV=%ROOT%fastapi\.venv"
set "NEXTJS_DIR=%ROOT%nextjs"

if not exist "%FASTAPI_VENV%\Scripts\activate.bat" (
  echo [error] fastapi virtualenv not found at %FASTAPI_VENV%
  echo         create it first: python -m venv fastapi\.venv
  pause
  exit /b 1
)
if not exist "%NEXTJS_DIR%\node_modules" (
  echo [error] nextjs node_modules not found at %NEXTJS_DIR%
  echo         install first: cd nextjs ^&^& bun install
  pause
  exit /b 1
)

rem each server runs in its own visible console so ctrl+c in one does not kill the other
start "infernet-fastapi" cmd /k "cd /d "%ROOT%fastapi" && call ".venv\Scripts\activate.bat" && uvicorn app.main:app --reload --port 8000"
start "infernet-nextjs" cmd /k "cd /d "%NEXTJS_DIR%" && bun dev"

endlocal
exit /b 0
