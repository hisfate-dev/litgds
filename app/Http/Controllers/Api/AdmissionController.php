<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Admission;
use App\Models\Proposition;
use App\Services\AgentVeille;
use App\Services\CycleDuLit;
use Illuminate\Http\Request;

class AdmissionController extends Controller
{
    public const REGLES = [
        'service_id' => 'required|exists:services,id',
        'priorite' => 'required|in:URGENTE,HAUTE,NORMALE',
        'besoin_isolement' => 'boolean',
        'besoin_moniteur' => 'boolean',
    ];

    /** Ce qu'il faut charger pour afficher une demande. */
    public const AVEC = ['patient', 'service', 'auteur', 'propositionsUtiles.lit.service'];

    public function __construct(private CycleDuLit $cycle) {}

    public function index(AgentVeille $veille)
    {
        return $veille->admissionsOuvertes()->map(fn ($a) => EtatController::admission($a));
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
        return EtatController::admission($admission->fresh(self::AVEC));
    }
}
