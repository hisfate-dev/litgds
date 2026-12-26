<?php

namespace App\Http\Controllers;

use App\Models\Sejour;
use Illuminate\Http\Request;

/** Espace famille : où est mon proche et quand le voir. Aucune information médicale. */
class FamilleController extends Controller
{
    public function infos(Request $request)
    {
        $code = strtoupper(preg_replace('/[\s-]/', '', (string) $request->query('code')));
        $s = strlen($code) === 8 ? Sejour::with('patient', 'occupationEnCours.lit.service')->where('code_famille', $code)->first() : null;
        if (! $s) {
            return response()->json(['message' => "Ce code n'est pas valable, ou le séjour est terminé."], 404);
        }
        $lit = $s->occupationEnCours?->lit;
        $visites = config('litgds.visites');

        return [
            'prenom' => $s->patient->prenom,
            'situation' => match (true) {
                $s->sortie_mode === 'DECES' => "Merci de vous adresser à l'accueil du service.",
                $s->etape === 'SORTIE_DECIDEE' => 'Sa sortie est en préparation.',
                $lit !== null => 'Votre proche est installé dans son service.',
                default => 'Votre proche est pris en charge.',
            },
            'service' => $lit?->service->nom ?? 'Urgences',
            'etage' => $lit?->service->etage ?? 0,
            'chambre' => $lit?->chambre,
            'visites' => $lit ? ($visites[$lit->service->nom] ?? $visites['defaut']) : "à voir avec l'accueil des urgences",
        ];
    }
}
