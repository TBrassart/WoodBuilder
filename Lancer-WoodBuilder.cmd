@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 22 ou plus recent est necessaire. & pause & exit /b 1)
echo Ouvrez http://127.0.0.1:4173 dans votre navigateur.
node scripts\serve.mjs
pause
