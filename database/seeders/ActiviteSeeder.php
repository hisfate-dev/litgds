<?php

namespace Database\Seeders;

use App\Models\Admission;
use App\Models\Lit;
use App\Models\Patient;
use App\Models\Service;
use App\Models\Utilisateur;
use App\Services\AgentProposition;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Dix jours d'activité fictive, calculés à rebours depuis l'heure de l'installation :
 * la démonstration est donc toujours « d'aujourd'hui ». Le tirage est fixe (même graine).
 */
class ActiviteSeeder extends Seeder
{
    // Occupés, disponibles, réservés, à nettoyer, en nettoyage. Total : 88 lits, 56 occupés.
    private const REPARTITION = [
        'Urgences' => [12, 1, 0, 1, 0], 'Réanimation' => [8, 1, 1, 0, 0], 'Médecine' => [14, 4, 1, 1, 0],
        'Maternité' => [6, 5, 0, 1, 0], 'Chirurgie' => [9, 6, 0, 1, 2], 'Cardiologie' => [7, 5, 0, 1, 1],
    ];

    private const NOMS = ['El Amrani', 'Bennani', 'Alaoui', 'Berrada', 'El Idrissi', 'Tahiri', 'Skalli', 'Ouazzani', 'Lahlou', 'Kabbaj',
        'Sefrioui', 'Benjelloun', 'Cherkaoui', 'Filali', 'Hajji', 'Jabri', 'Kettani', 'Lamrani', 'Mernissi', 'Naji', 'Rami', 'Sabri', 'Slaoui', 'Zerouali'];

    private array $lignes = ['patients' => [], 'admissions' => [], 'propositions' => [], 'occupations' => [], 'taches_nettoyage' => []];

    private array $journal = [];

    private const ATTENTES = [12, 41, 24, 34, 7];             // minutes d'attente des lits à nettoyer

    private int $sales = 0;

    private array $comptes = [];

    private int $n = 0;

    public function run(AgentProposition $agent): void
    {
        mt_srand(2026);
        $this->comptes = Utilisateur::with('role')->get()->groupBy('role.code')->map->pluck('id')->all();

        foreach (self::REPARTITION as $nom => $nombres) {
            $service = Service::with('lits')->where('nom', $nom)->first();
            $etats = array_merge(...array_map(fn ($e, $n) => array_fill(0, $n, $e),
                ['OCCUPE', 'DISPONIBLE', 'RESERVE', 'A_NETTOYER', 'EN_NETTOYAGE'], $nombres));
            foreach ($service->lits as $lit) {
                $etat = array_splice($etats, mt_rand(0, count($etats) - 1), 1)[0];
                $this->remonterLeTemps($lit, $etat);
            }
        }

        // Les demandes sont numérotées à partir de 1 pour l'historique ; celles d'aujourd'hui commencent à 2041.
        foreach ($this->lignes as $table => $lignes) {
            foreach (array_chunk($lignes, 200) as $bloc) {
                DB::table($table)->insert($bloc);
            }
        }
        $this->demandesDuJour($agent);
        usort($this->journal, fn ($a, $b) => $a['horodatage'] <=> $b['horodatage']);
        foreach (array_chunk($this->journal, 200) as $bloc) {
            DB::table('journal_evenements')->insert($bloc);
        }
    }

    private function remonterLeTemps(Lit $lit, string $etat): void
    {
        $curseur = now();                                     // on descend de maintenant vers J-10
        $tache = null;
        [$depuis, $entree, $sortie] = match ($etat) {
            'OCCUPE' => [null, now()->subMinutes(mt_rand(180, 4 * 1440)), null],
            'A_NETTOYER' => [$d = now()->subMinutes(self::ATTENTES[$this->sales++ % 5]), null, $d],
            'EN_NETTOYAGE' => [$d = now()->subMinutes(mt_rand(5, 25)), null, $d->copy()->subMinutes(mt_rand(8, 30))],
            'RESERVE' => [now()->subMinutes(mt_rand(8, 40)), null, null],
            default => [now()->subMinutes(mt_rand(30, 900)), null, null],
        };

        if ($etat === 'OCCUPE') {
            // Quelques sorties sont prévues dans les heures qui viennent, dont deux ou trois déjà dépassées.
            $prevue = now()->addMinutes(mt_rand(1, 100) <= 30 ? mt_rand(-40, 420) : mt_rand(600, 4 * 1440));
            $this->sejour($lit, $entree, null, $prevue);
            $curseur = $entree;
            $depuis = $entree;
        } elseif ($etat === 'A_NETTOYER' || $etat === 'EN_NETTOYAGE') {
            $debut = $etat === 'EN_NETTOYAGE' ? $depuis : null;
            $entree = $sortie->copy()->subMinutes(mt_rand(1440, 4 * 1440));
            $this->tache($lit, $this->sejour($lit, $entree, $sortie, $sortie), $sortie, $debut, null);
            $curseur = $entree;
        } else {
            $curseur = $etat === 'RESERVE' ? $depuis->copy()->subMinutes(mt_rand(60, 400)) : $depuis;
            $this->sejourPasse($lit, $curseur);
        }
        $lit->update(['etat' => $etat, 'derniere_maj' => $depuis]);

        while ($curseur->gt(now()->subDays(10))) {
            $curseur = $curseur->copy()->subMinutes(mt_rand(200, 3200));   // lit prêt, en attente d'un patient
            $this->sejourPasse($lit, $curseur);
        }
    }

    /** Séjour terminé et nettoyé, dont le lit est redevenu prêt à $pret. Recule $pret jusqu'à l'entrée. */
    private function sejourPasse(Lit $lit, Carbon &$pret): void
    {
        $debut = $pret->copy()->subMinutes(mt_rand(16, 38));
        $sortie = $debut->copy()->subMinutes(mt_rand(5, 32));
        $entree = $sortie->copy()->subMinutes(mt_rand(1440, 4 * 1440));
        $this->tache($lit, $this->sejour($lit, $entree, $sortie, $sortie), $sortie, $debut, $pret);
        $pret = $entree;
    }

    private function sejour(Lit $lit, Carbon $entree, ?Carbon $sortie, Carbon $prevue): int
    {
        $id = ++$this->n;
        $decision = $entree->copy()->subMinutes(mt_rand(10, 40));
        $demande = $decision->copy()->subMinutes(mt_rand(3, 24));
        $medecin = $this->au('MEDECIN');
        $score = mt_rand(74, 97);

        $this->lignes['patients'][] = $this->patient($id);
        $this->lignes['admissions'][] = ['id' => $id, 'type' => 'ENTREE', 'priorite' => $this->auHasard(['URGENTE', 'HAUTE', 'NORMALE', 'NORMALE']),
            'statut' => $sortie ? 'TERMINEE' : 'PLACEE', 'besoin_isolement' => $lit->isolement, 'besoin_moniteur' => $lit->moniteur,
            'date_demande' => $demande, 'patient_id' => $id, 'service_id' => $lit->service_id, 'utilisateur_id' => $this->au('ADMISSION')];
        $this->lignes['propositions'][] = ['id' => $id, 'admission_id' => $id, 'lit_id' => $lit->id, 'score' => $score,
            'rang' => mt_rand(1, 100) <= 78 ? 1 : 2, 'criteres' => '[]', 'statut' => 'VALIDEE', 'date_proposition' => $demande,
            'valideur_id' => $medecin, 'date_decision' => $decision];
        $this->lignes['occupations'][] = ['id' => $id, 'admission_id' => $id, 'lit_id' => $lit->id, 'proposition_id' => $id,
            'date_entree' => $entree, 'sortie_prevue' => $prevue, 'date_sortie' => $sortie];

        $this->noter($decision, 'RESERVATION', $lit, "{$lit->code} réservé pour la demande n° $id", 'MEDECIN', $medecin);
        $this->noter($entree, 'INSTALLATION', $lit, "Patient installé en {$lit->code}", 'INFIRMIER');
        if ($sortie) {
            $this->noter($sortie, 'SORTIE', $lit, "{$lit->code} à nettoyer : sortie du patient", 'INFIRMIER');
        }

        return $id;
    }

    private function tache(Lit $lit, int $occupation, Carbon $creation, ?Carbon $debut, ?Carbon $fin): void
    {
        $agent = $this->au('ENTRETIEN');
        $this->lignes['taches_nettoyage'][] = ['lit_id' => $lit->id, 'occupation_id' => $occupation, 'agent_id' => $debut ? $agent : null,
            'statut' => $fin ? 'TERMINEE' : ($debut ? 'EN_COURS' : 'A_FAIRE'),
            'date_creation' => $creation, 'date_debut' => $debut, 'date_fin' => $fin];
        if ($debut) {
            $this->noter($debut, 'NETTOYAGE_DEBUT', $lit, "Nettoyage de {$lit->code} commencé", 'ENTRETIEN', $agent);
        }
        if ($fin) {
            $this->noter($fin, 'NETTOYAGE_FIN', $lit, "{$lit->code} propre et disponible", 'ENTRETIEN', $agent);
        }
    }

    private function demandesDuJour(AgentProposition $agent): void
    {
        $services = Service::pluck('id', 'nom');
        $id = 2041;

        foreach (Lit::where('etat', 'RESERVE')->get() as $lit) {
            $a = $this->demande($id++, $lit->service_id, 'HAUTE', $lit->isolement, $lit->moniteur,
                $lit->derniere_maj->copy()->subMinutes(12), 'VALIDEE', 'Arrivée programmée');
            $medecin = $this->au('MEDECIN');
            $a->propositions()->create(['lit_id' => $lit->id, 'score' => 91, 'rang' => 1, 'criteres' => [], 'statut' => 'VALIDEE',
                'date_proposition' => $a->date_demande, 'valideur_id' => $medecin, 'date_decision' => $lit->derniere_maj]);
            $this->noter($lit->derniere_maj, 'RESERVATION', $lit, "{$lit->code} réservé pour la demande n° {$a->id}", 'MEDECIN', $medecin);
        }

        foreach ([
            ['Médecine', 'URGENTE', false, false, 14, 'Fièvre persistante, passage par les urgences'],
            ['Cardiologie', 'HAUTE', false, true, 18, 'Surveillance du rythme cardiaque'],
            ['Chirurgie', 'NORMALE', false, false, 6, 'Intervention programmée demain'],
            ['Maternité', 'HAUTE', false, false, 9, 'Accouchement prévu dans la journée'],
            ['Médecine', 'NORMALE', true, false, 32, 'Isolement préventif'],
        ] as [$nom, $priorite, $isolement, $moniteur, $minutes, $motif]) {
            $agent->proposer($this->demande($id++, $services[$nom], $priorite, $isolement, $moniteur, now()->subMinutes($minutes), 'EN_ATTENTE', $motif));
        }
    }

    private function demande(int $id, int $service, string $priorite, bool $isolement, bool $moniteur, Carbon $quand, string $statut, string $motif): Admission
    {
        $patient = Patient::forceCreate($this->patient(++$this->n, $motif === 'Accouchement prévu dans la journée'));
        $a = Admission::forceCreate(['id' => $id, 'type' => 'ENTREE', 'priorite' => $priorite, 'statut' => $statut, 'motif' => $motif,
            'besoin_isolement' => $isolement, 'besoin_moniteur' => $moniteur, 'date_demande' => $quand,
            'patient_id' => $patient->id, 'service_id' => $service, 'utilisateur_id' => $auteur = $this->au('ADMISSION')]);
        $this->noter($quand, 'DEMANDE', $a, "Admission demandée n° $id, {$a->service->nom}", 'ADMISSION', $auteur);

        return $a;
    }

    private function patient(int $id, bool $maternite = false): array
    {
        $sexe = $maternite ? 'F' : $this->auHasard(['F', 'M']);

        return ['id' => $id, 'identifiant_fictif' => sprintf('PF-%05d', $id), 'sexe' => $sexe,
            'nom' => chr(mt_rand(65, 90)).'. '.$this->auHasard(self::NOMS),
            'date_naissance' => now()->subDays($maternite ? mt_rand(20, 40) * 365 : mt_rand(18, 88) * 365 + mt_rand(0, 364))->toDateString()];
    }

    private function noter(Carbon $quand, string $type, $cible, string $description, string $role, ?int $par = null): void
    {
        $this->journal[] = ['horodatage' => $quand->format('Y-m-d H:i:s'), 'type_action' => $type, 'entite' => class_basename($cible),
            'entite_id' => $cible->id, 'description' => $description, 'utilisateur_id' => $par ?? $this->au($role), 'role' => $role];
    }

    private function au(string $role): int
    {
        return $this->auHasard($this->comptes[$role]->all());
    }

    private function auHasard(array $choix): mixed
    {
        return $choix[mt_rand(0, count($choix) - 1)];
    }
}
