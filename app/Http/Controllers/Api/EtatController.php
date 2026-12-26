<?php

namespace App\Http\Controllers\Api;

use App\Enums\EtatLit;
use App\Http\Controllers\Controller;
use App\Models\Admission;
use App\Models\JournalEvenement;
use App\Models\Lit;
use App\Models\Sejour;
use App\Models\Service;
use App\Models\Transport;
use App\Models\Utilisateur;
use App\Services\AgentVeille;
use Illuminate\Http\Request;

/** Photographie de l'hôpital, relue par l'interface toutes les quatre secondes. Chacun n'y voit que ce que son métier permet. */
class EtatController extends Controller
{
    // Sans accès au dossier, ces événements restent visibles : ils ne parlent que de lits et de courses.
    private const SANS_DOSSIER = ['Lit', 'Service'];

    public function __invoke(Request $request, AgentVeille $veille)
    {
        $version = (int) JournalEvenement::max('id');
        if ($request->integer('depuis') === $version && $version > 0) {
            return response()->noContent();           // rien n'a changé
        }

        $moi = $request->user();
        $nominatif = $moi->peut('dossier.lire');
        $services = Service::where('ouvert', true)->orderBy('id')->get();
        $lits = Lit::with(['service', 'occupationEnCours.admission.patient', 'reservation.admission.patient', 'tacheEnCours.agent'])
            ->whereIn('service_id', $services->modelKeys())->orderBy('service_id')->orderBy('cote')->orderBy('rang')->get();
        $admissions = $veille->admissionsOuvertes();
        $sejours = Sejour::with(['patient', 'derniereConstante', 'demandeOuverte.service', 'occupationEnCours.lit.service'])
            ->where('etape', '!=', 'SORTI')->orderBy('date_arrivee')->orderBy('id')->get();
        $compte = fn ($groupe) => collect(EtatLit::cases())
            ->mapWithKeys(fn ($e) => [$e->value => $groupe->where('etat', $e)->count()]);
        $afflux = $services->firstWhere('lettre', AffluxController::ZONE);

        return [
            'version' => $version,
            'heure' => now()->toIso8601String(),
            'afflux' => $afflux ? ['depuis' => $afflux->ouvert_depuis->toIso8601String(), 'motif' => $afflux->ouvert_motif] : null,
            'comptes' => $compte($lits),
            'nettoyage_min' => $veille->dureeNettoyage(),
            'services' => $services->map(function ($s) use ($lits, $compte, $veille) {
                $groupe = $lits->where('service_id', $s->id);

                return $s->only('id', 'nom', 'lettre', 'etage', 'capacite') + ['comptes' => $compte($groupe), 'prevision' => $veille->prevision($groupe)];
            }),
            'lits' => $lits->map(fn (Lit $l) => self::lit($l, $nominatif))->values(),
            'sejours' => $nominatif ? $sejours->map(fn (Sejour $s) => self::sejour($s, $moi->peut('dossier.soins'))) : [],
            'admissions' => $nominatif ? $admissions->map(fn (Admission $a) => self::admission($a)) : [],
            // Une course nomme un patient : seuls ceux qui le suivent ou le transportent la reçoivent.
            'transports' => ! $nominatif && ! $moi->peut('transport.faire') ? [] : Transport::with('sejour.patient', 'brancardier')->where(fn ($q) => $q->whereIn('statut', ['DEMANDE', 'EN_COURS'])
                ->orWhere(fn ($r) => $r->where('statut', 'TERMINE')->where('date_fin', '>=', now()->subHours(12))))
                ->orderByDesc('urgent')->orderBy('date_demande')->get()->map(fn ($t) => TransportController::ligne($t)),
            'alertes' => array_values(array_filter($veille->alertes($lits, $admissions, $sejours),
                fn ($a) => $nominatif || ! in_array($a['genre'], ['admission', 'tri', 'medecin', 'score']))),
            'activite' => JournalEvenement::with('utilisateur')->when(! $nominatif, fn ($q) => $q->whereIn('entite', self::SANS_DOSSIER))
                ->latest('id')->limit(12)->get()->map(fn ($e) => JournalController::ligne($e)),
            'notifications' => self::notifications($moi),
        ];
    }

    private static function notifications(Utilisateur $moi)
    {
        return JournalEvenement::with('utilisateur')->whereIn('type_action', config('litgds.notifications')[$moi->role->code] ?? [])
            ->where(fn ($q) => $q->whereNull('utilisateur_id')->orWhere('utilisateur_id', '!=', $moi->id))
            ->where('horodatage', '>=', now()->subHours(24))
            ->latest('id')->limit(20)->get()->map(fn ($e) => JournalController::ligne($e));
    }

    public static function lit(Lit $l, bool $nominatif): array
    {
        $admission = $l->occupationEnCours?->admission ?? $l->reservation?->admission;

        return [
            'id' => $l->id, 'code' => $l->code, 'service_id' => $l->service_id, 'chambre' => $l->chambre,
            'cote' => $l->cote, 'rang' => $l->rang, 'isolement' => $l->isolement, 'moniteur' => $l->moniteur,
            'etat' => $l->etat->value, 'depuis' => $l->derniere_maj->toIso8601String(),
            'patient' => $nominatif ? $admission?->patient->nomComplet() : null,
            'sejour_id' => $nominatif ? $admission?->sejour_id : null,
            'sortie_prevue' => $l->occupationEnCours?->sortie_prevue?->toIso8601String(),
            'agent' => $l->tacheEnCours?->agent?->nomComplet(),
        ];
    }

    public static function sejour(Sejour $s, bool $soins): array
    {
        $lit = $s->occupationEnCours?->lit;
        $d = $s->demandeOuverte;

        return [
            'id' => $s->id, 'numero' => $s->numero, 'etape' => $s->etape, 'voie' => $s->voie, 'motif' => $s->motif,
            'patient' => $s->patient->nomComplet(), 'sexe' => $s->patient->sexe, 'age' => $s->patient->date_naissance?->age, 'ipp' => $s->patient->ipp,
            'date_arrivee' => $s->date_arrivee->toIso8601String(), 'depuis' => $s->depuis()->toIso8601String(),
            'lit_id' => $lit?->id, 'lit' => $lit?->code, 'service' => $lit?->service->nom ?? $d?->service->nom,
            'sortie_prevue' => $s->occupationEnCours?->sortie_prevue?->toIso8601String(),
            'demande' => $d?->id, 'demande_statut' => $d?->statut, 'tri' => $s->tri_niveau,
            'score' => $soins ? $s->derniereConstante?->score : null,
        ];
    }

    public static function admission(Admission $a): array
    {
        return [
            'id' => $a->id, 'sejour_id' => $a->sejour_id, 'type' => $a->type, 'priorite' => $a->priorite, 'statut' => $a->statut, 'motif' => $a->motif,
            'service_id' => $a->service_id, 'service' => $a->service->nom,
            'besoin_isolement' => $a->besoin_isolement, 'besoin_moniteur' => $a->besoin_moniteur,
            'date_demande' => $a->date_demande->toIso8601String(), 'auteur' => $a->auteur->nomComplet(),
            'patient' => ['nom' => $a->patient->nomComplet(), 'sexe' => $a->patient->sexe, 'age' => $a->patient->date_naissance?->age, 'ipp' => $a->patient->ipp],
            'propositions' => $a->propositionsUtiles->map(fn ($p) => [
                'id' => $p->id, 'rang' => $p->rang, 'score' => $p->score, 'statut' => $p->statut, 'criteres' => $p->criteres,
                'lit_id' => $p->lit_id, 'lit' => $p->lit->code, 'service' => $p->lit->service->nom,
            ])->values(),
        ];
    }
}
