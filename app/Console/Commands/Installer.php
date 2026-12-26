<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use PDO;
use PDOException;

/** Prépare tout en une commande : clé, base MySQL, tables et données de départ. */
class Installer extends Command
{
    protected $signature = 'litgds:installer {--force : Efface la base et recommence}';

    protected $description = 'Crée la base MySQL et y charge les données de départ';

    public function handle(): int
    {
        if (! config('app.key')) {
            $this->callSilently('key:generate', ['--force' => true]);
        }

        $c = config('database.connections.mysql');
        try {
            $pdo = new PDO("mysql:host={$c['host']};port={$c['port']}", $c['username'], $c['password']);
        } catch (PDOException $e) {
            $this->error("MySQL ne répond pas sur {$c['host']}:{$c['port']}. Démarrez MySQL dans XAMPP, puis relancez.");
            $this->line($e->getMessage());

            return self::FAILURE;
        }

        $base = str_replace('`', '', $c['database']);
        $pdo->exec("CREATE DATABASE IF NOT EXISTS `$base` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        $a = fn (string $table) => (bool) $pdo->query("SHOW TABLES FROM `$base` LIKE '$table'")->fetch();
        $pleine = $a('lits');
        if ($pleine && ! $a('sejours')) {
            $this->warn('La base vient d\'une ancienne version de LitGDS. Elle est recréée avec le parcours du patient.');
            $pleine = false;
        }

        if ($pleine && ! $this->option('force')) {
            $this->info("La base « $base » est déjà prête. Pour repartir de zéro : php artisan litgds:installer --force");

            return self::SUCCESS;
        }

        $this->call('migrate:fresh', ['--seed' => true, '--force' => true]);
        $this->info('LitGDS est prêt.');

        return self::SUCCESS;
    }
}
