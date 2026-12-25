#!/usr/bin/env bash
# Publie cette version Laravel + MySQL à une adresse https provisoire, par un tunnel Cloudflare gratuit.
# L'adresse fonctionne tant que ce script tourne (Ctrl+C pour arrêter).
set -e
cd "$(dirname "$0")"
command -v cloudflared >/dev/null || { echo "Installez cloudflared : https://developers.cloudflare.com/tunnel/downloads/"; exit 1; }
[ -f .env ] && [ -f vendor/autoload.php ] || { echo "Lancez d'abord ./demarrer.sh une fois."; exit 1; }
php artisan litgds:installer
APP_ENV=production APP_DEBUG=false SESSION_SECURE_COOKIE=true PHP_CLI_SERVER_WORKERS=4 \
  php artisan serve --port=8100 --no-reload &
trap 'kill $! 2>/dev/null' EXIT
cloudflared tunnel --url http://127.0.0.1:8100
