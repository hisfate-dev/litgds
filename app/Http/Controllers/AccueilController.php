<?php

namespace App\Http\Controllers;

use App\Models\Lit;
use App\Models\Service;

class AccueilController extends Controller
{
    public function __invoke()
    {
        return view('accueil', [
            'comptes' => Lit::whereRelation('service', 'ouvert', true)->selectRaw('etat, COUNT(*) AS n')->toBase()->groupBy('etat')->pluck('n', 'etat'),
            'total' => Lit::whereRelation('service', 'ouvert', true)->count(),
            'services' => Service::where('ouvert', true)->count(),
        ]);
    }
}
