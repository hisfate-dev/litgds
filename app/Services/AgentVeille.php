<?php

namespace App\Services;

use App\Enums\EtatLit;
use App\Models\Admission;
use App\Models\Lit;
use App\Models\Sejour;
use App\Models\TacheNettoyage;
use Illuminate\Support\Collection;

/**
 * Agent fondé sur un modèle (model-based).
 *
 * Il tient à jour une image de l'hôpital (état des lits, temps passé dans chaque état,
 * sorties prévues), la compare à des seuils et en déduit des alertes et une prévision.
 * Il n'agit jamais sur les lits.
 */
class AgentVeille
{
    /**
     * @param  Collection<int, Lit>  $lits  lits avec service, occupation, tâche et réservation
     * @param  Collection<int, Sejour>  $sejours  séjours en cours, avec leur dernier relevé de constantes
     */
    public function alertes(Collection $lits, Collection $admissions, Collection $sejours): array
    {
        $s = config('litgds.seuils');
        $alertes = [];
        $ajouter = function (string $genre, int $gravite, string $titre, string $detail, array $cible) use (&$alertes) {
            $alertes[] = compact('genre', 'gravite', 'titre', 'detail') + $cible;
        };

        foreach ($admissions->where('statut', 'EN_ATTENTE') as $a) {
            $min = (int) $a->date_demande->diffInMinutes(now(), true);
            if ($min >= $s['admission'][$a->priorite]) {
                $ajouter('admission', $a->priorite === 'URGENTE' ? 3 : 2, "Demande n° {$a->id} sans lit",
                    "{$a->service->nom}, attend depuis ".Duree::texte($a->date_demande), ['admission_id' => $a->id]);
            }
        }

        foreach ($sejours as $sejour) {
            $min = (int) $sejour->depuis()->diffInMinutes(now(), true);
            $nom = $sejour->patient->nomComplet();
            if ($sejour->etape === 'ARRIVE' && $min >= $s['arrivee']) {
                $ajouter('tri', 3, "$nom attend le tri", 'Depuis '.Duree::texte($sejour->date_arrivee), ['sejour_id' => $sejour->id]);
            } elseif ($sejour->etape === 'TRIE' && $sejour->tri_niveau && $min > $s['tri'][$sejour->tri_niveau]) {
                $ajouter('medecin', $sejour->tri_niveau <= 2 ? 3 : 2, "$nom attend le médecin",
                    "Tri {$sejour->tri_niveau}, depuis ".Duree::texte($sejour->date_tri), ['sejour_id' => $sejour->id]);
            }
            if (($sejour->derniereConstante?->score ?? 0) >= $s['score']) {
                $ajouter('score', 3, "$nom : score {$sejour->derniereConstante->score}",
                    'Relevé il y a '.Duree::texte($sejour->derniereConstante->date), ['sejour_id' => $sejour->id]);
            }
        }

        foreach ($lits as $lit) {
            $min = (int) $lit->derniere_maj->diffInMinutes(now(), true);
            $duree = Duree::texte($lit->derniere_maj);
            if ($lit->etat === EtatLit::ANettoyer && $min >= $s['nettoyage_attente']) {
                $ajouter('nettoyage', 2, "{$lit->code} attend le nettoyage", "Depuis $duree", ['lit_id' => $lit->id]);
            } elseif ($lit->etat === EtatLit::EnNettoyage && $min >= $s['nettoyage_duree']) {
                $ajouter('nettoyage', 1, "Nettoyage long sur {$lit->code}", "Commencé il y a $duree", ['lit_id' => $lit->id]);
            } elseif ($lit->etat === EtatLit::Reserve && $min >= $s['reservation']) {
                $ajouter('reservation', 2, "{$lit->code} réservé, patient non installé", "Depuis $duree", ['lit_id' => $lit->id]);
            } elseif ($lit->etat === EtatLit::Occupe && $lit->occupationEnCours?->sortie_prevue?->isPast()) {
                $ajouter('sortie', 1, "Sortie à confirmer sur {$lit->code}",
                    'Prévue il y a '.Duree::texte($lit->occupationEnCours->sortie_prevue), ['lit_id' => $lit->id]);
            }
        }

        foreach ($lits->groupBy('service_id') as $groupe) {
            $taux = (int) round(100 * $groupe->where('etat', EtatLit::Occupe)->count() / $groupe->count());
            if ($taux >= $s['tension']) {
                $ajouter('tension', 2, "{$groupe->first()->service->nom} sous tension", "$taux % des lits occupés",
                    ['service_id' => $groupe->first()->service_id]);
            }
        }

        usort($alertes, fn ($a, $b) => $b['gravite'] <=> $a['gravite']);

        return $alertes;
    }

    /** Lits qui devraient se libérer dans un service avant la fin de l'horizon, nettoyage compris. */
    public function prevision(Collection $litsDuService): int
    {
        $limite = now()->addHours(config('litgds.seuils.horizon_prevision'))->subMinutes($this->dureeNettoyage());

        return $litsDuService->filter(fn (Lit $l) => match ($l->etat) {
            EtatLit::ANettoyer, EtatLit::EnNettoyage => true,
            EtatLit::Occupe => $l->occupationEnCours?->sortie_prevue?->lte($limite) ?? false,
            default => false,
        })->count();
    }

    private ?int $duree = null;

    /** Temps moyen observé entre la sortie du patient et le lit prêt, en minutes. */
    public function dureeNettoyage(): int
    {
        return $this->duree ??= (int) round(TacheNettoyage::where('statut', 'TERMINEE')
            ->where('date_fin', '>=', now()->subDays(7))
            ->selectRaw('AVG(TIMESTAMPDIFF(MINUTE, date_creation, date_fin)) AS m')->value('m') ?? 45);
    }

    public function admissionsOuvertes(): Collection
    {
        return Admission::with(['patient', 'service', 'auteur', 'propositionsUtiles.lit.service'])
            ->whereIn('statut', ['EN_ATTENTE', 'VALIDEE'])
            ->orderByRaw("FIELD(statut, 'EN_ATTENTE', 'VALIDEE'), FIELD(priorite, 'URGENTE', 'HAUTE', 'NORMALE'), date_demande")
            ->get();
    }
}
