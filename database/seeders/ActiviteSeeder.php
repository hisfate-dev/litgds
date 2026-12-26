<?php

namespace Database\Seeders;

use App\Enums\EtatLit;
use App\Models\Admission;
use App\Models\Lit;
use App\Models\Service;
use App\Models\Utilisateur;
use App\Services\AgentProposition;
use App\Services\Score;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Dix jours d'activité, calculés à rebours depuis l'heure de l'installation, avec des patients inventés.
 * Le tirage est fixe (même graine). Les textes viennent de database/donnees/cas.json.
 */
class ActiviteSeeder extends Seeder
{
    // Occupés, disponibles, réservés, à nettoyer, en nettoyage, hors service. Total : 88 lits, 56 occupés.
    private const REPARTITION = [
        'Urgences' => [12, 1, 0, 1, 0, 0], 'Réanimation' => [8, 1, 1, 0, 0, 0], 'Médecine' => [14, 4, 1, 1, 0, 0],
        'Maternité' => [6, 5, 0, 1, 0, 0], 'Chirurgie' => [9, 5, 0, 1, 2, 1], 'Cardiologie' => [7, 5, 0, 1, 1, 0],
    ];

    private const ATTENTES = [12, 41, 24, 34, 7];             // minutes d'attente des lits à nettoyer

    private const PREMIERE_DEMANDE_DU_JOUR = 2041;

    private const AGGRAVE = 23;                               // un séjour sur 23 s'aggrave : l'alerte doit servir

    private array $lignes = ['patients' => [], 'sejours' => [], 'admissions' => [], 'propositions' => [], 'occupations' => [], 'taches_nettoyage' => [],
        'constantes' => [], 'prescriptions' => [], 'soins' => [], 'notes_suivi' => [], 'transports' => [], 'pannes' => []];

    private array $journal = [];

    private array $cas;

    private array $comptes = [];

    private int $sales = 0;

    private int $n = 0;

    public function run(AgentProposition $agent): void
    {
        mt_srand(2026);
        $this->cas = json_decode(file_get_contents(database_path('donnees/cas.json')), true);
        $this->comptes = Utilisateur::with('role')->get()->groupBy('role.code')->map->pluck('id')->all();
        $etats = array_column(EtatLit::cases(), 'value');      // DISPONIBLE, RESERVE, OCCUPE, A_NETTOYER, EN_NETTOYAGE, HORS_SERVICE

        foreach (self::REPARTITION as $nom => [$occupes, $libres, $reserves, $sales, $menage, $pannes]) {
            $service = Service::with('lits')->where('nom', $nom)->first();
            $tirage = array_merge(...array_map(fn ($e, $n) => array_fill(0, $n, $e), $etats, [$libres, $reserves, $occupes, $sales, $menage, $pannes]));
            foreach ($service->lits as $lit) {
                $this->remonterLeTemps($lit->setRelation('service', $service), array_splice($tirage, mt_rand(0, count($tirage) - 1), 1)[0]);
            }
        }
        $this->urgencesDuJour();
        $this->sortiesEtCourses();

        foreach ($this->lignes as $table => $lignes) {
            foreach (array_chunk($lignes, 200) as $bloc) {
                DB::table($table)->insert($bloc);
            }
        }
        Admission::with('service')->where('statut', 'EN_ATTENTE')->get()->each(fn ($a) => $agent->proposer($a));

        usort($this->journal, fn ($a, $b) => $a['horodatage'] <=> $b['horodatage']);
        foreach (array_chunk($this->journal, 200) as $bloc) {
            DB::table('journal_evenements')->insert($bloc);
        }
    }

    private function remonterLeTemps(Lit $lit, string $etat): void
    {
        $curseur = now();                                     // on descend de maintenant vers J-10
        [$depuis, $entree, $sortie] = match ($etat) {
            'OCCUPE' => [null, now()->subMinutes(mt_rand(180, 4 * 1440)), null],
            'A_NETTOYER' => [$d = now()->subMinutes(self::ATTENTES[$this->sales++ % 5]), null, $d],
            'EN_NETTOYAGE' => [$d = now()->subMinutes(mt_rand(5, 25)), null, $d->copy()->subMinutes(mt_rand(8, 30))],
            'RESERVE' => [now()->subMinutes(mt_rand(8, 40)), null, null],
            'HORS_SERVICE' => [now()->subMinutes(190), null, null],
            default => [now()->subMinutes(mt_rand(30, 2600)), null, null],
        };

        if ($etat === 'OCCUPE') {
            // Quelques sorties sont prévues dans les heures qui viennent, dont deux ou trois déjà dépassées.
            $prevue = now()->addMinutes(mt_rand(1, 100) <= 12 ? mt_rand(-60, 420) : mt_rand(600, 4 * 1440));
            $this->sejour($lit, $entree, null, $prevue);
            $depuis = $curseur = $entree;
        } elseif ($etat === 'A_NETTOYER' || $etat === 'EN_NETTOYAGE') {
            $debut = $etat === 'EN_NETTOYAGE' ? $depuis : null;
            $entree = $sortie->copy()->subMinutes(mt_rand(1440, 4 * 1440));
            $this->tache($lit, $this->sejour($lit, $entree, $sortie, $sortie), $sortie, $debut, null);
            $curseur = $entree;
        } else {
            $curseur = $etat === 'DISPONIBLE' ? $depuis : $depuis->copy()->subMinutes(mt_rand(60, 400));
            $this->sejourPasse($lit, $curseur);
        }
        $lit->update(['etat' => $etat, 'derniere_maj' => $depuis]);

        if ($etat === 'RESERVE') {
            $this->arriveeReservee($lit, $depuis);
        } elseif ($etat === 'HORS_SERVICE') {
            $motif = 'Barrière latérale bloquée';
            $this->lignes['pannes'][] = ['lit_id' => $lit->id, 'utilisateur_id' => $par = $this->au('INFIRMIER'), 'motif' => $motif, 'date_debut' => $depuis];
            $this->noter($depuis, 'PANNE', $lit, "{$lit->code} hors service : $motif", 'INFIRMIER', $par);
        }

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

    /** Un séjour complet dans ce lit : arrivée, tri, décision, réservation, installation, suivi et, s'il est terminé, sortie. */
    private function sejour(Lit $lit, Carbon $entree, ?Carbon $sortie, Carbon $prevue): int
    {
        $id = ++$this->n;
        $service = $lit->service->nom;
        $cas = $this->auHasard($this->cas['cas'][$service]);
        $programme = str_contains($cas['motif'], 'programmée');
        $reservation = $entree->copy()->subMinutes(mt_rand(10, 40));
        $decision = $reservation->copy()->subMinutes(mt_rand(3, 24));
        $tri = $programme ? null : $decision->copy()->subMinutes(mt_rand(12, 70));
        $arrivee = $tri ? $tri->copy()->subMinutes(mt_rand(3, 14)) : $decision;
        $medecin = $this->au('MEDECIN');
        $actif = $sortie === null;
        $this->patient($id, $service === 'Maternité' ? 'F' : null, $cas['age'] ?? ($service === 'Maternité' ? [20, 40] : [18, 88]), $actif);
        $decidee = $sortie?->copy()->subMinutes(mt_rand(50, 200));

        $this->lignes['sejours'][] = $this->ligneSejour($id, $id, ['voie' => $programme ? 'PROGRAMMEE' : 'URGENCES', 'arrivee_par' => $programme ? 'MOYENS_PERSONNELS' : $this->auHasard(['MOYENS_PERSONNELS', 'MOYENS_PERSONNELS', 'AMBULANCE', 'AUTRE_HOPITAL']),
            'motif' => $cas['motif'], 'etape' => $actif ? 'HOSPITALISE' : 'SORTI', 'tri_niveau' => $programme ? null : ($service === 'Réanimation' ? 1 : mt_rand(2, 4)), 'diagnostic' => $cas['diagnostic'], 'medecin_id' => $medecin,
            'date_arrivee' => $arrivee, 'date_tri' => $tri, 'date_decision' => $decision, 'date_installation' => $entree, 'date_sortie_decidee' => $decidee, 'date_sortie' => $sortie,
            'sortie_mode' => $sortie ? $this->auHasard(['DOMICILE', 'DOMICILE', 'DOMICILE', 'DOMICILE', 'AUTRE_HOPITAL']) : null,
            'sortie_compte_rendu' => $sortie ? "{$cas['diagnostic']}. {$cas['note']} Évolution favorable, sortie autorisée." : null,
            'sortie_consignes' => $sortie ? 'Repos quelques jours. Revenir aux urgences en cas de fièvre ou de douleur inhabituelle.' : null]);
        $this->lignes['admissions'][] = ['id' => $id, 'sejour_id' => $id, 'type' => 'ENTREE', 'priorite' => $this->auHasard(['URGENTE', 'HAUTE', 'NORMALE', 'NORMALE']),
            'statut' => $sortie ? 'TERMINEE' : 'PLACEE', 'besoin_isolement' => $lit->isolement, 'besoin_moniteur' => $lit->moniteur, 'motif' => $cas['motif'],
            'date_demande' => $decision, 'patient_id' => $id, 'service_id' => $lit->service_id, 'utilisateur_id' => $medecin];
        $this->lignes['propositions'][] = ['id' => $id, 'admission_id' => $id, 'lit_id' => $lit->id, 'score' => mt_rand(74, 97),
            'rang' => mt_rand(1, 100) <= 78 ? 1 : 2, 'criteres' => '[]', 'statut' => 'VALIDEE', 'date_proposition' => $decision,
            'valideur_id' => $medecin, 'date_decision' => $reservation];
        $this->lignes['occupations'][] = ['id' => $id, 'admission_id' => $id, 'lit_id' => $lit->id, 'proposition_id' => $id,
            'date_entree' => $entree, 'sortie_prevue' => $prevue, 'date_sortie' => $sortie];

        $numero = $this->numero($id);
        $this->noter($reservation, 'RESERVATION', $lit, "{$lit->code} réservé pour la demande n° $id", 'MEDECIN', $medecin, $id);
        $this->noter($entree, 'INSTALLATION', $lit, "Patient installé en {$lit->code}", 'INFIRMIER', null, $id);
        if ($sortie) {
            $this->noter($sortie, 'SORTIE', $lit, "{$lit->code} à nettoyer : sortie du patient", 'INFIRMIER', null, $id);
        } else {
            $this->noterSejour($arrivee, 'ARRIVEE', $id, "Arrivée enregistrée, dossier $numero", 'ADMISSION');
            if ($tri) {
                $this->noterSejour($tri, 'TRI', $id, "Tri effectué, dossier $numero", 'INFIRMIER');
            }
            $this->noterSejour($decision, 'HOSPITALISATION', $id, "Hospitalisation décidée, dossier $numero", 'MEDECIN', $medecin);
            $this->suivi($id, $cas, $tri ?? $arrivee, $entree, $medecin);
        }

        return $id;
    }

    /** Constantes, traitements et notes d'un patient encore présent : son état s'améliore peu à peu. */
    private function suivi(int $sejour, array $cas, Carbon $debut, Carbon $entree, int $medecin): void
    {
        $fin = now()->subMinutes(mt_rand(20, 200));
        $reste = $cas['constantes'][4] < 92 ? mt_rand(35, 60) / 100 : mt_rand(0, 30) / 100;   // ce qu'il garde de son état d'arrivée
        $n = max(2, min(9, (int) ($debut->diffInHours($fin, true) / 8) + 2));
        $inquietant = $sejour % self::AGGRAVE === 0;
        for ($i = 0; $i < $n; $i++) {
            $quand = $debut->copy()->addMinutes((int) ($debut->diffInMinutes($fin, true) * $i / ($n - 1)));
            $this->constante($sejour, $cas['constantes'], $inquietant && $i === $n - 1 ? 1.25 : 1 - (1 - $reste) * min(1, 1.3 * $i / ($n - 1)), $quand);
        }

        foreach ($cas['prescriptions'] as $p) {
            [$type, $libelle, $detail] = $p;
            $id = count($this->lignes['prescriptions']) + 1;
            $quand = $entree->copy()->addMinutes(mt_rand(5, 60));
            $fait = $type === 'EXAMEN' && $quand->diffInHours(now()) > 6;
            $this->lignes['prescriptions'][] = ['id' => $id, 'sejour_id' => $sejour, 'utilisateur_id' => $medecin, 'type' => $type, 'libelle' => $libelle, 'detail' => $detail,
                'statut' => $fait ? 'TERMINEE' : 'EN_COURS', 'date' => $quand];
            if ($fait) {
                $this->lignes['soins'][] = ['prescription_id' => $id, 'utilisateur_id' => $this->au('INFIRMIER'), 'date' => $quand->copy()->addHours(5), 'resultat' => $p[3] ?? 'Réalisé.'];
            } elseif ($type === 'MEDICAMENT') {
                for ($t = $quand->copy()->addMinutes(20), $k = 0; $t->isPast() && $k < 6; $t = $t->copy()->addHours(12), $k++) {
                    $this->lignes['soins'][] = ['prescription_id' => $id, 'utilisateur_id' => $this->au('INFIRMIER'), 'date' => $t, 'resultat' => null];
                }
            }
        }
        $this->lignes['notes_suivi'][] = ['sejour_id' => $sejour, 'utilisateur_id' => $medecin, 'texte' => $cas['note'],
            'date' => $entree->copy()->addMinutes((int) ($entree->diffInMinutes(now(), true) * .8))];
    }

    /** @param array $c température, pouls, tension haute et basse, saturation, respiration, douleur, oxygène */
    private function constante(int $sejour, array $c, float $gravite, Carbon $quand): void
    {
        $sain = [36.8, 74, 122, 74, 98, 16, 0, 0];
        $v = array_map(fn ($malade, $normal) => $normal + ($malade - $normal) * $gravite, $c, $sain);
        $bruit = fn (int $n) => mt_rand(-$n, $n);
        $l = ['temperature' => round($v[0] + $bruit(2) / 10, 1), 'pouls' => (int) round($v[1]) + $bruit(4), 'tension_sys' => (int) round($v[2]) + $bruit(5),
            'tension_dia' => (int) round($v[3]) + $bruit(3), 'spo2' => min(100, max(84, (int) round($v[4]) + $bruit(1))), 'frequence_resp' => (int) round($v[5]) + $bruit(1),
            'oxygene' => $v[7] >= .5, 'conscience_alteree' => false, 'douleur' => max(0, min(10, (int) round($v[6])))];
        $this->lignes['constantes'][] = ['sejour_id' => $sejour, 'utilisateur_id' => $this->au('INFIRMIER'), 'date' => $quand, 'score' => Score::news2($l)] + $l;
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

    /** Un patient programmé, attendu dans un lit déjà réservé. */
    private function arriveeReservee(Lit $lit, Carbon $reservation): void
    {
        $sejour = ++$this->n;
        $quand = $reservation->copy()->subMinutes(12);
        $this->patient($sejour, null, [18, 88], true);
        $this->lignes['sejours'][] = $this->ligneSejour($sejour, $sejour, ['voie' => 'PROGRAMMEE', 'motif' => 'Arrivée programmée', 'etape' => 'LIT_DEMANDE',
            'date_arrivee' => $quand, 'date_decision' => $quand]);
        $demande = $this->demande($sejour, $lit->service_id, $lit->service->nom, 'HAUTE', $lit->isolement, $lit->moniteur, $quand, 'VALIDEE', 'Arrivée programmée');
        $medecin = $this->au('MEDECIN');
        $this->lignes['propositions'][] = ['id' => $demande, 'admission_id' => $demande, 'lit_id' => $lit->id, 'score' => 91, 'rang' => 1, 'criteres' => '[]', 'statut' => 'VALIDEE',
            'date_proposition' => $quand, 'valideur_id' => $medecin, 'date_decision' => $reservation];
        $this->noterSejour($quand, 'ARRIVEE', $sejour, 'Arrivée enregistrée, dossier '.$this->numero($sejour), 'ADMISSION');
        $this->noter($reservation, 'RESERVATION', $lit, "{$lit->code} réservé pour la demande n° $demande", 'MEDECIN', $medecin, $sejour);
    }

    /** Les patients aux urgences en ce moment : à trier, à voir par le médecin, ou en attente d'un lit. */
    private function urgencesDuJour(): void
    {
        $services = Service::pluck('id', 'nom');
        foreach ($this->cas['attente'] as $c) {
            $id = ++$this->n;
            $this->patient($id, $c['sexe'], isset($c['maternite']) ? [20, 40] : [18, 88], true);
            $arrivee = now()->subMinutes($c['minutes']);
            $tri = isset($c['tri']) ? $arrivee->copy()->addMinutes(5) : null;
            $decision = isset($c['demande']) ? now()->subMinutes($c['demande'][4]) : null;
            $medecin = isset($c['diagnostic']) ? $this->au('MEDECIN') : null;
            $this->lignes['sejours'][] = $this->ligneSejour($id, $id, ['voie' => $c['voie'] ?? 'URGENCES', 'arrivee_par' => $c['arrivee_par'], 'motif' => $c['motif'], 'etape' => $c['etape'],
                'tri_niveau' => $c['tri'] ?? null, 'diagnostic' => $c['diagnostic'] ?? null, 'medecin_id' => $medecin, 'date_arrivee' => $arrivee, 'date_tri' => $tri, 'date_decision' => $decision]);
            $numero = $this->numero($id);
            $this->noterSejour($arrivee, 'ARRIVEE', $id, "Arrivée enregistrée, dossier $numero", 'ADMISSION');
            if ($tri) {
                $this->constante($id, $c['constantes'], 1, $tri);
                $this->noterSejour($tri, 'TRI', $id, "Tri de niveau {$c['tri']}, dossier $numero", 'INFIRMIER');
            }
            if ($decision) {
                if ($medecin) {
                    $this->noterSejour($decision, 'HOSPITALISATION', $id, "Hospitalisation décidée, dossier $numero", 'MEDECIN', $medecin);
                }
                [$nom, $priorite, $isolement, $moniteur] = $c['demande'];
                $this->demande($id, $services[$nom], $nom, $priorite, $isolement, $moniteur, $decision, 'EN_ATTENTE', $c['motif']);
            }
        }
    }

    /** Trois sorties déjà décidées par le médecin, et quelques courses de brancardage. */
    private function sortiesEtCourses(): void
    {
        $lits = Lit::pluck('code', 'id');
        $presents = array_values(array_filter($this->lignes['occupations'], fn ($o) => $o['date_sortie'] === null && $o['admission_id'] % self::AGGRAVE !== 0 && ! str_starts_with($lits[$o['lit_id']], 'R')));
        usort($presents, fn ($a, $b) => $a['sortie_prevue'] <=> $b['sortie_prevue']);
        foreach (array_slice($presents, 0, 3) as $i => $o) {
            $s = &$this->lignes['sejours'][array_search($o['admission_id'], array_column($this->lignes['sejours'], 'id'))];
            $quand = now()->subMinutes(35 + 20 * $i);
            $s = ['etape' => 'SORTIE_DECIDEE', 'date_sortie_decidee' => $quand, 'sortie_mode' => 'DOMICILE',
                'sortie_compte_rendu' => "{$s['diagnostic']}. Traitement bien supporté, constantes stables depuis 24 heures. Retour à domicile autorisé.",
                'sortie_ordonnance' => "Paracétamol 1 g : un comprimé si douleur, trois fois par jour au plus, pendant 5 jours.",
                'sortie_consignes' => 'Repos une semaine. Revenir aux urgences en cas de fièvre, de douleur forte ou de gêne pour respirer.',
                'sortie_rendez_vous' => now()->addDays(10)->setTime(10, 0)] + $s;
            $this->noterSejour($quand, 'SORTIE_DECIDEE', $s['id'], "Sortie décidée, dossier {$s['numero']}", 'MEDECIN');
            unset($s);
        }
        $courses = [['Radiologie', 'FAUTEUIL', false, 'DEMANDE', 9], ['Bloc opératoire', 'LIT', true, 'DEMANDE', 4], ['Scanner', 'LIT', false, 'EN_COURS', 16],
            ['Radiologie', 'FAUTEUIL', false, 'TERMINE', 70], ['Échographie', 'FAUTEUIL', false, 'TERMINE', 130]];
        foreach ($courses as $i => [$destination, $moyen, $urgent, $statut, $minutes]) {
            $o = $presents[12 + 5 * $i];
            $quand = now()->subMinutes($minutes);
            $par = $this->au('INFIRMIER');
            $this->lignes['transports'][] = ['sejour_id' => $o['admission_id'], 'depart' => "Lit {$lits[$o['lit_id']]}", 'destination' => $destination, 'moyen' => $moyen, 'urgent' => $urgent,
                'statut' => $statut, 'demandeur_id' => $par, 'brancardier_id' => $statut === 'DEMANDE' ? null : $this->au('BRANCARDIER'), 'date_demande' => $quand,
                'date_debut' => $statut === 'DEMANDE' ? null : $quand->copy()->addMinutes(6), 'date_fin' => $statut === 'TERMINE' ? $quand->copy()->addMinutes(21) : null];
            $this->noterSejour($quand, 'TRANSPORT_DEMANDE', $o['admission_id'], "Transport demandé : Lit {$lits[$o['lit_id']]} vers $destination", 'INFIRMIER', $par);
        }
    }

    private function demande(int $sejour, int $service, string $nom, string $priorite, bool $isolement, bool $moniteur, Carbon $quand, string $statut, string $motif): int
    {
        $id = max(self::PREMIERE_DEMANDE_DU_JOUR - 1, ...array_column($this->lignes['admissions'], 'id')) + 1;
        $this->lignes['admissions'][] = ['id' => $id, 'sejour_id' => $sejour, 'type' => 'ENTREE', 'priorite' => $priorite, 'statut' => $statut, 'motif' => $motif,
            'besoin_isolement' => $isolement, 'besoin_moniteur' => $moniteur, 'date_demande' => $quand,
            'patient_id' => $sejour, 'service_id' => $service, 'utilisateur_id' => $par = $this->au('MEDECIN')];
        $this->journal[] = $this->evenement($quand, 'DEMANDE', 'Admission', $id, "Admission demandée n° $id, $nom", 'MEDECIN', $par, $sejour);

        return $id;
    }

    private function ligneSejour(int $id, int $patient, array $plus): array
    {
        return $plus + ['id' => $id, 'numero' => $this->numero($id), 'patient_id' => $patient, 'arrivee_par' => 'MOYENS_PERSONNELS', 'tri_niveau' => null, 'diagnostic' => null, 'medecin_id' => null,
            'date_tri' => null, 'date_decision' => null, 'date_installation' => null, 'date_sortie_decidee' => null, 'date_sortie' => null, 'sortie_mode' => null,
            'sortie_compte_rendu' => null, 'sortie_ordonnance' => null, 'sortie_consignes' => null, 'sortie_rendez_vous' => null];
    }

    private function numero(int $id): string
    {
        return now()->format('y').sprintf('%06d', $id);
    }

    /** Un patient inventé. */
    private function patient(int $id, ?string $sexe, array $ages, bool $complet): void
    {
        $sexe ??= $this->auHasard(['F', 'M']);
        $nom = $this->auHasard($this->cas['noms']);
        $this->lignes['patients'][] = ['id' => $id, 'ipp' => sprintf('%07d', $id), 'sexe' => $sexe, 'nom' => $nom, 'prenom' => $this->auHasard($this->cas['prenoms'][$sexe]),
            'date_naissance' => now()->subDays(mt_rand(...$ages) * 365 + mt_rand(0, 364))->toDateString(),
            'assurance' => $this->auHasard($this->cas['assurances']), 'allergies' => $complet ? $this->auHasard($this->cas['allergies']) : null,
            'contact_nom' => $complet ? $this->auHasard($this->cas['prenoms'][$this->auHasard(['F', 'M'])])." $nom" : null];
    }

    private function noterSejour(Carbon $quand, string $type, int $sejour, string $description, string $role, ?int $par = null): void
    {
        $this->journal[] = $this->evenement($quand, $type, 'Sejour', $sejour, $description, $role, $par, $sejour);
    }

    private function noter(Carbon $quand, string $type, Lit $lit, string $description, string $role, ?int $par = null, ?int $sejour = null): void
    {
        $this->journal[] = $this->evenement($quand, $type, 'Lit', $lit->id, $description, $role, $par, $sejour);
    }

    private function evenement(Carbon $quand, string $type, string $entite, int $cible, string $description, string $role, ?int $par, ?int $sejour): array
    {
        return ['horodatage' => $quand->format('Y-m-d H:i:s'), 'type_action' => $type, 'entite' => $entite, 'entite_id' => $cible, 'sejour_id' => $sejour,
            'description' => $description, 'utilisateur_id' => $par ?? $this->au($role), 'role' => $role];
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
