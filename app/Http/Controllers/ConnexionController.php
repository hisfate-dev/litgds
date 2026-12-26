<?php

namespace App\Http\Controllers;

use App\Models\Utilisateur;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class ConnexionController extends Controller
{
    public function formulaire()
    {
        // Les comptes de présentation ne sont affichés que sur une installation locale.
        $comptes = app()->isLocal()
            ? Utilisateur::where('email', 'like', '%@litgds.local')->where('actif', true)->orderBy('id')->get()->unique('role_id')->sortBy('role_id')
            : collect();

        return view('connexion', compact('comptes'));
    }

    public function connecter(Request $request)
    {
        $saisie = $request->validate(['email' => 'required|email', 'mot_de_passe' => 'required|string']);

        if (! Auth::attempt(['email' => $saisie['email'], 'password' => $saisie['mot_de_passe'], 'actif' => true])) {
            throw ValidationException::withMessages(['email' => 'Adresse ou mot de passe incorrect.']);
        }
        $request->session()->regenerate();

        return redirect()->intended(route('application'));
    }

    public function deconnecter(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('accueil');
    }
}
