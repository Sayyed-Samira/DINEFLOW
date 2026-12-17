@echo off
cd /d "%~dp0"
start "DINEFLOW API" /D "%~dp0server" cmd /k "if not exist node_modules npm install && npm run dev"
timeout /t 3 /nobreak >nul
start "DINEFLOW WEB" /D "%~dp0client" cmd /k "if not exist node_modules npm install && npm run dev"
echo DINEFLOW terminals opened. Visit http://localhost:5173 after Vite starts.
