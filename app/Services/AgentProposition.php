<?php

namespace App\Services;

use App\Enums\EtatLit;
use App\Models\Admission;
use App\Models\Lit;
use Illuminate\Support\Collection;

/**
 * Agent orienté but (goal-based).
 *
 * But : trouver le lit prêt qui convient le mieux à une demande.
 * 1. Il écarte les lits qui ne respectent pas une contrainte obligatoire.
 * 2. Il note les autres sur 100, avec quatre critères lisibles.
 * 3. Il propose les trois meilleurs. Un utilisateur autorisé décide.
 */
class AgentProposition
{
    public const NOMBRE = 3;

    /** Calcule et enregistre les propositions d'une demande en attente. */
    public function proposer(Admission $admission): Collection
    {
        $admission->propositions()->where('statut', 'PROPOSEE')->update(['statut' => 'EXPIREE']);
        $refuses = $admission->propositions()->where('statut', 'REFUSEE')->pluck('lit_id');

        return $this->classer($admission)
            ->reject(fn ($c) => $refuses->contains($c['lit']->id))
            ->take(self::NOMBRE)
            ->values()
            ->map(fn ($c, $i) => $admission->propositions()->create([
                'lit_id' => $c['lit']->id,
                'score' => $c['score'],
                'rang' => $i + 1,
                'criteres' => $c['criteres'],
                'statut' => 'PROPOSEE',
                'date_proposition' => now(),
            ]));
    }

    /** @return Collection<int, array{lit: Lit, score: int, criteres: array}> */
    public function classer(Admission $admission): Collection
    {
        $lits = Lit::with('service')->whereRelation('service', 'ouvert', true)->get();
        $marges = $lits->groupBy('service_id')->map(
            fn ($g) => $g->where('etat', EtatLit::Disponible)->count() / max(1, $g->count())
        );

        return $lits
            ->filter(fn (Lit $lit) => $this->convient($lit, $admission))
            ->map(fn (Lit $lit) => $this->noter($lit, $admission, $marges[$lit->service_id]))
            ->sortBy([['score', 'desc'], ['code', 'asc']])
            ->values();
    }

    /** Contraintes obligatoires : une seule non respectée, et le lit est écarté. */
    private function convient(Lit $lit, Admission $a): bool
    {
        if ($lit->etat !== EtatLit::Disponible) {
            return false;
        }
        if ($a->besoin_isolement && ! $lit->isolement) {
            return false;
        }
        if ($a->besoin_moniteur && ! $lit->moniteur) {
            return false;
        }
        // Un lit de réanimation ou de maternité ne sert qu'aux demandes de ce service, et inversement.
        foreach (['Réanimation', 'Maternité'] as $reserve) {
            if (($lit->service->nom === $reserve) !== ($a->service->nom === $reserve)) {
                return false;
            }
        }

        return true;
    }

    private function noter(Lit $lit, Admission $a, float $marge): array
    {
        $poids = config('litgds.poids');

        $proximite = match (true) {
            $lit->service_id === $a->service_id => 1.0,
            $lit->service->etage === $a->service->etage => 0.5,
            default => 0.2,
        };
        // Garder les chambres d'isolement et les moniteurs pour ceux qui en ont besoin.
        $inutiles = (int) ($lit->isolement && ! $a->besoin_isolement) + (int) ($lit->moniteur && ! $a->besoin_moniteur);
        $attente = min(1, $lit->derniere_maj->diffInMinutes(now(), true) / (12 * 60));

        $criteres = [
            ['nom' => 'Service', 'points' => (int) round($poids['service'] * $proximite), 'max' => $poids['service'],
                'raison' => match ($proximite) {
                    1.0 => 'service demandé', 0.5 => 'autre service, même étage', default => 'autre étage',
                }],
            ['nom' => 'Équipement', 'points' => (int) round($poids['equipement'] * (1 - $inutiles / 2)), 'max' => $poids['equipement'],
                'raison' => $inutiles === 0 ? 'exactement ce qu\'il faut' : 'équipement non nécessaire ici'],
            ['nom' => 'Équilibre', 'points' => (int) round($poids['equilibre'] * min(1, $marge / 0.4)), 'max' => $poids['equilibre'],
                'raison' => 'service libre à '.round($marge * 100).' %'],
            ['nom' => 'Rotation', 'points' => (int) round($poids['rotation'] * $attente), 'max' => $poids['rotation'],
                'raison' => 'prêt depuis '.Duree::texte($lit->derniere_maj)],
        ];

        return ['lit' => $lit, 'code' => $lit->code, 'score' => array_sum(array_column($criteres, 'points')), 'criteres' => $criteres];
    }
}
