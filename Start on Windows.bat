@echo off
rem Double-click to open the room.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo This needs Node.js, which is free. Its page is opening: install the LTS version, then double-click this file again.
  start "" https://nodejs.org/en/download
  pause
  exit /b 1
)
node serve.mjs --open
pause
