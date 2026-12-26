<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ActionRefusee;
use App\Http\Controllers\Controller;
use App\Models\JournalEvenement;
use App\Models\Lit;
use App\Models\Service;
use App\Services\CycleDuLit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Plan d'afflux massif : ouvre une zone de lits supplémentaires, puis la referme quand elle est vide. */
class AffluxController extends Controller
{
    public const ZONE = 'X';

    public function __construct(private CycleDuLit $cycle) {}

    public function ouvrir(Request $request)
    {
        $motif = $request->validate(['motif' => 'required|string|max:160'])['motif'];
        DB::transaction(function () use ($motif, $request) {
            $zone = $this->zone(false);
            $zone->update(['ouvert' => true, 'ouvert_depuis' => now(), 'ouvert_motif' => $motif]);
            $zone->lits()->where('etat', 'DISPONIBLE')->update(['derniere_maj' => now()]);
            JournalEvenement::noter('AFFLUX_OUVERT', $zone, "Plan d'afflux déclenché : $motif. {$zone->capacite} lits de plus", $request->user());
        });

        $this->cycle->relancerTout();

        return ['ouvert' => true];
    }

    public function fermer(Request $request)
    {
        DB::transaction(function () use ($request) {
            $zone = $this->zone(true);
            if (Lit::where('service_id', $zone->id)->lockForUpdate()->get()->contains(fn ($l) => $l->etat->value !== 'DISPONIBLE')) {
                throw new ActionRefusee("La zone d'afflux n'est pas vide. Transférez ses patients et nettoyez ses lits d'abord.");
            }
            $zone->update(['ouvert' => false, 'ouvert_depuis' => null, 'ouvert_motif' => null]);
            JournalEvenement::noter('AFFLUX_FERME', $zone, "Fin du plan d'afflux", $request->user());
        });

        $this->cycle->relancerTout();

        return ['ouvert' => false];
    }

    private function zone(bool $ouverte): Service
    {
        $zone = Service::where('lettre', self::ZONE)->lockForUpdate()->firstOrFail();
        if ($zone->ouvert !== $ouverte) {
            throw new ActionRefusee($ouverte ? "Le plan d'afflux n'est pas déclenché." : "Le plan d'afflux est déjà déclenché.");
        }

        return $zone;
    }
}
