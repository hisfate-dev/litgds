#!/usr/bin/env bash
# Relie https://litgds.hisfate.workers.dev à cette version Laravel + MySQL, par un tunnel Cloudflare gratuit.
# Le site revient à sa version de secours quand ce script s'arrête (Ctrl+C). « ./partager.sh neuf » recalcule les données.
set -e
cd "$(dirname "$0")"
command -v cloudflared >/dev/null || { echo "Installez cloudflared : https://developers.cloudflare.com/tunnel/downloads/"; exit 1; }
[ -f .env ] && [ -f vendor/autoload.php ] || { echo "Lancez d'abord ./demarrer.sh une fois."; exit 1; }
if [ "$1" = neuf ]; then php artisan litgds:installer --force; else php artisan litgds:installer; fi
exec php artisan litgds:partager
