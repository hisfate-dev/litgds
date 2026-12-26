<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\JournalEvenement;
use App\Models\Lit;
use App\Services\CycleDuLit;
use Illuminate\Http\Request;

class LitController extends Controller
{
    public function __construct(private CycleDuLit $cycle) {}

    public function show(Lit $lit)
    {
        $lit->load(['panneEnCours', 'service', 'occupationEnCours.admission.patient', 'reservation.admission.patient', 'tacheEnCours.agent']);

        return EtatController::lit($lit, request()->user()->peut('dossier.lire')) + [
            'panne' => $lit->panneEnCours?->motif,
            'historique' => JournalEvenement::with('utilisateur')->where('entite', 'Lit')->where('entite_id', $lit->id)
                ->latest('id')->limit(12)->get()->map(fn ($e) => JournalController::ligne($e)),
        ];
    }

    public function installer(Request $request, Lit $lit)
    {
        $d = $request->validate(['sortie_prevue' => 'nullable|date|after:now']);
        $this->cycle->installer($lit, $d['sortie_prevue'] ?? null, $request->user());

        return $this->show($lit->refresh());
    }

    public function liberer(Request $request, Lit $lit)
    {
        $this->cycle->annulerReservation($lit, $request->user());

        return $this->show($lit->refresh());
    }

    public function transfert(Request $request, Lit $lit)
    {
        $d = $request->validate(AdmissionController::REGLES + ['motif' => 'nullable|string|max:160']);
        $admission = $this->cycle->transferer($lit, $d, $request->user());

        return response()->json(['admission_id' => $admission->id], 201);
    }

    public function commencerNettoyage(Request $request, Lit $lit)
    {
        $this->cycle->commencerNettoyage($lit, $request->user());

        return $this->show($lit->refresh());
    }

    public function terminerNettoyage(Request $request, Lit $lit)
    {
        $this->cycle->terminerNettoyage($lit, $request->user());

        return $this->show($lit->refresh());
    }

    public function declarerPanne(Request $request, Lit $lit)
    {
        $this->cycle->declarerPanne($lit, $request->validate(['motif' => 'required|string|max:160'])['motif'], $request->user());

        return $this->show($lit->refresh());
    }

    public function terminerPanne(Request $request, Lit $lit)
    {
        $this->cycle->terminerPanne($lit, $request->user());

        return $this->show($lit->refresh());
    }
}
