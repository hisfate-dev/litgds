<?php

use App\Http\Controllers\AccueilController;
use App\Http\Controllers\Api\AdmissionController;
use App\Http\Controllers\Api\AffluxController;
use App\Http\Controllers\Api\EquipeController;
use App\Http\Controllers\Api\EtatController;
use App\Http\Controllers\Api\FhirController;
use App\Http\Controllers\Api\JournalController;
use App\Http\Controllers\Api\LitController;
use App\Http\Controllers\Api\RapportController;
use App\Http\Controllers\Api\SejourController;
use App\Http\Controllers\Api\TransportController;
use App\Http\Controllers\ConnexionController;
use App\Http\Controllers\FamilleController;
use Illuminate\Support\Facades\Route;

/* Pages */
Route::get('/', AccueilController::class)->name('accueil');
Route::view('/famille', 'famille')->name('famille');
Route::get('/famille/infos', [FamilleController::class, 'infos'])->middleware('throttle:60,1');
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
    Route::get('/journal', JournalController::class)->middleware('action:journal.lire');
    Route::get('/rapports', RapportController::class)->middleware('action:rapport.lire');

    Route::get('/lits/{lit}', [LitController::class, 'show']);
    Route::post('/lits/{lit}/installation', [LitController::class, 'installer'])->middleware('action:lit.installer');
    Route::delete('/lits/{lit}/reservation', [LitController::class, 'liberer'])->middleware('action:lit.liberer');
    Route::post('/lits/{lit}/transfert', [LitController::class, 'transfert'])->middleware('action:lit.transfert');
    Route::post('/lits/{lit}/nettoyage/debut', [LitController::class, 'commencerNettoyage'])->middleware('action:nettoyage.commencer');
    Route::post('/lits/{lit}/nettoyage/fin', [LitController::class, 'terminerNettoyage'])->middleware('action:nettoyage.terminer');

    Route::post('/lits/{lit}/panne', [LitController::class, 'declarerPanne'])->middleware('action:lit.panne');
    Route::post('/lits/{lit}/panne/fin', [LitController::class, 'terminerPanne'])->middleware('action:lit.panne');

    Route::middleware('action:dossier.lire')->group(function () {
        Route::get('/patients', [SejourController::class, 'patients']);
        Route::get('/sejours', [SejourController::class, 'index']);
        Route::get('/sejours/{sejour}', [SejourController::class, 'show']);
        Route::get('/admissions', [AdmissionController::class, 'index']);
    });
    Route::post('/sejours', [SejourController::class, 'store'])->middleware('action:sejour.creer');
    Route::post('/sejours/{sejour}/identite', [SejourController::class, 'identite'])->middleware('action:patient.modifier');
    Route::post('/sejours/{sejour}/tri', [SejourController::class, 'trier'])->middleware('action:sejour.trier');
    Route::post('/sejours/{sejour}/constantes', [SejourController::class, 'constantes'])->middleware('action:sejour.surveiller');
    Route::post('/sejours/{sejour}/notes', [SejourController::class, 'noter'])->middleware('action:sejour.surveiller');
    Route::post('/sejours/{sejour}/hospitalisation', [SejourController::class, 'hospitaliser'])->middleware('action:sejour.decider');
    Route::post('/sejours/{sejour}/sortie', [SejourController::class, 'deciderSortie'])->middleware('action:sejour.decider');
    Route::delete('/sejours/{sejour}/sortie', [SejourController::class, 'annulerSortie'])->middleware('action:sejour.decider');
    Route::post('/sejours/{sejour}/depart', [SejourController::class, 'partir'])->middleware('action:sejour.depart');
    Route::post('/sejours/{sejour}/prescriptions', [SejourController::class, 'prescrire'])->middleware('action:soin.prescrire');
    Route::post('/prescriptions/{prescription}/realisation', [SejourController::class, 'realiser'])->middleware('action:soin.realiser');
    Route::post('/prescriptions/{prescription}/arret', [SejourController::class, 'arreter'])->middleware('action:soin.prescrire');
    Route::post('/sejours/{sejour}/famille', [SejourController::class, 'ouvrirFamille'])->middleware('action:famille.gerer');
    Route::delete('/sejours/{sejour}/famille', [SejourController::class, 'fermerFamille'])->middleware('action:famille.gerer');

    Route::post('/sejours/{sejour}/transports', [TransportController::class, 'store'])->middleware('action:transport.demander');
    Route::post('/transports/{transport}/prise', [TransportController::class, 'prendre'])->middleware('action:transport.faire');
    Route::post('/transports/{transport}/arrivee', [TransportController::class, 'terminer'])->middleware('action:transport.faire');
    Route::post('/transports/{transport}/annulation', [TransportController::class, 'annuler'])->middleware('action:transport.demander');

    Route::post('/afflux', [AffluxController::class, 'ouvrir'])->middleware('action:afflux.gerer');
    Route::post('/afflux/fin', [AffluxController::class, 'fermer'])->middleware('action:afflux.gerer');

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
