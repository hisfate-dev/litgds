<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ActionRefusee;
use App\Http\Controllers\Controller;
use App\Models\JournalEvenement;
use App\Models\Role;
use App\Models\Utilisateur;
use Illuminate\Http\Request;

class EquipeController extends Controller
{
    public function index()
    {
        return Utilisateur::with('service')->orderBy('role_id')->orderBy('nom')->get()->map(fn ($u) => self::ligne($u));
    }

    public function store(Request $request)
    {
        $d = $request->validate([
            'prenom' => 'required|string|max:60', 'nom' => 'required|string|max:60',
            'email' => 'required|email|max:120|unique:utilisateurs,email',
            'mot_de_passe' => 'required|string|min:8|max:72',
            'role' => 'required|exists:roles,code', 'service_id' => 'nullable|exists:services,id',
        ]);
        $d['role_id'] = Role::where('code', $d['role'])->value('id');
        unset($d['role']);
        $u = Utilisateur::create($d)->fresh();
        JournalEvenement::noter('COMPTE_CREE', $u, "Compte créé : {$u->nomComplet()}", $request->user());

        return response()->json(self::ligne($u), 201);
    }

    public function basculer(Request $request, Utilisateur $utilisateur)
    {
        if ($utilisateur->is($request->user())) {
            throw new ActionRefusee('Vous ne pouvez pas désactiver votre propre compte.');
        }
        $utilisateur->update(['actif' => ! $utilisateur->actif]);
        $quoi = $utilisateur->actif ? 'réactivé' : 'désactivé';
        JournalEvenement::noter('COMPTE_MODIFIE', $utilisateur, "Compte $quoi : {$utilisateur->nomComplet()}", $request->user());

        return self::ligne($utilisateur);
    }

    private static function ligne(Utilisateur $u): array
    {
        return ['id' => $u->id, 'nom' => $u->nomComplet(), 'email' => $u->email, 'role' => $u->role->libelle,
            'service' => $u->service?->nom, 'actif' => $u->actif];
    }
}
