@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is not installed. Install LTS from https://nodejs.org then run this again.
  pause
  exit /b 1
)
if not exist .env.local copy .env.example .env.local >nul
if not exist node_modules (
  echo Installing Mova dependencies...
  call npm.cmd install
  if errorlevel 1 (
    echo Dependency install failed. Check internet and terminal errors.
    pause
    exit /b 1
  )
)
echo Starting Mova. Open http://localhost:3000 in your browser.
call npm.cmd run dev
pause
