<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Sejour;
use App\Models\Transport;
use App\Services\ParcoursPatient;
use Illuminate\Http\Request;

class TransportController extends Controller
{
    public function __construct(private ParcoursPatient $parcours) {}

    public function store(Request $request, Sejour $sejour)
    {
        $this->parcours->demanderTransport($sejour, $request->validate([
            'destination' => 'required|string|max:80', 'moyen' => 'required|in:FAUTEUIL,LIT,A_PIED', 'urgent' => 'boolean',
        ]), $request->user());

        return response()->json(self::ligne($sejour->transports()->with('brancardier')->first()), 201);
    }

    public function prendre(Request $request, Transport $transport)
    {
        return $this->avancer($request, $transport, 'EN_COURS');
    }

    public function terminer(Request $request, Transport $transport)
    {
        return $this->avancer($request, $transport, 'TERMINE');
    }

    public function annuler(Request $request, Transport $transport)
    {
        return $this->avancer($request, $transport, 'ANNULE');
    }

    private function avancer(Request $request, Transport $transport, string $cible): array
    {
        $this->parcours->avancerTransport($transport, $cible, $request->user());

        return self::ligne($transport->refresh());
    }

    public static function ligne(Transport $t): array
    {
        return ['id' => $t->id, 'sejour_id' => $t->sejour_id, 'patient' => $t->sejour->patient->nomComplet(), 'depart' => $t->depart,
            'destination' => $t->destination, 'moyen' => $t->moyen, 'urgent' => $t->urgent, 'statut' => $t->statut,
            'date_demande' => $t->date_demande->toIso8601String(), 'date_debut' => $t->date_debut?->toIso8601String(),
            'date_fin' => $t->date_fin?->toIso8601String(), 'brancardier' => $t->brancardier?->nomComplet()];
    }
}
