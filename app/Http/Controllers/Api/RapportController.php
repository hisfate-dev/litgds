<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Lit;
use App\Models\Occupation;
use App\Models\Proposition;
use App\Models\Sejour;
use App\Models\Service;
use App\Services\AgentVeille;

/** Indicateurs calculés à partir des séjours et des tâches enregistrés, jamais saisis à la main. */
class RapportController extends Controller
{
    public function __invoke(AgentVeille $veille)
    {
        $ouverts = Service::where('ouvert', true)->pluck('id');
        $total = max(1, Lit::whereIn('service_id', $ouverts)->count());

        $jours = collect(range(6, 0))->map(function (int $j) use ($total) {
            $t = $j === 0 ? now() : now()->subDays($j)->setTime(12, 0);
            $n = Occupation::where('date_entree', '<=', $t)
                ->where(fn ($q) => $q->whereNull('date_sortie')->orWhere('date_sortie', '>', $t))->count();

            return ['date' => $t->toIso8601String(), 'taux' => (int) round(100 * $n / $total), 'occupes' => $n];
        });

        $attribution = Proposition::where('propositions.statut', 'VALIDEE')->where('date_decision', '>=', now()->subDays(7))
            ->join('admissions', 'admissions.id', '=', 'propositions.admission_id')
            ->selectRaw('AVG(TIMESTAMPDIFF(MINUTE, date_demande, date_decision)) AS m')->value('m');

        $sejour = Occupation::whereNotNull('date_sortie')->where('date_sortie', '>=', now()->subDays(7))
            ->selectRaw('AVG(TIMESTAMPDIFF(MINUTE, date_entree, date_sortie)) AS m')->value('m');

        $attente = fn (string $de, string $a) => (int) round(Sejour::where('voie', 'URGENCES')->whereNotNull($a)->where($a, '>=', now()->subDays(7))
            ->selectRaw("AVG(TIMESTAMPDIFF(MINUTE, $de, $a)) AS m")->value('m') ?? 0);

        return [
            'tri_min' => $attente('date_arrivee', 'date_tri'),
            'urgences_min' => $attente('date_arrivee', 'date_installation'),
            'jours' => $jours,
            'attribution_min' => (int) round($attribution ?? 0),
            'nettoyage_min' => $veille->dureeNettoyage(),
            'sejour_h' => round(($sejour ?? 0) / 60, 1),
            'sorties_7j' => Occupation::where('date_sortie', '>=', now()->subDays(7))->count(),
            'premier_choix' => (int) round(100 * Proposition::where('statut', 'VALIDEE')->where('rang', 1)->count()
                / max(1, Proposition::where('statut', 'VALIDEE')->count())),
            'services' => Service::withCount(['lits', 'lits as occupes_count' => fn ($q) => $q->where('etat', 'OCCUPE')])
                ->where('ouvert', true)->orderBy('id')->get()->map(fn ($s) => ['nom' => $s->nom, 'lits' => $s->lits_count, 'occupes' => $s->occupes_count,
                    'taux' => (int) round(100 * $s->occupes_count / max(1, $s->lits_count))]),
        ];
    }
}
