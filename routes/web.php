<?php

use App\Http\Controllers\AccueilController;
use App\Http\Controllers\Api\AdmissionController;
use App\Http\Controllers\Api\EquipeController;
use App\Http\Controllers\Api\EtatController;
use App\Http\Controllers\Api\FhirController;
use App\Http\Controllers\Api\JournalController;
use App\Http\Controllers\Api\LitController;
use App\Http\Controllers\Api\RapportController;
use App\Http\Controllers\ConnexionController;
use Illuminate\Support\Facades\Route;

/* Pages */
Route::get('/', AccueilController::class)->name('accueil');
Route::middleware('guest')->group(function () {
    Route::get('/connexion', [ConnexionController::class, 'formulaire'])->name('connexion');
    // Par le site public, toute la classe arrive avec la même adresse : la limite est donc large.
    Route::post('/connexion', [ConnexionController::class, 'connecter'])->middleware('throttle:60,1');
});
Route::middleware('auth')->group(function () {
    Route::view('/application', 'application')->name('application');
    Route::post('/deconnexion', [ConnexionController::class, 'deconnecter'])->name('deconnexion');
});

/* API JSON : même session que les pages, protégée contre les requêtes forgées (CSRF) */
Route::prefix('api')->middleware('auth')->group(function () {
    Route::get('/etat', EtatController::class);
    Route::get('/journal', JournalController::class);
    Route::get('/rapports', RapportController::class);

    Route::get('/lits/{lit}', [LitController::class, 'show']);
    Route::post('/lits/{lit}/installation', [LitController::class, 'installer'])->middleware('action:lit.installer');
    Route::delete('/lits/{lit}/reservation', [LitController::class, 'liberer'])->middleware('action:lit.liberer');
    Route::post('/lits/{lit}/sortie', [LitController::class, 'sortie'])->middleware('action:lit.sortie');
    Route::post('/lits/{lit}/transfert', [LitController::class, 'transfert'])->middleware('action:lit.transfert');
    Route::post('/lits/{lit}/nettoyage/debut', [LitController::class, 'commencerNettoyage'])->middleware('action:nettoyage.commencer');
    Route::post('/lits/{lit}/nettoyage/fin', [LitController::class, 'terminerNettoyage'])->middleware('action:nettoyage.terminer');

    Route::get('/admissions', [AdmissionController::class, 'index']);
    Route::post('/admissions', [AdmissionController::class, 'store'])->middleware('action:admission.creer');
    Route::post('/admissions/{admission}/recherche', [AdmissionController::class, 'recalculer'])->middleware('action:admission.recalculer');
    Route::post('/admissions/{admission}/annulation', [AdmissionController::class, 'annuler'])->middleware('action:admission.annuler');
    Route::post('/propositions/{proposition}/validation', [AdmissionController::class, 'valider'])->middleware('action:proposition.valider');
    Route::post('/propositions/{proposition}/refus', [AdmissionController::class, 'refuser'])->middleware('action:proposition.refuser');

    Route::middleware('action:equipe.gerer')->group(function () {
        Route::get('/equipe', [EquipeController::class, 'index']);
        Route::post('/equipe', [EquipeController::class, 'store']);
        Route::post('/equipe/{utilisateur}/bascule', [EquipeController::class, 'basculer']);
    });

    Route::get('/fhir/Location', [FhirController::class, 'index']);
    Route::get('/fhir/Location/{lit}', [FhirController::class, 'show'])->name('fhir.lit');
});
