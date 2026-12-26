/*
 * Le parcours du patient, de l'arrivée au départ : voir app/Services/ParcoursPatient.php.
 * ARRIVE → TRIE → LIT_DEMANDE → HOSPITALISE → SORTIE_DECIDEE → SORTI
 */
import { Cycle } from './cycle.js';
import { REGLAGES, Refus, allergie, maintenant, news2, nomComplet } from './regles.js';

const PRESENT = ['ARRIVE', 'TRIE', 'LIT_DEMANDE', 'HOSPITALISE', 'SORTIE_DECIDEE'];
const dans = (heures) => new Date(Date.now() + heures * 36e5).toISOString();
const VIDE = { tri_niveau: null, diagnostic: null, medecin_id: null, date_tri: null, date_decision: null, date_installation: null, date_sortie_decidee: null, date_sortie: null,
  sortie_mode: null, sortie_compte_rendu: null, sortie_ordonnance: null, sortie_consignes: null, sortie_rendez_vous: null, code_famille: null };

export class Parcours extends Cycle {
  litDuSejour(s) {
    const demandes = new Set(this.tous('admissions').filter((a) => a.sejour_id === s.id).map((a) => a.id));
    return this.tous('occupations').find((o) => !o.date_sortie && demandes.has(o.admission_id)) ?? null;
  }
  demandeOuverte(s) { return this.tous('admissions').find((a) => a.sejour_id === s.id && ['EN_ATTENTE', 'VALIDEE'].includes(a.statut)); }
  etapes(s, permises) { if (!permises.includes(s.etape)) throw new Refus("Cette action n'est pas possible à cette étape du parcours."); }

  arriver(patientId, identite, sejour, demande, u) {
    let p = patientId && this.trouver('patients', patientId);
    if (p && this.tous('sejours').some((s) => s.patient_id === p.id && s.etape !== 'SORTI')) throw new Refus(`${nomComplet(p)} a déjà un séjour en cours.`);
    if (!p) { p = this.ecrire('patients', { ...identite }); this.ecrire('patients', p, { ipp: String(p.id).padStart(7, '0') }); }
    const s = this.ecrire('sejours', { ...VIDE, ...sejour, patient_id: p.id, date_arrivee: maintenant(), etape: 'ARRIVE' });
    this.ecrire('sejours', s, { numero: `${String(new Date().getFullYear()).slice(2)}${String(s.id).padStart(6, '0')}` });
    this.noter('ARRIVEE', 'Sejour', s, `Arrivée enregistrée, dossier ${s.numero}`, u);
    if (demande) {
      this.ecrire('sejours', s, { etape: 'LIT_DEMANDE', date_decision: maintenant() });
      this.demander({ ...demande, patient_id: p.id, sejour_id: s.id, motif: s.motif }, u);
    }
    return s;
  }
  releve(s, c, u) { return this.ecrire('constantes', { ...c, sejour_id: s.id, utilisateur_id: u.id, date: maintenant(), score: news2(c) }); }
  derniereConstante(s) { return this.tous('constantes').findLast((c) => c.sejour_id === s.id); }
  trier(s, niveau, constantes, u) {
    this.etapes(s, ['ARRIVE']);
    this.ecrire('sejours', s, { etape: 'TRIE', tri_niveau: niveau, date_tri: maintenant() });
    this.releve(s, constantes, u);
    this.noter('TRI', 'Sejour', s, `Tri de niveau ${niveau}, dossier ${s.numero}`, u);
  }
  surveiller(s, constantes, u) {
    this.etapes(s, PRESENT.slice(1));
    const seuil = REGLAGES.seuils.score, avant = this.derniereConstante(s)?.score ?? 0, { score } = this.releve(s, constantes, u);
    this.noter('CONSTANTES', 'Sejour', s, `Constantes relevées, dossier ${s.numero}`, u);
    if (score >= seuil && avant < seuil) {
      const o = this.litDuSejour(s);
      this.noter('AGGRAVATION', 'Sejour', s, `Score de gravité ${score}, dossier ${s.numero} (${o ? this.m.lits.get(o.lit_id).code : 'urgences'})`, u);
    }
  }
  hospitaliser(s, diagnostic, demande, u) {
    this.etapes(s, ['TRIE']);
    this.ecrire('sejours', s, { etape: 'LIT_DEMANDE', diagnostic, medecin_id: u.id, date_decision: maintenant() });
    this.noter('HOSPITALISATION', 'Sejour', s, `Hospitalisation décidée, dossier ${s.numero}`, u);
    this.demander({ ...demande, patient_id: s.patient_id, sejour_id: s.id, motif: s.motif }, u);
  }
  deciderSortie(s, sortie, u) {
    this.etapes(s, ['TRIE', 'HOSPITALISE']);
    if (this.demandeOuverte(s)) throw new Refus("Une demande de transfert est ouverte pour ce patient. Annulez-la d'abord.");
    this.ecrire('sejours', s, { ...sortie, etape: 'SORTIE_DECIDEE', date_sortie_decidee: maintenant(), medecin_id: u.id });
    const o = this.litDuSejour(s);
    if (o) this.ecrire('occupations', o, { sortie_prevue: dans(2) });     // le temps de préparer le départ
    this.noter('SORTIE_DECIDEE', 'Sejour', s, `Sortie décidée, dossier ${s.numero}`, u);
  }
  annulerSortie(s, u) {
    this.etapes(s, ['SORTIE_DECIDEE']);
    const o = this.litDuSejour(s);
    this.ecrire('sejours', s, { etape: o ? 'HOSPITALISE' : 'TRIE', date_sortie_decidee: null, sortie_mode: null });
    if (o) this.ecrire('occupations', o, { sortie_prevue: dans(24) });
    this.noter('SORTIE_ANNULEE', 'Sejour', s, `Décision de sortie annulée, dossier ${s.numero}`, u);
  }
  partir(s, u) {
    this.etapes(s, ['SORTIE_DECIDEE']);
    const o = this.litDuSejour(s);
    if (o) this.sortie(this.trouver('lits', o.lit_id), u);
    for (const t of this.transportsDe(s)) if (['DEMANDE', 'EN_COURS'].includes(t.statut)) this.ecrire('transports', t, { statut: 'TERMINE', date_fin: maintenant() });
    this.ecrire('sejours', s, { etape: 'SORTI', date_sortie: maintenant(), code_famille: null });
    this.noter('DEPART', 'Sejour', s, `Départ enregistré, dossier ${s.numero}`, u);
  }

  // ---- Soins ----
  prescrire(s, d, confirme, u) {
    this.etapes(s, ['TRIE', 'LIT_DEMANDE', 'HOSPITALISE']);
    const a = !confirme && d.type !== 'SOIN' && allergie(this.trouver('patients', s.patient_id).allergies, `${d.libelle} ${d.detail ?? ''}`);
    if (a) throw new Refus(`Allergie notée au dossier : ${a}. Vérifiez la prescription.`, 422);
    this.ecrire('prescriptions', { ...d, sejour_id: s.id, utilisateur_id: u.id, date: maintenant(), statut: 'EN_COURS' });
    this.noter('PRESCRIPTION', 'Sejour', s, `Nouvelle prescription, dossier ${s.numero}${confirme ? ' (allergie confirmée)' : ''}`, u);
  }
  active(p) {
    const s = this.trouver('sejours', p.sejour_id);
    if (p.statut !== 'EN_COURS' || s.etape === 'SORTI') throw new Refus("Cette prescription n'est plus active.");
    return s;
  }
  /** Un médicament peut être donné plusieurs fois ; un examen ou un soin n'est fait qu'une fois. */
  realiser(p, resultat, u) {
    const s = this.active(p), examen = p.type === 'EXAMEN';
    this.ecrire('soins', { prescription_id: p.id, utilisateur_id: u.id, date: maintenant(), resultat });
    if (p.type !== 'MEDICAMENT') this.ecrire('prescriptions', p, { statut: 'TERMINEE' });
    this.noter(examen ? 'RESULTAT' : 'SOIN', 'Sejour', s, `${examen ? "Résultat d'examen saisi" : 'Soin réalisé'}, dossier ${s.numero}`, u);
    return s;
  }
  arreter(p, u) {
    const s = this.active(p);
    this.ecrire('prescriptions', p, { statut: 'ARRETEE' });
    this.noter('PRESCRIPTION_ARRETEE', 'Sejour', s, `Prescription arrêtée, dossier ${s.numero}`, u);
    return s;
  }
  observer(s, texte, u) {
    this.etapes(s, PRESENT.slice(1));
    this.ecrire('notes', { sejour_id: s.id, utilisateur_id: u.id, date: maintenant(), texte });
    this.noter('NOTE', 'Sejour', s, `Observation ajoutée, dossier ${s.numero}`, u);
  }

  // ---- Transports ----
  transportsDe(s) { return this.tous('transports').filter((t) => t.sejour_id === s.id).reverse(); }
  demanderTransport(s, d, u) {
    this.etapes(s, PRESENT);
    if (this.transportsDe(s).some((t) => ['DEMANDE', 'EN_COURS'].includes(t.statut))) throw new Refus('Un transport est déjà demandé pour ce patient.');
    const o = this.litDuSejour(s), depart = o ? `Lit ${this.m.lits.get(o.lit_id).code}` : 'Accueil des urgences';
    const t = this.ecrire('transports', { ...d, sejour_id: s.id, depart, statut: 'DEMANDE', demandeur_id: u.id, brancardier_id: null, date_demande: maintenant(), date_debut: null, date_fin: null });
    this.noter('TRANSPORT_DEMANDE', 'Sejour', s, `Transport demandé : ${depart} vers ${d.destination}`, u);
    return t;
  }
  avancerTransport(t, cible, u) {
    const [permis, type, texte] = { EN_COURS: [['DEMANDE'], 'TRANSPORT_DEBUT', 'Transport commencé'], TERMINE: [['EN_COURS'], 'TRANSPORT_FIN', 'Patient arrivé'], ANNULE: [['DEMANDE', 'EN_COURS'], 'TRANSPORT_ANNULE', 'Transport annulé'] }[cible];
    if (!permis.includes(t.statut)) throw new Refus('Cette course a déjà changé. La liste est à jour.');
    this.ecrire('transports', t, { statut: cible, ...(cible === 'EN_COURS' ? { date_debut: maintenant(), brancardier_id: u.id } : { date_fin: maintenant() }) });
    this.noter(type, 'Sejour', this.trouver('sejours', t.sejour_id), `${texte} : ${t.depart} vers ${t.destination}`, u);
    return t;
  }

  // ---- Espace famille ----
  ouvrirFamille(s, u) {
    this.etapes(s, PRESENT);
    const lettres = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';            // sans lettres ni chiffres qui se confondent
    let code = '';
    while (code.length < 8) { const [x] = crypto.getRandomValues(new Uint8Array(1)); if (x < 248) code += lettres[x % 31]; }
    this.ecrire('sejours', s, { code_famille: code });
    this.noter('FAMILLE', 'Sejour', s, `Code famille créé, dossier ${s.numero}`, u);
  }
  fermerFamille(s, u) {
    this.ecrire('sejours', s, { code_famille: null });
    this.noter('FAMILLE', 'Sejour', s, `Code famille retiré, dossier ${s.numero}`, u);
  }
}
