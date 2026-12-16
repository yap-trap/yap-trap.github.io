@echo off
cd /d "%~dp0"
where node.exe >nul 2>&1 || (echo Please install Node.js from nodejs.org first. & pause & exit /b 1)
if not exist "node_modules\ws\index.js" call npm.cmd ci --omit=dev --no-audit --no-fund
node server.js --open
pause
