<?php

namespace App\Services;

use App\Exceptions\ActionRefusee;
use App\Models\Constante;
use App\Models\JournalEvenement;
use App\Models\Patient;
use App\Models\Prescription;
use App\Models\Sejour;
use App\Models\Transport;
use App\Models\Utilisateur;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Le parcours du patient, de l'arrivée au départ.
 *
 * ARRIVE → TRIE → LIT_DEMANDE → HOSPITALISE → SORTIE_DECIDEE → SORTI
 *
 * Une arrivée programmée commence à LIT_DEMANDE. Un patient des urgences qui rentre chez lui
 * passe de TRIE à SORTIE_DECIDEE. Les lits eux-mêmes ne changent que par CycleDuLit.
 */
class ParcoursPatient
{
    public function __construct(private CycleDuLit $cycle) {}

    /** @param ?array $demande service, priorité et besoins, pour une arrivée programmée */
    public function arriver(?Patient $patient, array $identite, array $sejour, ?array $demande, Utilisateur $par): Sejour
    {
        return DB::transaction(function () use ($patient, $identite, $sejour, $demande, $par) {
            if ($patient) {
                Patient::lockForUpdate()->find($patient->id);
                if ($patient->sejours()->where('etape', '!=', 'SORTI')->exists()) {
                    throw new ActionRefusee("{$patient->nomComplet()} a déjà un séjour en cours.");
                }
            } else {
                $patient = Patient::create($identite + ['ipp' => 'T'.Str::random(10)]);
                $patient->update(['ipp' => sprintf('%07d', $patient->id)]);
            }

            $s = Sejour::create($sejour + ['numero' => 'T'.Str::random(9), 'patient_id' => $patient->id, 'date_arrivee' => now(), 'etape' => 'ARRIVE']);
            $s->update(['numero' => now()->format('y').sprintf('%06d', $s->id)]);
            JournalEvenement::noter('ARRIVEE', $s, "Arrivée enregistrée, dossier {$s->numero}", $par);

            if ($demande) {
                $s->update(['etape' => 'LIT_DEMANDE', 'date_decision' => now()]);
                $this->cycle->demander($demande + ['type' => 'ENTREE', 'patient_id' => $patient->id, 'sejour_id' => $s->id, 'motif' => $s->motif], $par);
            }

            return $s;
        });
    }

    public function trier(Sejour $sejour, int $niveau, array $constantes, Utilisateur $par): void
    {
        $this->avec($sejour, ['ARRIVE'], function (Sejour $s) use ($niveau, $constantes, $par) {
            $s->update(['etape' => 'TRIE', 'tri_niveau' => $niveau, 'date_tri' => now()]);
            $this->enregistrer($s, $constantes, $par);
            JournalEvenement::noter('TRI', $s, "Tri de niveau $niveau, dossier {$s->numero}", $par);
        });
    }

    public function surveiller(Sejour $sejour, array $constantes, Utilisateur $par): void
    {
        $this->avec($sejour, ['TRIE', 'LIT_DEMANDE', 'HOSPITALISE', 'SORTIE_DECIDEE'], function (Sejour $s) use ($constantes, $par) {
            $seuil = config('litgds.seuils.score');
            $avant = $s->derniereConstante?->score ?? 0;
            $c = $this->enregistrer($s, $constantes, $par);
            JournalEvenement::noter('CONSTANTES', $s, "Constantes relevées, dossier {$s->numero}", $par);
            if ($c->score >= $seuil && $avant < $seuil) {
                $ou = $s->occupationEnCours?->lit->code ?? 'urgences';
                JournalEvenement::noter('AGGRAVATION', $s, "Score de gravité {$c->score}, dossier {$s->numero} ($ou)", $par);
            }
        });
    }

    /** Le médecin garde le patient : une demande de lit part aussitôt. */
    public function hospitaliser(Sejour $sejour, string $diagnostic, array $demande, Utilisateur $par): void
    {
        $this->avec($sejour, ['TRIE'], function (Sejour $s) use ($diagnostic, $demande, $par) {
            $s->update(['etape' => 'LIT_DEMANDE', 'diagnostic' => $diagnostic, 'medecin_id' => $par->id, 'date_decision' => now()]);
            JournalEvenement::noter('HOSPITALISATION', $s, "Hospitalisation décidée, dossier {$s->numero}", $par);
            $this->cycle->demander($demande + ['type' => 'ENTREE', 'patient_id' => $s->patient_id, 'sejour_id' => $s->id, 'motif' => $s->motif], $par);
        });
    }

    /** @param array $sortie sortie_mode, diagnostic, compte rendu, ordonnance, consignes, rendez-vous */
    public function deciderSortie(Sejour $sejour, array $sortie, Utilisateur $par): void
    {
        $this->avec($sejour, ['TRIE', 'HOSPITALISE'], function (Sejour $s) use ($sortie, $par) {
            if ($s->demandeOuverte()->exists()) {
                throw new ActionRefusee("Une demande de transfert est ouverte pour ce patient. Annulez-la d'abord.");
            }
            $s->update($sortie + ['etape' => 'SORTIE_DECIDEE', 'date_sortie_decidee' => now(), 'medecin_id' => $par->id]);
            $s->occupationEnCours?->update(['sortie_prevue' => now()->addHours(2)]);   // le temps de préparer le départ
            JournalEvenement::noter('SORTIE_DECIDEE', $s, "Sortie décidée, dossier {$s->numero}", $par);
        });
    }

    public function annulerSortie(Sejour $sejour, Utilisateur $par): void
    {
        $this->avec($sejour, ['SORTIE_DECIDEE'], function (Sejour $s) use ($par) {
            $lit = $s->occupationEnCours;
            $s->update(['etape' => $lit ? 'HOSPITALISE' : 'TRIE', 'date_sortie_decidee' => null, 'sortie_mode' => null]);
            $lit?->update(['sortie_prevue' => now()->addDay()]);
            JournalEvenement::noter('SORTIE_ANNULEE', $s, "Décision de sortie annulée, dossier {$s->numero}", $par);
        });
    }

    /** Le patient s'en va : son lit part au nettoyage et son dossier est fermé. */
    public function partir(Sejour $sejour, Utilisateur $par): void
    {
        $this->avec($sejour, ['SORTIE_DECIDEE'], function (Sejour $s) use ($par) {
            if ($lit = $s->occupationEnCours?->lit) {
                $this->cycle->sortie($lit, $par);
            }
            $s->transports()->whereIn('statut', ['DEMANDE', 'EN_COURS'])->reorder()->update(['statut' => 'TERMINE', 'date_fin' => now()]);
            $s->update(['etape' => 'SORTI', 'date_sortie' => now(), 'code_famille' => null]);
            JournalEvenement::noter('DEPART', $s, "Départ enregistré, dossier {$s->numero}", $par);
        });
    }

    public function prescrire(Sejour $sejour, array $d, bool $confirme, Utilisateur $par): void
    {
        $this->avec($sejour, ['TRIE', 'LIT_DEMANDE', 'HOSPITALISE'], function (Sejour $s) use ($d, $confirme, $par) {
            if (! $confirme && $d['type'] !== 'SOIN' && $a = $this->allergie($s->patient->allergies, "{$d['libelle']} ".($d['detail'] ?? ''))) {
                throw new ActionRefusee("Allergie notée au dossier : $a. Vérifiez la prescription.", 422);
            }
            $s->prescriptions()->create($d + ['utilisateur_id' => $par->id, 'date' => now(), 'statut' => 'EN_COURS']);
            JournalEvenement::noter('PRESCRIPTION', $s, "Nouvelle prescription, dossier {$s->numero}".($confirme ? ' (allergie confirmée)' : ''), $par);
        });
    }

    /** Un médicament peut être donné plusieurs fois ; un examen ou un soin n'est fait qu'une fois. */
    public function realiser(Prescription $prescription, ?string $resultat, Utilisateur $par): void
    {
        DB::transaction(function () use ($prescription, $resultat, $par) {
            $p = $this->prescriptionActive($prescription);
            $p->soins()->create(['utilisateur_id' => $par->id, 'date' => now(), 'resultat' => $resultat]);
            if ($p->type !== 'MEDICAMENT') {
                $p->update(['statut' => 'TERMINEE']);
            }
            [$type, $texte] = $p->type === 'EXAMEN' ? ['RESULTAT', "Résultat d'examen saisi"] : ['SOIN', 'Soin réalisé'];
            JournalEvenement::noter($type, $p->sejour, "$texte, dossier {$p->sejour->numero}", $par);
        });
    }

    public function arreter(Prescription $prescription, Utilisateur $par): void
    {
        DB::transaction(function () use ($prescription, $par) {
            $p = $this->prescriptionActive($prescription);
            $p->update(['statut' => 'ARRETEE']);
            JournalEvenement::noter('PRESCRIPTION_ARRETEE', $p->sejour, "Prescription arrêtée, dossier {$p->sejour->numero}", $par);
        });
    }

    public function noter(Sejour $sejour, string $texte, Utilisateur $par): void
    {
        $this->avec($sejour, ['TRIE', 'LIT_DEMANDE', 'HOSPITALISE', 'SORTIE_DECIDEE'], function (Sejour $s) use ($texte, $par) {
            $s->notes()->create(['utilisateur_id' => $par->id, 'date' => now(), 'texte' => $texte]);
            JournalEvenement::noter('NOTE', $s, "Observation ajoutée, dossier {$s->numero}", $par);
        });
    }

    public function demanderTransport(Sejour $sejour, array $d, Utilisateur $par): void
    {
        $this->avec($sejour, ['ARRIVE', 'TRIE', 'LIT_DEMANDE', 'HOSPITALISE', 'SORTIE_DECIDEE'], function (Sejour $s) use ($d, $par) {
            if ($s->transports()->whereIn('statut', ['DEMANDE', 'EN_COURS'])->exists()) {
                throw new ActionRefusee('Un transport est déjà demandé pour ce patient.');
            }
            $depart = $s->occupationEnCours ? "Lit {$s->occupationEnCours->lit->code}" : 'Accueil des urgences';
            $s->transports()->create($d + ['depart' => $depart, 'statut' => 'DEMANDE', 'demandeur_id' => $par->id, 'date_demande' => now()]);
            JournalEvenement::noter('TRANSPORT_DEMANDE', $s, "Transport demandé : $depart vers {$d['destination']}", $par);
        });
    }

    /** DEMANDE → EN_COURS → TERMINE, ou ANNULE tant que le patient n'est pas arrivé. */
    public function avancerTransport(Transport $transport, string $cible, Utilisateur $par): void
    {
        DB::transaction(function () use ($transport, $cible, $par) {
            $t = Transport::lockForUpdate()->findOrFail($transport->id);
            $permis = ['EN_COURS' => ['DEMANDE'], 'TERMINE' => ['EN_COURS'], 'ANNULE' => ['DEMANDE', 'EN_COURS']];
            if (! in_array($t->statut, $permis[$cible], true)) {
                throw new ActionRefusee('Cette course a déjà changé. La liste est à jour.');
            }
            $t->update(['statut' => $cible] + match ($cible) {
                'EN_COURS' => ['date_debut' => now(), 'brancardier_id' => $par->id], default => ['date_fin' => now()],
            });
            [$type, $texte] = ['EN_COURS' => ['TRANSPORT_DEBUT', 'Transport commencé'], 'TERMINE' => ['TRANSPORT_FIN', 'Patient arrivé'], 'ANNULE' => ['TRANSPORT_ANNULE', 'Transport annulé']][$cible];
            JournalEvenement::noter($type, $t->sejour, "$texte : {$t->depart} vers {$t->destination}", $par);
        });
    }

    /** Code à donner à la famille : sans lettres ni chiffres qui se confondent. */
    public function ouvrirFamille(Sejour $sejour, Utilisateur $par): void
    {
        $this->avec($sejour, ['ARRIVE', 'TRIE', 'LIT_DEMANDE', 'HOSPITALISE', 'SORTIE_DECIDEE'], function (Sejour $s) use ($par) {
            do {
                $code = implode('', array_map(fn () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[random_int(0, 30)], range(1, 8)));
            } while (Sejour::where('code_famille', $code)->exists());
            $s->update(['code_famille' => $code]);
            JournalEvenement::noter('FAMILLE', $s, "Code famille créé, dossier {$s->numero}", $par);
        });
    }

    public function fermerFamille(Sejour $sejour, Utilisateur $par): void
    {
        $sejour->update(['code_famille' => null]);
        JournalEvenement::noter('FAMILLE', $sejour, "Code famille retiré, dossier {$sejour->numero}", $par);
    }

    private function enregistrer(Sejour $s, array $constantes, Utilisateur $par): Constante
    {
        return $s->constantes()->create($constantes + ['utilisateur_id' => $par->id, 'date' => now(), 'score' => Score::news2($constantes)]);
    }

    private function prescriptionActive(Prescription $prescription): Prescription
    {
        $p = Prescription::lockForUpdate()->with('sejour')->findOrFail($prescription->id);
        if ($p->statut !== 'EN_COURS' || $p->sejour->etape === 'SORTI') {
            throw new ActionRefusee("Cette prescription n'est plus active.");
        }

        return $p;
    }

    /** L'allergie du patient que ce texte réveille, ou null. */
    private function allergie(?string $allergies, string $texte): ?string
    {
        $texte = Str::lower(Str::ascii($texte));
        foreach (array_filter(array_map('trim', explode(',', $allergies ?? ''))) as $allergie) {
            $cle = Str::lower(Str::ascii($allergie));
            foreach (config('litgds.allergies')[$cle] ?? [$cle] as $mot) {
                if (str_contains($texte, $mot)) {
                    return $allergie;
                }
            }
        }

        return null;
    }

    /** Relit le séjour sous verrou et vérifie son étape avant d'agir. */
    private function avec(Sejour $sejour, array $etapes, callable $action): void
    {
        DB::transaction(function () use ($sejour, $etapes, $action) {
            $s = Sejour::lockForUpdate()->with('patient')->findOrFail($sejour->id);
            if (! in_array($s->etape, $etapes, true)) {
                throw new ActionRefusee("Cette action n'est pas possible à cette étape du parcours.");
            }
            $action($s);
        }, 3);
    }
}
