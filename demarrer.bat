@echo off
chcp 65001 >nul
cd /d "%~dp0"
title LitGDS

rem 1. Trouver PHP : celui de XAMPP, sinon celui du PATH
set "PHP=C:\xampp\php\php.exe"
if not exist "%PHP%" set "PHP=php"
"%PHP%" -r "exit(PHP_VERSION_ID >= 80200 ? 0 : 1);" 2>nul
if errorlevel 1 (
  echo PHP 8.2 ou plus est introuvable. Installez XAMPP : https://www.apachefriends.org
  pause & exit /b 1
)

rem 2. Premier lancement : configuration et dependances
if not exist .env copy .env.example .env >nul
if not exist vendor\autoload.php (
  call composer install --no-interaction
  if errorlevel 1 ( echo Composer est necessaire : https://getcomposer.org & pause & exit /b 1 )
)

rem 3. Base de donnees (creee seulement si elle n'existe pas ; "demarrer.bat neuf" repart de zero)
if /i "%~1"=="neuf" ( "%PHP%" artisan litgds:installer --force ) else ( "%PHP%" artisan litgds:installer )
if errorlevel 1 ( pause & exit /b 1 )

rem 4. Serveur
start "" http://localhost:8000
"%PHP%" artisan serve --port=8000
