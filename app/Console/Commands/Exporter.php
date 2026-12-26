<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Prépare les données de départ du site en ligne à partir de la base MySQL.
 * Les dates deviennent un décalage en secondes (« @-3600 » = il y a une heure) : le site les recale sur l'heure d'ouverture.
 */
class Exporter extends Command
{
    protected $signature = 'litgds:exporter';

    protected $description = 'Écrit les données et les réglages de départ du site en ligne';

    private const TABLES = ['services', 'lits', 'patients', 'sejours', 'admissions', 'propositions', 'occupations', 'constantes',
        'prescriptions', 'soins', 'notes_suivi' => 'notes', 'transports', 'pannes', 'taches_nettoyage' => 'taches', 'journal_evenements' => 'journal'];

    private const OUI_NON = ['ouvert', 'isolement', 'moniteur', 'besoin_isolement', 'besoin_moniteur', 'oxygene', 'conscience_alteree', 'urgent', 'actif'];

    public function handle(): int
    {
        $t0 = now()->startOfSecond();
        $valeur = fn ($v, string $colonne) => match (true) {
            is_string($v) && preg_match('/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/', $v) === 1 => '@'.(int) $t0->diffInSeconds(now()->parse($v)),
            in_array($colonne, self::OUI_NON, true) => (bool) $v,
            $colonne === 'criteres' => json_decode($v),
            $colonne === 'temperature' => (float) $v,
            default => $v,
        };

        $tables = [];
        foreach (self::TABLES as $table => $nom) {
            $tables[$nom] = $this->compacter(DB::table(is_int($table) ? $nom : $table)->orderBy('id')->get(), $valeur);
        }
        // Jamais les mots de passe : le site en ligne n'accepte que les comptes de présentation.
        $tables['utilisateurs'] = $this->compacter(DB::table('utilisateurs')->join('roles', 'roles.id', '=', 'role_id')->orderBy('utilisateurs.id')
            ->where('email', 'like', '%@litgds.local')->get(['utilisateurs.id', 'nom', 'prenom', 'email', 'actif', 'service_id', 'roles.code AS role']), $valeur);

        foreach (['src/reglages.json' => config('litgds'), 'public/depart.json' => $tables] as $fichier => $contenu) {
            file_put_contents(base_path("enligne/$fichier"), json_encode($contenu, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n");
            $this->info("Écrit : enligne/$fichier");
        }

        return self::SUCCESS;
    }

    private function compacter($lignes, callable $valeur): array
    {
        $colonnes = array_keys((array) $lignes->first());

        return ['colonnes' => $colonnes, 'lignes' => $lignes->map(fn ($l) => array_map(fn ($c) => $valeur($l->$c, $c), $colonnes))->all()];
    }
}
