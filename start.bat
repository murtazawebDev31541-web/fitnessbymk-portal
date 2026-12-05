@echo off
echo ===================================================
echo 🏋️ Starting fit_nessbymk PostgreSQL + Coaching Portal
echo ===================================================

set PATH=%LOCALAPPDATA%\Programs\nodejs;C:\Users\USER\AppData\Local\Python\pythoncore-3.12-64\Lib\site-packages\pgserver\pginstall\bin;%PATH%

echo [1/3] Starting PostgreSQL Database Server on port 5432...
start "PostgreSQL Server" /min "C:\Users\USER\AppData\Local\Python\pythoncore-3.12-64\Lib\site-packages\pgserver\pginstall\bin\postgres.exe" -D "%~dp0pgdata"

timeout /t 2 /nobreak >nul

echo [2/3] Launching pgAdmin 4 Desktop GUI...
start "" "%LOCALAPPDATA%\Programs\pgAdmin 4\runtime\pgAdmin4.exe"

echo [3/3] Starting Web Portal & Coach Dashboard...
start "fit_nessbymk Portal" cmd /k "npm start"

timeout /t 2 /nobreak >nul
echo Opening Portal in Browser...
start http://localhost:3000
start http://localhost:3000/coach.html

echo.
echo ✅ ALL SYSTEMS ONLINE!
echo ---------------------------------------------------
echo - Public Portal:  http://localhost:3000
echo - Coach CRM:      http://localhost:3000/coach.html
echo - pgAdmin 4:      Opening on Desktop
echo - PostgreSQL:     127.0.0.1:5432 (Database: fitnessbymk)
echo ===================================================
