<?php

namespace App\Http\Controllers\Api;

use App\Enums\EtatLit;
use App\Http\Controllers\Controller;
use App\Models\Admission;
use App\Models\JournalEvenement;
use App\Models\Lit;
use App\Models\Service;
use App\Services\AgentVeille;
use Illuminate\Http\Request;

/** Photographie complète de l'hôpital, relue par l'interface toutes les quatre secondes. */
class EtatController extends Controller
{
    public function __invoke(Request $request, AgentVeille $veille)
    {
        $version = (int) JournalEvenement::max('id');
        if ($request->integer('depuis') === $version && $version > 0) {
            return response()->noContent();           // rien n'a changé
        }

        $lits = Lit::with(['service', 'occupationEnCours.admission.patient', 'reservation.admission.patient', 'tacheEnCours.agent'])
            ->orderBy('service_id')->orderBy('cote')->orderBy('rang')->get();
        $admissions = $veille->admissionsOuvertes();
        $compte = fn ($groupe) => collect(EtatLit::cases())
            ->mapWithKeys(fn ($e) => [$e->value => $groupe->where('etat', $e)->count()]);

        return [
            'version' => $version,
            'heure' => now()->toIso8601String(),
            'comptes' => $compte($lits),
            'services' => Service::orderBy('id')->get()->map(function ($s) use ($lits, $compte, $veille) {
                $groupe = $lits->where('service_id', $s->id);

                return $s->toArray() + ['comptes' => $compte($groupe), 'prevision' => $veille->prevision($groupe)];
            }),
            'lits' => $lits->map(fn (Lit $l) => self::lit($l))->values(),
            'admissions' => $admissions->map(fn (Admission $a) => self::admission($a)),
            'alertes' => $veille->alertes($lits, $admissions),
            'activite' => JournalEvenement::with('utilisateur')->latest('id')->limit(12)->get()
                ->map(fn ($e) => JournalController::ligne($e)),
        ];
    }

    public static function lit(Lit $l): array
    {
        $patient = $l->occupationEnCours?->admission->patient ?? $l->reservation?->admission->patient;

        return [
            'id' => $l->id, 'code' => $l->code, 'service_id' => $l->service_id, 'chambre' => $l->chambre,
            'cote' => $l->cote, 'rang' => $l->rang, 'isolement' => $l->isolement, 'moniteur' => $l->moniteur,
            'etat' => $l->etat->value, 'depuis' => $l->derniere_maj->toIso8601String(),
            'patient' => $patient?->nom,
            'sortie_prevue' => $l->occupationEnCours?->sortie_prevue?->toIso8601String(),
            'agent' => $l->tacheEnCours?->agent?->nomComplet(),
        ];
    }

    public static function admission(Admission $a): array
    {
        return [
            'id' => $a->id, 'type' => $a->type, 'priorite' => $a->priorite, 'statut' => $a->statut, 'motif' => $a->motif,
            'service_id' => $a->service_id, 'service' => $a->service->nom,
            'besoin_isolement' => $a->besoin_isolement, 'besoin_moniteur' => $a->besoin_moniteur,
            'date_demande' => $a->date_demande->toIso8601String(), 'auteur' => $a->auteur->nomComplet(),
            'patient' => ['nom' => $a->patient->nom, 'sexe' => $a->patient->sexe, 'age' => $a->patient->date_naissance->age,
                'identifiant' => $a->patient->identifiant_fictif],
            'propositions' => $a->propositions->map(fn ($p) => [
                'id' => $p->id, 'rang' => $p->rang, 'score' => $p->score, 'statut' => $p->statut, 'criteres' => $p->criteres,
                'lit_id' => $p->lit_id, 'lit' => $p->lit->code, 'service' => $p->lit->service->nom,
            ])->values(),
        ];
    }
}
