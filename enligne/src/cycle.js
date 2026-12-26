/* Le cycle du lit et le plan d'afflux : voir app/Services/CycleDuLit.php et AffluxController.php. */
import { Memoire } from './memoire.js';
import { NOMS, SUIVANTS, Refus, classer, maintenant } from './regles.js';

const OUVERTES = ['EN_ATTENTE', 'VALIDEE'];

export class Cycle extends Memoire {
  passer(lit, cible) {
    if (!SUIVANTS[lit.etat].includes(cible)) throw new Refus(`Le lit ${lit.code} est « ${NOMS[lit.etat]} » : action impossible.`);
    this.ecrire('lits', lit, { etat: cible, derniere_maj: maintenant() });
  }

  // ---- Demandes et propositions ----
  propositionsDe(a) { return this.tous('propositions').filter((p) => p.admission_id === a.id); }
  expirer(a, statuts = ['PROPOSEE']) { for (const p of this.propositionsDe(a)) if (statuts.includes(p.statut)) this.ecrire('propositions', p, { statut: 'EXPIREE' }); }
  calculer(a) {
    this.expirer(a);
    const refuses = this.propositionsDe(a).filter((p) => p.statut === 'REFUSEE').map((p) => p.lit_id);
    return classer(a, this.tous('lits'), this.m.services).filter((c) => !refuses.includes(c.lit.id)).slice(0, 3)
      .map((c, i) => this.ecrire('propositions', { admission_id: a.id, lit_id: c.lit.id, score: c.score, rang: i + 1, criteres: c.criteres, statut: 'PROPOSEE', date_proposition: maintenant(), valideur_id: null, date_decision: null }));
  }
  proposer(a) {
    if (!this.calculer(a).length) this.noter('SANS_LIT', 'Admission', a, `Aucun lit prêt pour la demande n° ${a.id}, ${this.m.services.get(a.service_id).nom}`, null, a.sejour_id);
  }
  enAttente() { return this.tous('admissions').filter((a) => a.statut === 'EN_ATTENTE').sort((a, b) => a.date_demande.localeCompare(b.date_demande)); }
  relancerTout() { for (const a of this.enAttente()) this.calculer(a); }
  /** Ce lit n'est plus libre : les demandes qui l'espéraient reçoivent de nouvelles propositions. */
  reproposer(litId) { for (const a of this.enAttente()) if (this.propositionsDe(a).some((p) => p.lit_id === litId && p.statut === 'PROPOSEE')) this.proposer(a); }

  demander(d, u) {
    const a = this.ecrire('admissions', { type: 'ENTREE', motif: null, ...d, statut: 'EN_ATTENTE', date_demande: maintenant(), utilisateur_id: u.id });
    this.noter('DEMANDE', 'Admission', a, `${a.type === 'TRANSFERT' ? 'Transfert demandé' : 'Admission demandée'} n° ${a.id}, ${this.m.services.get(a.service_id).nom}`, u, a.sejour_id);
    this.proposer(a);
    return a;
  }
  valider(id, u) {
    const litId = this.trouver('propositions', id).lit_id;
    let demande;
    try {
      demande = this.atomique(() => {
        const p = this.trouver('propositions', id), a = this.trouver('admissions', p.admission_id), lit = this.trouver('lits', p.lit_id);
        if (a.statut !== 'EN_ATTENTE' || p.statut !== 'PROPOSEE') throw new Refus('Cette proposition a déjà été traitée.');
        if (lit.etat !== 'DISPONIBLE') throw new Refus(`Le lit ${lit.code} vient d'être pris. Relancez l'agent pour un autre lit.`);
        this.passer(lit, 'RESERVE');
        this.ecrire('propositions', p, { statut: 'VALIDEE', valideur_id: u.id, date_decision: maintenant() });
        this.expirer(a);
        this.ecrire('admissions', a, { statut: 'VALIDEE' });
        this.noter('RESERVATION', 'Lit', lit, `${lit.code} réservé pour la demande n° ${a.id}`, u, a.sejour_id);
        return a;
      });
    } catch (e) {
      const lit = this.trouver('lits', litId);
      if (e instanceof Refus && lit.etat !== 'DISPONIBLE') this.noter('REFUS_DOUBLE', 'Lit', lit, `${lit.code} : double attribution refusée`, u);
      throw e;
    }
    this.reproposer(litId);
    return demande;
  }
  refuser(p, u) {
    const a = this.trouver('admissions', p.admission_id), lit = this.trouver('lits', p.lit_id);
    if (a.statut !== 'EN_ATTENTE' || p.statut !== 'PROPOSEE') throw new Refus('Cette proposition a déjà été traitée.');
    this.ecrire('propositions', p, { statut: 'REFUSEE', valideur_id: u.id, date_decision: maintenant() });
    this.noter('PROPOSITION_REFUSEE', 'Lit', lit, `${lit.code} refusé pour la demande n° ${a.id}`, u, a.sejour_id);
    this.proposer(a);
    return a;
  }
  relancer(a, u) {
    if (a.statut !== 'EN_ATTENTE') throw new Refus('Cette demande a déjà un lit.');
    this.expirer(a, ['PROPOSEE', 'REFUSEE']);
    this.noter('RECHERCHE', 'Admission', a, `Demande n° ${a.id} : ${this.calculer(a).length} lit(s) proposé(s)`, u, a.sejour_id);
    return a;
  }
  annuler(a, u, raison = '') {
    if (a.statut !== 'EN_ATTENTE') throw new Refus("Libérez d'abord le lit réservé pour cette demande.");
    this.expirer(a);
    this.ecrire('admissions', a, { statut: 'ANNULEE' });
    this.noter('ANNULATION', 'Admission', a, `Demande n° ${a.id} annulée${raison}`, u, a.sejour_id);
    if (a.type === 'ENTREE') this.ecrire('sejours', this.trouver('sejours', a.sejour_id), { etape: 'TRIE' });   // le médecin décide de nouveau
    return a;
  }

  // ---- Le patient et son lit ----
  reservation(litId) {
    const p = this.tous('propositions').find((x) => x.lit_id === litId && x.statut === 'VALIDEE' && this.m.admissions.get(x.admission_id).statut === 'VALIDEE');
    return p && { p, a: this.m.admissions.get(p.admission_id) };
  }
  reservee(lit) {
    const r = this.reservation(lit.id);
    if (!r) throw new Refus("Ce lit n'est réservé pour personne.");
    return r;
  }
  occupationDe(litId) { return this.tous('occupations').find((o) => o.lit_id === litId && !o.date_sortie); }
  occupee(lit) {
    const o = this.occupationDe(lit.id);
    if (!o) throw new Refus(`Aucun patient dans le lit ${lit.code}.`);
    return o;
  }
  transfertsOuverts(o) {
    const patient = this.m.admissions.get(o.admission_id).patient_id;
    return this.tous('admissions').filter((a) => a.patient_id === patient && OUVERTES.includes(a.statut));
  }
  installer(lit, prevue, u) {
    const { p, a } = this.reservee(lit), sejour = this.trouver('sejours', a.sejour_id);
    const ancienne = a.type === 'TRANSFERT' && this.tous('occupations').find((o) => !o.date_sortie && this.m.admissions.get(o.admission_id).patient_id === a.patient_id);
    this.passer(lit, 'OCCUPE');
    this.ecrire('occupations', { admission_id: a.id, lit_id: lit.id, proposition_id: p.id, date_entree: maintenant(), sortie_prevue: prevue ?? null, date_sortie: null });
    this.ecrire('admissions', a, { statut: 'PLACEE' });
    this.noter('INSTALLATION', 'Lit', lit, `Patient installé en ${lit.code}`, u, a.sejour_id);
    if (sejour.etape === 'LIT_DEMANDE') this.ecrire('sejours', sejour, { etape: 'HOSPITALISE', date_installation: maintenant() });
    if (ancienne) this.liberer(this.trouver('lits', ancienne.lit_id), ancienne, u, `transfert vers ${lit.code}`);
  }
  annulerReservation(lit, u) {
    const { p, a } = this.reservee(lit);
    this.passer(lit, 'DISPONIBLE');
    this.ecrire('propositions', p, { statut: 'EXPIREE' });
    this.ecrire('admissions', a, { statut: 'EN_ATTENTE' });
    this.noter('RESERVATION_ANNULEE', 'Lit', lit, `Réservation de ${lit.code} annulée`, u, a.sejour_id);
    this.proposer(a);
  }
  /** Appelée au départ du patient. */
  sortie(lit, u) {
    const o = this.occupee(lit);
    for (const t of this.transfertsOuverts(o)) {
      if (t.statut === 'VALIDEE') throw new Refus('Un transfert est validé pour ce patient. Installez-le ou annulez la réservation.');
      this.annuler(t, u, ' : patient sorti');
    }
    this.liberer(lit, o, u, 'sortie du patient');
  }
  liberer(lit, o, u, raison) {
    const a = this.trouver('admissions', o.admission_id);
    this.passer(lit, 'A_NETTOYER');
    this.ecrire('occupations', o, { date_sortie: maintenant() });
    this.ecrire('admissions', a, { statut: 'TERMINEE' });
    this.tacheNeuve(lit, o.id);
    this.noter('SORTIE', 'Lit', lit, `${lit.code} à nettoyer : ${raison}`, u, a.sejour_id);
  }
  transferer(lit, d, u) {
    const o = this.occupee(lit), a = this.trouver('admissions', o.admission_id);
    if (this.trouver('sejours', a.sejour_id).etape === 'SORTIE_DECIDEE') throw new Refus('La sortie de ce patient est déjà décidée.');
    if (this.transfertsOuverts(o).length) throw new Refus('Un transfert est déjà demandé pour ce patient.');
    return this.demander({ ...d, type: 'TRANSFERT', patient_id: a.patient_id, sejour_id: a.sejour_id }, u);
  }

  // ---- Entretien et pannes ----
  tacheNeuve(lit, occupation = null) { this.ecrire('taches', { lit_id: lit.id, occupation_id: occupation, agent_id: null, statut: 'A_FAIRE', date_creation: maintenant(), date_debut: null, date_fin: null }); }
  tacheDe(lit) { return this.tous('taches').find((t) => t.lit_id === lit.id && t.statut !== 'TERMINEE'); }
  nettoyer(lit, debut, u) {
    this.passer(lit, debut ? 'EN_NETTOYAGE' : 'DISPONIBLE');
    this.ecrire('taches', this.tacheDe(lit), debut ? { statut: 'EN_COURS', date_debut: maintenant(), agent_id: u.id } : { statut: 'TERMINEE', date_fin: maintenant() });
    this.noter(debut ? 'NETTOYAGE_DEBUT' : 'NETTOYAGE_FIN', 'Lit', lit, debut ? `Nettoyage de ${lit.code} commencé` : `${lit.code} propre et disponible`, u);
    if (debut) return;
    // Le lit prêt est comparé à toutes les demandes en attente. S'il devient le meilleur choix, l'équipe est prévenue.
    for (const a of this.enAttente()) if (this.calculer(a)[0]?.lit_id === lit.id) this.noter('LIT_PRET', 'Admission', a, `${lit.code} est prêt pour la demande n° ${a.id}`, u, a.sejour_id);
  }
  panneDe(lit) { return this.tous('pannes').find((p) => p.lit_id === lit.id && !p.date_fin); }
  declarerPanne(lit, motif, u) {
    this.passer(lit, 'HORS_SERVICE');
    this.ecrire('pannes', { lit_id: lit.id, utilisateur_id: u.id, motif, date_debut: maintenant(), date_fin: null });
    this.noter('PANNE', 'Lit', lit, `${lit.code} hors service : ${motif}`, u);
    this.reproposer(lit.id);
  }
  terminerPanne(lit, u) {
    this.passer(lit, 'A_NETTOYER');
    this.ecrire('pannes', this.panneDe(lit), { date_fin: maintenant() });
    if (!this.tacheDe(lit)) this.tacheNeuve(lit);
    this.noter('PANNE_FIN', 'Lit', lit, `${lit.code} réparé, à nettoyer`, u);
  }

  // ---- Plan d'afflux massif ----
  basculerAfflux(ouvrir, motif, u) {
    const zone = this.tous('services').find((s) => s.lettre === 'X'), lits = this.tous('lits').filter((l) => l.service_id === zone.id);
    if (zone.ouvert === ouvrir) throw new Refus(ouvrir ? "Le plan d'afflux est déjà déclenché." : "Le plan d'afflux n'est pas déclenché.");
    if (ouvrir) {
      this.ecrire('services', zone, { ouvert: true, ouvert_depuis: maintenant(), ouvert_motif: motif });
      for (const l of lits) if (l.etat === 'DISPONIBLE') this.ecrire('lits', l, { derniere_maj: maintenant() });
      this.noter('AFFLUX_OUVERT', 'Service', zone, `Plan d'afflux déclenché : ${motif}. ${zone.capacite} lits de plus`, u);
    } else {
      if (lits.some((l) => l.etat !== 'DISPONIBLE')) throw new Refus("La zone d'afflux n'est pas vide. Transférez ses patients et nettoyez ses lits d'abord.");
      this.ecrire('services', zone, { ouvert: false, ouvert_depuis: null, ouvert_motif: null });
      this.noter('AFFLUX_FERME', 'Service', zone, "Fin du plan d'afflux", u);
    }
    this.relancerTout();
    return { ouvert: ouvrir };
  }
}
