<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\JournalEvenement;
use Illuminate\Http\Request;

class JournalController extends Controller
{
    public function __invoke(Request $request)
    {
        $d = $request->validate(['q' => 'nullable|string|max:60', 'avant' => 'nullable|integer']);
        $q = addcslashes($d['q'] ?? '', '%_\\');

        return JournalEvenement::with('utilisateur')
            ->when($q !== '', fn ($r) => $r->where(fn ($w) => $w->where('description', 'like', "%$q%")
                ->orWhereHas('utilisateur', fn ($u) => $u->where('nom', 'like', "%$q%")->orWhere('prenom', 'like', "%$q%"))))
            ->when($d['avant'] ?? null, fn ($r, $id) => $r->where('id', '<', $id))
            ->latest('id')->limit(50)->get()->map(fn ($e) => self::ligne($e));
    }

    public static function ligne(JournalEvenement $e): array
    {
        return [
            'id' => $e->id, 'horodatage' => $e->horodatage->toIso8601String(), 'type' => $e->type_action,
            'entite' => $e->entite, 'entite_id' => $e->entite_id, 'sejour_id' => $e->sejour_id, 'description' => $e->description,
            'par' => $e->utilisateur?->nomComplet(), 'role' => config('litgds.roles')[$e->role] ?? null,
        ];
    }
}
