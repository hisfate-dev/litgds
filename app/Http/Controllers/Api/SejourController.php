<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\JournalEvenement;
use App\Models\Patient;
use App\Models\Prescription;
use App\Models\Proposition;
use App\Models\Sejour;
use App\Models\Utilisateur;
use App\Services\ParcoursPatient;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;

/** Le parcours et le dossier d'un patient. */
class SejourController extends Controller
{
    private const IDENTITE = [
        'nom' => 'required|string|max:60',
        'prenom' => 'required|string|max:60',
        'sexe' => 'required|in:F,M',
        'date_naissance' => 'nullable|date|before_or_equal:today|after:1900-01-01',
        'cin' => 'nullable|string|max:12',
        'telephone' => 'nullable|string|max:20',
        'assurance' => 'nullable|string|max:30',
        'contact_nom' => 'nullable|string|max:80',
        'contact_telephone' => 'nullable|string|max:20',
        'allergies' => 'nullable|string|max:160',
    ];

    private const CONSTANTES = [
        'temperature' => 'required|numeric|between:30,44',
        'pouls' => 'required|integer|between:20,250',
        'tension_sys' => 'required|integer|between:40,280',
        'tension_dia' => 'required|integer|between:20,180|lt:tension_sys',
        'spo2' => 'required|integer|between:50,100',
        'frequence_resp' => 'required|integer|between:4,60',
        'oxygene' => 'boolean',
        'conscience_alteree' => 'boolean',
        'douleur' => 'required|integer|between:0,10',
    ];

    public function __construct(private ParcoursPatient $parcours) {}

    /** Patients déjà venus, pour ne pas créer deux dossiers à la même personne. */
    public function patients(Request $request)
    {
        $q = addcslashes($request->validate(['q' => 'required|string|min:2|max:60'])['q'], '%_\\');

        return Patient::with(['sejours' => fn ($s) => $s->latest('id')])
            ->where(fn ($w) => $w->whereRaw("CONCAT(prenom, ' ', nom) LIKE ?", ["%$q%"])->orWhere('ipp', 'like', "%$q")->orWhere('cin', $q))
            ->orderBy('nom')->orderBy('prenom')->limit(8)->get()
            ->map(fn (Patient $p) => self::patient($p) + ['en_cours' => $p->sejours->contains(fn ($s) => $s->etape !== 'SORTI')]);
    }

    /** Séjours terminés, les plus récents d'abord. */
    public function index(Request $request)
    {
        $q = addcslashes($request->validate(['q' => 'nullable|string|max:60'])['q'] ?? '', '%_\\');

        return Sejour::with('patient', 'admissions.service')->where('etape', 'SORTI')
            ->when($q !== '', fn ($r) => $r->where(fn ($w) => $w->where('numero', 'like', "%$q%")
                ->orWhereHas('patient', fn ($p) => $p->whereRaw("CONCAT(prenom, ' ', nom) LIKE ?", ["%$q%"])->orWhere('ipp', 'like', "%$q"))))
            ->latest('date_sortie')->limit(40)->get()->map(fn (Sejour $s) => [
                'id' => $s->id, 'numero' => $s->numero, 'patient' => $s->patient->nomComplet(), 'ipp' => $s->patient->ipp,
                'service' => $s->admissions->last()?->service->nom, 'motif' => $s->motif,
                'date_arrivee' => $s->date_arrivee->toIso8601String(), 'date_sortie' => $s->date_sortie->toIso8601String(), 'mode' => $s->sortie_mode,
            ]);
    }

    public function show(Request $request, Sejour $sejour)
    {
        return $this->dossier($sejour, $request->user());
    }

    public function store(Request $request)
    {
        $ancien = $request->filled('patient_id');
        $programme = $request->input('voie') === 'PROGRAMMEE';
        $d = $request->validate([
            'voie' => 'required|in:URGENCES,PROGRAMMEE',
            'arrivee_par' => 'required|in:MOYENS_PERSONNELS,AMBULANCE,AUTRE_HOPITAL',
            'motif' => 'required|string|max:160',
        ] + ($ancien ? ['patient_id' => 'required|exists:patients,id'] : self::IDENTITE) + ($programme ? AdmissionController::REGLES : []));

        $s = $this->parcours->arriver(
            $ancien ? Patient::find($d['patient_id']) : null,
            Arr::only($d, array_keys(self::IDENTITE)),
            Arr::only($d, ['voie', 'arrivee_par', 'motif']),
            $programme ? Arr::only($d, array_keys(AdmissionController::REGLES)) : null,
            $request->user(),
        );

        return response()->json($this->dossier($s, $request->user()), 201);
    }

    public function identite(Request $request, Sejour $sejour)
    {
        $sejour->patient->update($request->validate(self::IDENTITE));
        JournalEvenement::noter('IDENTITE', $sejour, "Identité mise à jour, dossier {$sejour->numero}", $request->user());

        return $this->dossier($sejour, $request->user());
    }

    public function trier(Request $request, Sejour $sejour)
    {
        $d = $request->validate(['tri_niveau' => 'required|integer|between:1,5'] + self::CONSTANTES);
        $this->parcours->trier($sejour, $d['tri_niveau'], Arr::except($d, 'tri_niveau'), $request->user());

        return $this->dossier($sejour, $request->user());
    }

    public function constantes(Request $request, Sejour $sejour)
    {
        $this->parcours->surveiller($sejour, $request->validate(self::CONSTANTES), $request->user());

        return $this->dossier($sejour, $request->user());
    }

    public function hospitaliser(Request $request, Sejour $sejour)
    {
        $d = $request->validate(['diagnostic' => 'required|string|max:200'] + Arr::except(AdmissionController::REGLES, 'motif'));
        $this->parcours->hospitaliser($sejour, $d['diagnostic'], Arr::except($d, 'diagnostic'), $request->user());

        return $this->dossier($sejour, $request->user());
    }

    public function deciderSortie(Request $request, Sejour $sejour)
    {
        $this->parcours->deciderSortie($sejour, $request->validate([
            'sortie_mode' => 'required|in:DOMICILE,AUTRE_HOPITAL,CONTRE_AVIS,DECES',
            'diagnostic' => 'required|string|max:200',
            'sortie_compte_rendu' => 'required|string|max:4000',
            'sortie_ordonnance' => 'nullable|string|max:2000',
            'sortie_consignes' => 'nullable|string|max:2000',
            'sortie_rendez_vous' => 'nullable|date|after:now',
        ]), $request->user());

        return $this->dossier($sejour, $request->user());
    }

    public function annulerSortie(Request $request, Sejour $sejour)
    {
        $this->parcours->annulerSortie($sejour, $request->user());

        return $this->dossier($sejour, $request->user());
    }

    public function partir(Request $request, Sejour $sejour)
    {
        // Les vérifications du départ sont obligatoires : rien n'est oublié au chevet.
        $request->validate(['documents' => 'accepted', 'effets' => 'accepted', 'dispositifs' => 'accepted']);
        $this->parcours->partir($sejour, $request->user());

        return $this->dossier($sejour, $request->user());
    }

    public function prescrire(Request $request, Sejour $sejour)
    {
        $d = $request->validate(['type' => 'required|in:MEDICAMENT,EXAMEN,SOIN', 'libelle' => 'required|string|max:120', 'detail' => 'nullable|string|max:160']);
        $this->parcours->prescrire($sejour, $d, $request->boolean('confirmer'), $request->user());

        return $this->dossier($sejour, $request->user());
    }

    public function realiser(Request $request, Prescription $prescription)
    {
        $d = $request->validate(['resultat' => ($prescription->type === 'EXAMEN' ? 'required' : 'nullable').'|string|max:300']);
        $this->parcours->realiser($prescription, $d['resultat'] ?? null, $request->user());

        return $this->dossier($prescription->sejour, $request->user());
    }

    public function arreter(Request $request, Prescription $prescription)
    {
        $this->parcours->arreter($prescription, $request->user());

        return $this->dossier($prescription->sejour, $request->user());
    }

    public function noter(Request $request, Sejour $sejour)
    {
        $this->parcours->noter($sejour, $request->validate(['texte' => 'required|string|max:1000'])['texte'], $request->user());

        return $this->dossier($sejour, $request->user());
    }

    public function ouvrirFamille(Request $request, Sejour $sejour)
    {
        $this->parcours->ouvrirFamille($sejour, $request->user());

        return $this->dossier($sejour, $request->user());
    }

    public function fermerFamille(Request $request, Sejour $sejour)
    {
        $this->parcours->fermerFamille($sejour, $request->user());

        return $this->dossier($sejour, $request->user());
    }

    public static function patient(Patient $p): array
    {
        return ['id' => $p->id, 'ipp' => $p->ipp, 'nom' => $p->nom, 'prenom' => $p->prenom, 'sexe' => $p->sexe,
            'date_naissance' => $p->date_naissance?->toDateString(), 'age' => $p->date_naissance?->age, 'cin' => $p->cin];
    }

    /** Le dossier complet. La partie médicale n'est envoyée qu'aux soignants. */
    private function dossier(Sejour $sejour, Utilisateur $lecteur): array
    {
        $s = Sejour::with(['patient', 'medecin', 'demandeOuverte', 'transports.brancardier'])->findOrFail($sejour->id);
        $p = $s->patient;
        $iso = fn ($d) => $d?->toIso8601String();
        $occupations = $s->occupations()->with('lit.service')->orderBy('date_entree')->get();
        $demande = $s->demandeOuverte?->load(AdmissionController::AVEC);
        $reserve = Proposition::whereIn('admission_id', $s->admissions()->select('id'))->where('statut', 'VALIDEE')->min('date_decision');

        $dossier = [
            'id' => $s->id, 'numero' => $s->numero, 'etape' => $s->etape, 'voie' => $s->voie, 'arrivee_par' => $s->arrivee_par, 'motif' => $s->motif,
            'patient' => self::patient($p) + $p->only('telephone', 'assurance', 'contact_nom', 'contact_telephone'),
            'dates' => ['arrivee' => $iso($s->date_arrivee), 'tri' => $iso($s->date_tri), 'decision' => $iso($s->date_decision),
                'reservation' => $reserve ? $iso(now()->parse($reserve)) : null, 'installation' => $iso($s->date_installation),
                'sortie_decidee' => $iso($s->date_sortie_decidee), 'sortie' => $iso($s->date_sortie)],
            'lits' => $occupations->map(fn ($o) => ['lit_id' => $o->lit_id, 'code' => $o->lit->code, 'service_id' => $o->lit->service_id, 'service' => $o->lit->service->nom,
                'chambre' => $o->lit->chambre, 'entree' => $iso($o->date_entree), 'sortie' => $iso($o->date_sortie), 'sortie_prevue' => $iso($o->sortie_prevue)]),
            'demande' => $demande ? EtatController::admission($demande) : null,
            'transports' => $s->transports->map(fn ($t) => TransportController::ligne($t)),
            'code_famille' => $s->code_famille,
            'sortie_mode' => $s->sortie_mode,
            'anterieurs' => $p->sejours()->whereKeyNot($s->id)->latest('id')->limit(10)->get()
                ->map(fn ($a) => ['id' => $a->id, 'numero' => $a->numero, 'motif' => $a->motif, 'date_arrivee' => $iso($a->date_arrivee), 'date_sortie' => $iso($a->date_sortie)]),
            'journal' => JournalEvenement::with('utilisateur')->where('sejour_id', $s->id)->orderByDesc('horodatage')->orderByDesc('id')->limit(200)->get()
                ->map(fn ($e) => JournalController::ligne($e)),
        ];
        if (! $lecteur->peut('dossier.soins')) {
            return $dossier;
        }

        return array_replace_recursive($dossier, ['patient' => ['allergies' => $p->allergies]]) + [
            'tri_niveau' => $s->tri_niveau, 'diagnostic' => $s->diagnostic, 'medecin' => $s->medecin?->nomComplet(),
            'constantes' => $s->constantes()->with('auteur')->get()->map(fn ($c) => ['date' => $iso($c->date), 'par' => $c->auteur->nomComplet()]
                + $c->only('id', 'temperature', 'pouls', 'tension_sys', 'tension_dia', 'spo2', 'frequence_resp', 'oxygene', 'conscience_alteree', 'douleur', 'score')),
            'prescriptions' => $s->prescriptions()->with('auteur', 'soins.auteur')->get()->map(fn ($x) => $x->only('id', 'type', 'libelle', 'detail', 'statut')
                + ['date' => $iso($x->date), 'par' => $x->auteur->nomComplet(),
                    'soins' => $x->soins->map(fn ($f) => ['date' => $iso($f->date), 'par' => $f->auteur->nomComplet(), 'resultat' => $f->resultat])]),
            'notes' => $s->notes()->with('auteur')->get()->map(fn ($n) => ['date' => $iso($n->date), 'texte' => $n->texte, 'par' => $n->auteur->nomComplet()]),
            'sortie' => $s->date_sortie_decidee ? ['compte_rendu' => $s->sortie_compte_rendu, 'ordonnance' => $s->sortie_ordonnance,
                'consignes' => $s->sortie_consignes, 'rendez_vous' => $iso($s->sortie_rendez_vous)] : null,
        ];
    }
}
