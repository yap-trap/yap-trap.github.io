@echo off
cd /d "%~dp0"
where node.exe >nul 2>&1 || (echo Please install Node.js from nodejs.org first. & pause & exit /b 1)
node next\build.js || (pause & exit /b 1)
node server.js --next --open
pause
