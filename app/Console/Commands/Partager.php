<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Symfony\Component\Process\Process;

/** Relie cette version Laravel + MySQL au site public, par un tunnel Cloudflare gratuit. */
class Partager extends Command
{
    protected $signature = 'litgds:partager {--cloudflared=cloudflared : Programme du tunnel} {--site=https://litgds.hisfate.workers.dev}';

    protected $description = 'Ouvre un tunnel Cloudflare et y relie le site public';

    private const PORT = 8100;

    private bool $fini = false;

    public function handle(): int
    {
        $this->trap(fn () => [SIGINT, SIGTERM], fn () => $this->fini = true);

        // Les pages d'erreur détaillées sont coupées : tout le monde peut ouvrir cette adresse.
        $serveur = new Process(
            [PHP_BINARY, '-S', '127.0.0.1:'.self::PORT, base_path('vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php')],
            public_path(),
            ['APP_ENV' => 'production', 'APP_DEBUG' => 'false', 'SESSION_SECURE_COOKIE' => 'true', 'PHP_CLI_SERVER_WORKERS' => '4'],
            timeout: null,
        );
        $serveur->disableOutput()->start();
        $tunnel = new Process([$this->option('cloudflared'), 'tunnel', '--url', 'http://127.0.0.1:'.self::PORT], base_path(), timeout: null);
        $tunnel->start();
        $this->line('Ouverture du tunnel...');

        [$adresse, $sortie, $relie, $prochain, $debut] = [null, '', null, 0, time()];
        while (! $this->fini && $serveur->isRunning() && $tunnel->isRunning()) {
            $sortie = substr($sortie.$tunnel->getIncrementalErrorOutput().$tunnel->getIncrementalOutput(), -20000);
            $tunnel->clearOutput()->clearErrorOutput();
            if (! $adresse && preg_match('#https?://(?!api\.)([a-z0-9-]+\.trycloudflare\.com|127\.0\.0\.1:\d+(?=/essai))#', $sortie, $m)) {
                $adresse = $m[0];
                $this->info("Adresse du tunnel : $adresse");
            }
            if ($adresse && time() >= $prochain) {
                [$ok, $message] = $this->signaler($adresse);
                if ($ok !== $relie || ! $ok) {
                    $ok ? $this->info("{$this->option('site')} montre maintenant la version Laravel + MySQL. Gardez cette fenêtre ouverte.")
                        : $this->warn("Site public pas encore relié : $message Nouvel essai dans quelques secondes.");
                }
                $relie = $ok;
                $prochain = time() + ($ok ? 30 : 5);
            }
            if (! $adresse && time() - $debut > 60) {
                break;
            }
            usleep(300000);
        }

        $panne = ! $this->fini;
        if ($panne) {
            $this->error($serveur->isRunning() ? 'Le tunnel ne s\'est pas ouvert, ou il s\'est arrêté.' : 'Le serveur LitGDS s\'est arrêté : le port '.self::PORT.' est peut-être déjà pris.');
            $this->line(substr($sortie, -1500));
        }
        $tunnel->stop(3);
        $serveur->stop(3);

        return $panne ? self::FAILURE : self::SUCCESS;
    }

    /** Envoie l'adresse au site public. curl utilise les certificats du système, que le PHP de XAMPP n'a pas toujours. */
    private function signaler(string $adresse): array
    {
        $fichier = storage_path('app/partage.cle');
        if (! is_file($fichier)) {
            return [false, 'le fichier storage/app/partage.cle manque. L\'adresse du tunnel fonctionne quand même.'];
        }
        $curl = new Process(['curl', '-sS', '-m', '20', '-w', '\n%{http_code}', '-H', 'Authorization: Bearer '.trim(file_get_contents($fichier)), '-H', 'Content-Type: text/plain', '--data-raw', $adresse, $this->option('site').'/relais']);
        $curl->setTimeout(30)->run();
        $lignes = explode("\n", trim($curl->getOutput()));
        $code = array_pop($lignes);

        return [$code === '200', json_decode(implode('', $lignes))->message ?? trim($curl->getErrorOutput() ?: "réponse $code.")];
    }
}
