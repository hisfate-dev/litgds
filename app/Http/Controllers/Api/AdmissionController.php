<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Admission;
use App\Models\Patient;
use App\Models\Proposition;
use App\Services\AgentVeille;
use App\Services\CycleDuLit;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class AdmissionController extends Controller
{
    public const REGLES = [
        'service_id' => 'required|exists:services,id',
        'priorite' => 'required|in:URGENTE,HAUTE,NORMALE',
        'besoin_isolement' => 'boolean',
        'besoin_moniteur' => 'boolean',
        'motif' => 'nullable|string|max:160',
    ];

    public function __construct(private CycleDuLit $cycle) {}

    public function index(AgentVeille $veille)
    {
        return $veille->admissionsOuvertes()->map(fn ($a) => EtatController::admission($a));
    }

    public function store(Request $request)
    {
        $d = $request->validate(self::REGLES + [
            'nom' => 'required|string|max:80',
            'sexe' => 'required|in:F,M',
            'date_naissance' => 'required|date|before_or_equal:today|after:1900-01-01',
        ]);

        $admission = DB::transaction(function () use ($d, $request) {
            $patient = Patient::create(Arr::only($d, ['nom', 'sexe', 'date_naissance']) + ['identifiant_fictif' => 'T'.substr(uniqid(), -11)]);
            $patient->update(['identifiant_fictif' => 'PF-'.str_pad((string) $patient->id, 5, '0', STR_PAD_LEFT)]);

            return $this->cycle->demander(
                Arr::except($d, ['nom', 'sexe', 'date_naissance']) + ['type' => 'ENTREE', 'patient_id' => $patient->id],
                $request->user(),
            );
        });

        return response()->json($this->detail($admission), 201);
    }

    public function recalculer(Request $request, Admission $admission)
    {
        $this->cycle->recalculer($admission, $request->user());

        return $this->detail($admission);
    }

    public function annuler(Request $request, Admission $admission)
    {
        $this->cycle->annuler($admission, $request->user());

        return $this->detail($admission);
    }

    public function valider(Request $request, Proposition $proposition)
    {
        $this->cycle->valider($proposition, $request->user());

        return $this->detail($proposition->admission);
    }

    public function refuser(Request $request, Proposition $proposition)
    {
        $this->cycle->refuser($proposition, $request->user());

        return $this->detail($proposition->admission);
    }

    private function detail(Admission $admission): array
    {
        return EtatController::admission($admission->fresh(['patient', 'service', 'auteur',
            'propositions' => fn ($q) => $q->whereIn('statut', ['PROPOSEE', 'VALIDEE'])->orderBy('rang')->with('lit.service')]));
    }
}
