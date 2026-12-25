<?php

namespace App\Services;

use App\Enums\EtatLit;
use App\Exceptions\ActionRefusee;
use App\Models\Admission;
use App\Models\JournalEvenement;
use App\Models\Lit;
use App\Models\Occupation;
use App\Models\Proposition;
use App\Models\TacheNettoyage;
use App\Models\Utilisateur;
use Illuminate\Support\Facades\DB;

/**
 * Toutes les actions qui changent l'état d'un lit passent par cette classe.
 *
 * Chaque action ouvre une transaction, verrouille la ligne du lit (SELECT ... FOR UPDATE),
 * vérifie que le passage est permis, puis écrit l'état, les données liées et le journal.
 * Deux personnes ne peuvent donc pas attribuer le même lit.
 */
class CycleDuLit
{
    public function __construct(private AgentProposition $agent) {}

    public function demander(array $donnees, Utilisateur $par): Admission
    {
        return $this->atomique(function () use ($donnees, $par) {
            $admission = Admission::create($donnees + [
                'statut' => 'EN_ATTENTE', 'date_demande' => now(), 'utilisateur_id' => $par->id,
            ]);
            $admission->load('service', 'patient');
            $quoi = $admission->type === 'TRANSFERT' ? 'Transfert demandé' : 'Admission demandée';
            JournalEvenement::noter('DEMANDE', $admission, "$quoi n° {$admission->id}, {$admission->service->nom}", $par);
            $this->agent->proposer($admission);

            return $admission;
        });
    }

    public function valider(Proposition $proposition, Utilisateur $par): void
    {
        try {
            $this->atomique(function () use ($proposition, $par) {
                $admission = Admission::lockForUpdate()->findOrFail($proposition->admission_id);
                $lit = $this->verrouiller($proposition->lit_id);
                $proposition = Proposition::lockForUpdate()->findOrFail($proposition->id);

                if ($admission->statut !== 'EN_ATTENTE' || $proposition->statut !== 'PROPOSEE') {
                    throw new ActionRefusee('Cette proposition a déjà été traitée.');
                }
                if ($lit->etat !== EtatLit::Disponible) {
                    throw new ActionRefusee("Le lit {$lit->code} vient d'être pris. Relancez l'agent pour un autre lit.");
                }

                $this->passer($lit, EtatLit::Reserve);
                $proposition->update(['statut' => 'VALIDEE', 'valideur_id' => $par->id, 'date_decision' => now()]);
                $admission->propositions()->where('statut', 'PROPOSEE')->update(['statut' => 'EXPIREE']);
                $admission->update(['statut' => 'VALIDEE']);
                JournalEvenement::noter('RESERVATION', $lit, "{$lit->code} réservé pour la demande n° {$admission->id}", $par);
            });
        } catch (ActionRefusee $e) {
            // La transaction est annulée ; le refus, lui, reste écrit dans le journal.
            $lit = $proposition->lit()->first();
            if ($lit->etat !== EtatLit::Disponible) {
                JournalEvenement::noter('REFUS_DOUBLE', $lit, "{$lit->code} : double attribution refusée", $par);
            }
            throw $e;
        }

        // Ce lit n'est plus libre : les autres demandes qui l'espéraient reçoivent de nouvelles propositions.
        Admission::where('statut', 'EN_ATTENTE')->with('service')
            ->whereHas('propositions', fn ($q) => $q->where('statut', 'PROPOSEE')->where('lit_id', $proposition->lit_id))
            ->get()->each(fn ($a) => $this->agent->proposer($a));
    }

    public function refuser(Proposition $proposition, Utilisateur $par): void
    {
        $this->atomique(function () use ($proposition, $par) {
            $admission = Admission::lockForUpdate()->findOrFail($proposition->admission_id);
            $proposition->refresh();
            if ($admission->statut !== 'EN_ATTENTE' || $proposition->statut !== 'PROPOSEE') {
                throw new ActionRefusee('Cette proposition a déjà été traitée.');
            }
            $proposition->update(['statut' => 'REFUSEE', 'valideur_id' => $par->id, 'date_decision' => now()]);
            $lit = $proposition->lit;
            JournalEvenement::noter('PROPOSITION_REFUSEE', $lit, "{$lit->code} refusé pour la demande n° {$admission->id}", $par);
            $this->agent->proposer($admission);
        });
    }

    public function recalculer(Admission $admission, Utilisateur $par): void
    {
        $this->atomique(function () use ($admission, $par) {
            $admission = Admission::lockForUpdate()->findOrFail($admission->id);
            if ($admission->statut !== 'EN_ATTENTE') {
                throw new ActionRefusee('Cette demande a déjà un lit.');
            }
            // Une nouvelle recherche redonne leur chance aux lits refusés.
            $admission->propositions()->where('statut', 'REFUSEE')->update(['statut' => 'EXPIREE']);
            $n = $this->agent->proposer($admission)->count();
            JournalEvenement::noter('RECHERCHE', $admission, "Demande n° {$admission->id} : $n lit(s) proposé(s)", $par);
        });
    }

    public function annuler(Admission $admission, Utilisateur $par): void
    {
        $this->atomique(function () use ($admission, $par) {
            $admission = Admission::lockForUpdate()->findOrFail($admission->id);
            if ($admission->statut !== 'EN_ATTENTE') {
                throw new ActionRefusee("Libérez d'abord le lit réservé pour cette demande.");
            }
            $admission->propositions()->where('statut', 'PROPOSEE')->update(['statut' => 'EXPIREE']);
            $admission->update(['statut' => 'ANNULEE']);
            JournalEvenement::noter('ANNULATION', $admission, "Demande n° {$admission->id} annulée", $par);
        });
    }

    /** Le patient arrive : RESERVE → OCCUPE. Lors d'un transfert, l'ancien lit part au nettoyage. */
    public function installer(Lit $lit, ?string $sortiePrevue, Utilisateur $par): void
    {
        $this->atomique(function () use ($lit, $sortiePrevue, $par) {
            [$admission, $proposition] = $this->demandeReservee($lit->id);

            // Verrous toujours pris dans l'ordre des identifiants, pour éviter les interblocages.
            $ancienne = $admission->type === 'TRANSFERT' ? $this->occupationDuPatient($admission->patient_id) : null;
            $verrous = collect([$lit->id, $ancienne?->lit_id])->filter()->sort()
                ->mapWithKeys(fn ($id) => [$id => $this->verrouiller($id)]);
            $lit = $verrous[$lit->id];

            $this->passer($lit, EtatLit::Occupe);
            Occupation::create([
                'admission_id' => $admission->id, 'lit_id' => $lit->id, 'proposition_id' => $proposition->id,
                'date_entree' => now(), 'sortie_prevue' => $sortiePrevue,
            ]);
            $admission->update(['statut' => 'PLACEE']);
            JournalEvenement::noter('INSTALLATION', $lit, "Patient installé en {$lit->code}", $par);

            if ($ancienne) {
                $this->liberer($verrous[$ancienne->lit_id], $ancienne, $par, "transfert vers {$lit->code}");
            }
        });
    }

    /** Le patient réservé ne viendra pas dans ce lit : RESERVE → DISPONIBLE, la demande repart en attente. */
    public function annulerReservation(Lit $lit, Utilisateur $par): void
    {
        $this->atomique(function () use ($lit, $par) {
            [$admission, $proposition] = $this->demandeReservee($lit->id);
            $lit = $this->verrouiller($lit->id);
            $this->passer($lit, EtatLit::Disponible);
            $proposition->update(['statut' => 'EXPIREE']);
            $admission->update(['statut' => 'EN_ATTENTE']);
            JournalEvenement::noter('RESERVATION_ANNULEE', $lit, "Réservation de {$lit->code} annulée", $par);
            $this->agent->proposer($admission);
        });
    }

    /** Le patient quitte l'hôpital : OCCUPE → A_NETTOYER, avec une tâche d'entretien. */
    public function sortie(Lit $lit, Utilisateur $par): void
    {
        $this->atomique(function () use ($lit, $par) {
            $lit = $this->verrouiller($lit->id);
            $occupation = $lit->occupationEnCours()->with('admission')->first()
                ?? throw new ActionRefusee("Aucun patient dans le lit {$lit->code}.");

            // Un transfert encore ouvert n'a plus de sens : on libère aussi le lit qui l'attendait.
            $transferts = Admission::lockForUpdate()->where('patient_id', $occupation->admission->patient_id)
                ->whereIn('statut', ['EN_ATTENTE', 'VALIDEE'])->get();
            foreach ($transferts as $t) {
                if ($t->statut === 'VALIDEE') {
                    throw new ActionRefusee('Un transfert est validé pour ce patient. Installez-le ou annulez la réservation.');
                }
                $t->propositions()->where('statut', 'PROPOSEE')->update(['statut' => 'EXPIREE']);
                $t->update(['statut' => 'ANNULEE']);
                JournalEvenement::noter('ANNULATION', $t, "Demande n° {$t->id} annulée : patient sorti", $par);
            }

            $this->liberer($lit, $occupation, $par, 'sortie du patient');
        });
    }

    public function transferer(Lit $lit, array $donnees, Utilisateur $par): Admission
    {
        return $this->atomique(function () use ($lit, $donnees, $par) {
            $lit = $this->verrouiller($lit->id);
            $occupation = $lit->occupationEnCours()->with('admission')->first()
                ?? throw new ActionRefusee("Aucun patient dans le lit {$lit->code}.");
            $patient = $occupation->admission->patient_id;
            if (Admission::where('patient_id', $patient)->whereIn('statut', ['EN_ATTENTE', 'VALIDEE'])->exists()) {
                throw new ActionRefusee('Un transfert est déjà demandé pour ce patient.');
            }

            return $this->demander($donnees + ['type' => 'TRANSFERT', 'patient_id' => $patient], $par);
        });
    }

    public function commencerNettoyage(Lit $lit, Utilisateur $par): void
    {
        $this->atomique(function () use ($lit, $par) {
            $lit = $this->verrouiller($lit->id);
            $this->passer($lit, EtatLit::EnNettoyage);
            $this->tache($lit)->update(['statut' => 'EN_COURS', 'date_debut' => now(), 'agent_id' => $par->id]);
            JournalEvenement::noter('NETTOYAGE_DEBUT', $lit, "Nettoyage de {$lit->code} commencé", $par);
        });
    }

    public function terminerNettoyage(Lit $lit, Utilisateur $par): void
    {
        $this->atomique(function () use ($lit, $par) {
            $lit = $this->verrouiller($lit->id);
            $this->passer($lit, EtatLit::Disponible);
            $this->tache($lit)->update(['statut' => 'TERMINEE', 'date_fin' => now()]);
            JournalEvenement::noter('NETTOYAGE_FIN', $lit, "{$lit->code} propre et disponible", $par);
        });

        // Un lit vient de se libérer : les demandes restées sans proposition retentent leur chance.
        Admission::where('statut', 'EN_ATTENTE')->with('service')
            ->whereDoesntHave('propositions', fn ($q) => $q->where('statut', 'PROPOSEE'))
            ->get()->each(fn ($a) => $this->agent->proposer($a));
    }

    /** Transaction rejouée jusqu'à trois fois si MySQL signale un interblocage. */
    private function atomique(callable $action): mixed
    {
        return DB::transaction($action, 3);
    }

    private function verrouiller(int $id): Lit
    {
        return Lit::lockForUpdate()->findOrFail($id);
    }

    private function passer(Lit $lit, EtatLit $cible): void
    {
        if (! $lit->etat->peutDevenir($cible)) {
            throw new ActionRefusee("Le lit {$lit->code} est « {$lit->etat->libelle()} » : action impossible.");
        }
        $lit->update(['etat' => $cible, 'derniere_maj' => now()]);
    }

    private function liberer(Lit $lit, Occupation $occupation, Utilisateur $par, string $raison): void
    {
        $this->passer($lit, EtatLit::ANettoyer);
        $occupation->update(['date_sortie' => now()]);
        $occupation->admission->update(['statut' => 'TERMINEE']);
        TacheNettoyage::create(['lit_id' => $lit->id, 'occupation_id' => $occupation->id, 'statut' => 'A_FAIRE', 'date_creation' => now()]);
        JournalEvenement::noter('SORTIE', $lit, "{$lit->code} à nettoyer : $raison", $par);
    }

    /** @return array{Admission, Proposition} */
    private function demandeReservee(int $litId): array
    {
        $proposition = Lit::findOrFail($litId)->reservation()->first()
            ?? throw new ActionRefusee("Ce lit n'est réservé pour personne.");
        $admission = Admission::lockForUpdate()->findOrFail($proposition->admission_id);
        if ($admission->statut !== 'VALIDEE') {
            throw new ActionRefusee('Cette réservation a déjà été traitée.');
        }

        return [$admission, $proposition];
    }

    private function occupationDuPatient(int $patientId): ?Occupation
    {
        return Occupation::with('admission')->whereNull('date_sortie')
            ->whereHas('admission', fn ($q) => $q->where('patient_id', $patientId))->first();
    }

    private function tache(Lit $lit): TacheNettoyage
    {
        return $lit->tacheEnCours()->first() ?? throw new ActionRefusee("Aucune tâche d'entretien pour {$lit->code}.");
    }
}
