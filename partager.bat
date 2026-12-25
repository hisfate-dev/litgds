@echo off
chcp 65001 >nul
cd /d "%~dp0"
title LitGDS en ligne

rem Relie https://litgds.hisfate.workers.dev a cette version Laravel + MySQL, par un tunnel Cloudflare gratuit.
rem Le site revient a sa version de secours quand cette fenetre est fermee.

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

rem 3. Base prete, puis serveur, tunnel et liaison avec le site public ("partager.bat neuf" recalcule les donnees)
if /i "%~1"=="neuf" ( "%PHP%" artisan litgds:installer --force ) else ( "%PHP%" artisan litgds:installer )
if errorlevel 1 ( pause & exit /b 1 )
"%PHP%" artisan litgds:partager --cloudflared="%~dp0%TUNNEL%"
pause
