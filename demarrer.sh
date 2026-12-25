#!/bin/sh
# Lance LitGDS sur macOS ou Linux. « ./demarrer.sh neuf » recrée les données de démonstration.
cd "$(dirname "$0")" || exit 1
[ -f .env ] || cp .env.example .env
[ -f vendor/autoload.php ] || composer install --no-interaction || exit 1
if [ "$1" = neuf ]; then php artisan litgds:installer --force || exit 1; else php artisan litgds:installer || exit 1; fi
echo "LitGDS : http://localhost:8000"
php artisan serve --port=8000
