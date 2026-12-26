<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Lit;

/**
 * État des lits au format HL7 FHIR R4 (ressource Location), pour qu'un autre
 * logiciel de l'hôpital puisse le lire sans connaître notre base.
 */
class FhirController extends Controller
{
    public function index()
    {
        $lits = Lit::with('service')->whereRelation('service', 'ouvert', true)->orderBy('id')->get();

        return $this->fhir([
            'resourceType' => 'Bundle', 'type' => 'searchset', 'total' => $lits->count(),
            'entry' => $lits->map(fn ($l) => ['fullUrl' => route('fhir.lit', $l), 'resource' => $this->ressource($l),
                'search' => ['mode' => 'match']])->all(),
        ]);
    }

    public function show(Lit $lit)
    {
        return $this->fhir($this->ressource($lit->load('service')));
    }

    private function ressource(Lit $l): array
    {
        $hl7 = 'http://terminology.hl7.org/CodeSystem/';
        $libelles = ['U' => 'Unoccupied', 'O' => 'Occupied', 'K' => 'Contaminated', 'H' => 'Housekeeping', 'C' => 'Closed'];
        $code = $l->etat->codeHl7();

        return [
            'resourceType' => 'Location',
            'id' => (string) $l->id,
            'meta' => ['lastUpdated' => $l->derniere_maj->toIso8601String()],
            'identifier' => [['system' => 'urn:litgds:lit', 'value' => $l->code]],
            'status' => 'active',
            'operationalStatus' => ['system' => $hl7.'v2-0116', 'code' => $code, 'display' => $libelles[$code]],
            'name' => "Lit {$l->code}",
            'description' => "{$l->service->nom}, chambre {$l->chambre}",
            'mode' => 'instance',
            'physicalType' => ['coding' => [['system' => $hl7.'location-physical-type', 'code' => 'bd', 'display' => 'Bed']]],
        ];
    }

    private function fhir(array $corps)
    {
        return response()->json($corps, 200, ['Content-Type' => 'application/fhir+json'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
