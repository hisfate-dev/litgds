@echo off
chcp 65001 >nul
cd /d "%~dp0"
title LitGDS en ligne

rem Publie cette version Laravel + MySQL a une adresse https provisoire, par un tunnel Cloudflare gratuit.
rem L'adresse fonctionne tant que cette fenetre reste ouverte.

if exist "C:\xampp\php\php.exe" ( set "PHP=C:\xampp\php\php.exe" ) else ( set "PHP=php" )

rem 1. L'application doit deja avoir ete lancee une fois avec demarrer.bat
if not exist .env ( echo Lancez d'abord demarrer.bat une fois. & pause & exit /b 1 )
if not exist vendor\autoload.php ( echo Lancez d'abord demarrer.bat une fois. & pause & exit /b 1 )

rem 2. Programme officiel de Cloudflare, telecharge une seule fois
set "TUNNEL=storage\app\cloudflared.exe"
if not exist "%TUNNEL%" (
  echo Telechargement de cloudflared...
  curl.exe -fL -o "%TUNNEL%.part" https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
  if errorlevel 1 ( echo Telechargement impossible. & pause & exit /b 1 )
  move /y "%TUNNEL%.part" "%TUNNEL%" >nul
)

rem 3. Serveur a part, port 8100 : les pages d'erreur detaillees sont coupees pour le public
"%PHP%" artisan litgds:installer
if errorlevel 1 ( pause & exit /b 1 )
set "APP_ENV=production"
set "APP_DEBUG=false"
set "SESSION_SECURE_COOKIE=true"
start "Serveur LitGDS" /min "%PHP%" artisan serve --port=8100 --no-reload

echo.
echo L'adresse publique s'affiche ci-dessous : https://....trycloudflare.com
echo Fermez cette fenetre et la fenetre "Serveur LitGDS" pour tout arreter.
echo.
"%TUNNEL%" tunnel --url http://127.0.0.1:8100
pause
