@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 scripts\catalog_admin.py
) else (
  python scripts\catalog_admin.py
)
if errorlevel 1 pause
