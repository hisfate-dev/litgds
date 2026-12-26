/* Ce que l'API renvoie : mêmes réponses que les contrôleurs de app/Http/Controllers/Api. Chacun n'y voit que ce que son métier permet. */
import { Parcours } from './parcours.js';
import { ETATS, HL7, REGLAGES, ROLES, alertes, maintenant, nomComplet, peut, prevision, sansAccent } from './regles.js';

const jour = (d) => d?.slice(0, 10) ?? null;
const MEDICALES = ['admission', 'tri', 'medecin', 'score'];
const choisir = (o, ...cles) => Object.fromEntries(cles.map((c) => [c, o[c] ?? null]));

function age(naissance) {
  if (!naissance) return null;
  const d = new Date();
  return d.getUTCFullYear() - Number(naissance.slice(0, 4)) - (d.toISOString().slice(5, 10) < naissance.slice(5) ? 1 : 0);
}

export class Lectures extends Parcours {
  nomDe(id) { const u = this.m.utilisateurs.get(id); return u ? nomComplet(u) : null; }
  patientDe(o) { return this.m.patients.get(o.patient_id); }
  vueJournal(e) { return { ...choisir(e, 'id', 'horodatage', 'entite', 'entite_id', 'sejour_id', 'description'), type: e.type_action, par: this.nomDe(e.utilisateur_id), role: ROLES[e.role] ?? null }; }
  vuePatient(p) { return { ...choisir(p, 'id', 'ipp', 'nom', 'prenom', 'sexe', 'cin'), date_naissance: jour(p.date_naissance), age: age(p.date_naissance) }; }

  // ---- Lits et demandes ----
  vueLit(l, u) {
    const o = this.occupationDe(l.id), a = o ? this.m.admissions.get(o.admission_id) : l.etat === 'RESERVE' ? this.reservation(l.id)?.a : null, nominatif = a && peut(u.role, 'dossier.lire');
    return { ...choisir(l, 'id', 'code', 'service_id', 'chambre', 'cote', 'rang', 'isolement', 'moniteur', 'etat'), depuis: l.derniere_maj,
      patient: nominatif ? nomComplet(this.patientDe(a)) : null, sejour_id: nominatif ? a.sejour_id : null, sortie_prevue: o?.sortie_prevue ?? null,
      agent: ['A_NETTOYER', 'EN_NETTOYAGE'].includes(l.etat) ? this.nomDe(this.tacheDe(l)?.agent_id) : null };
  }
  ficheLit(l, u) {
    return { ...this.vueLit(l, u), panne: this.panneDe(l)?.motif ?? null,
      historique: this.tous('journal').filter((e) => e.entite === 'Lit' && e.entite_id === l.id).slice(-12).reverse().map((e) => this.vueJournal(e)) };
  }
  vueDemande(a) {
    const p = this.patientDe(a);
    return { ...choisir(a, 'id', 'sejour_id', 'type', 'priorite', 'statut', 'motif', 'service_id', 'besoin_isolement', 'besoin_moniteur', 'date_demande'),
      service: this.m.services.get(a.service_id).nom, auteur: this.nomDe(a.utilisateur_id), patient: { nom: nomComplet(p), sexe: p.sexe, age: age(p.date_naissance), ipp: p.ipp },
      propositions: this.propositionsDe(a).filter((x) => ['PROPOSEE', 'VALIDEE'].includes(x.statut)).sort((x, y) => x.rang - y.rang).map((x) => {
        const l = this.m.lits.get(x.lit_id);
        return { ...choisir(x, 'id', 'rang', 'score', 'statut', 'criteres', 'lit_id'), lit: l.code, service: this.m.services.get(l.service_id).nom };
      }) };
  }
  ouvertes() {
    const s = ['EN_ATTENTE', 'VALIDEE'], p = ['URGENTE', 'HAUTE', 'NORMALE'];
    return this.tous('admissions').filter((a) => s.includes(a.statut)).sort((a, b) => s.indexOf(a.statut) - s.indexOf(b.statut) || p.indexOf(a.priorite) - p.indexOf(b.priorite) || a.date_demande.localeCompare(b.date_demande));
  }
  vueTransport(t) { return { ...choisir(t, 'id', 'sejour_id', 'depart', 'destination', 'moyen', 'urgent', 'statut', 'date_demande', 'date_debut', 'date_fin'), patient: nomComplet(this.patientDe(this.m.sejours.get(t.sejour_id))), brancardier: this.nomDe(t.brancardier_id) }; }

  // ---- L'hôpital en un coup d'œil ----
  dureeNettoyage() {
    const d = this.tous('taches').filter((t) => t.date_fin && Date.parse(t.date_fin) > Date.now() - 7 * 864e5).map((t) => (Date.parse(t.date_fin) - Date.parse(t.date_creation)) / 60000);
    return d.length ? Math.round(d.reduce((a, b) => a + b) / d.length) : 45;
  }
  /** Un séjour en cours, avec son lit, sa demande et son dernier relevé. */
  vueSejour(s, { lit, demande, constante }) {
    const p = this.patientDe(s), l = lit && this.m.lits.get(lit.lit_id);
    const depuis = { TRIE: s.date_tri, LIT_DEMANDE: s.date_decision, HOSPITALISE: s.date_installation, SORTIE_DECIDEE: s.date_sortie_decidee }[s.etape] ?? s.date_arrivee;
    return { ...choisir(s, 'id', 'numero', 'etape', 'voie', 'motif', 'date_arrivee'), patient: nomComplet(p), sexe: p.sexe, age: age(p.date_naissance), ipp: p.ipp, depuis,
      lit_id: l?.id ?? null, lit: l?.code ?? null, service: this.m.services.get(l?.service_id ?? demande?.service_id)?.nom ?? null, sortie_prevue: lit?.sortie_prevue ?? null,
      demande: demande?.id ?? null, demande_statut: demande?.statut ?? null, tri: s.tri_niveau, constante };
  }
  etat(depuis, u) {
    const version = Math.max(...this.m.journal.keys());
    if (depuis === version) return [204, null];
    const nominatif = peut(u.role, 'dossier.lire'), soins = peut(u.role, 'dossier.soins');
    const services = this.tous('services').filter((s) => s.ouvert), ouverts = new Set(services.map((s) => s.id));
    const lits = this.tous('lits').filter((l) => ouverts.has(l.service_id)).sort((a, b) => a.service_id - b.service_id || (a.cote === b.cote ? a.rang - b.rang : a.cote === 'haut' ? -1 : 1));
    const enCours = new Map(this.tous('occupations').filter((o) => !o.date_sortie).map((o) => [o.lit_id, o])), occupationDe = (id) => enCours.get(id);
    const compte = (g) => Object.fromEntries(ETATS.map((e) => [e, g.filter((l) => l.etat === e).length]));
    const demandes = this.ouvertes(), menage = this.dureeNettoyage(), journal = this.tous('journal').reverse();
    const litDe = new Map([...enCours.values()].map((o) => [this.m.admissions.get(o.admission_id).sejour_id, o])), demandeDe = new Map(demandes.map((a) => [a.sejour_id, a]));
    const constanteDe = new Map(this.tous('constantes').map((c) => [c.sejour_id, c]));
    const sejours = this.tous('sejours').filter((s) => s.etape !== 'SORTI').sort((a, b) => a.date_arrivee.localeCompare(b.date_arrivee))
      .map((s) => this.vueSejour(s, { lit: litDe.get(s.id), demande: demandeDe.get(s.id), constante: constanteDe.get(s.id) }));
    const vuesDemandes = demandes.map((a) => this.vueDemande(a)), afflux = services.find((s) => s.lettre === 'X');
    const annonces = REGLAGES.notifications[u.role] ?? [], hier = new Date(Date.now() - 864e5).toISOString(), recent = Date.now() - 12 * 36e5;
    return [200, {
      version, heure: maintenant(), afflux: afflux ? { depuis: afflux.ouvert_depuis, motif: afflux.ouvert_motif } : null, comptes: compte(lits), nettoyage_min: menage,
      services: services.map((s) => { const g = lits.filter((l) => l.service_id === s.id); return { ...choisir(s, 'id', 'nom', 'lettre', 'etage', 'capacite'), comptes: compte(g), prevision: prevision(g, occupationDe, menage) }; }),
      lits: lits.map((l) => this.vueLit(l, u)),
      sejours: nominatif ? sejours.map(({ constante, ...s }) => ({ ...s, score: soins ? constante?.score ?? null : null })) : [],
      admissions: nominatif ? vuesDemandes : [],
      transports: !nominatif && !peut(u.role, 'transport.faire') ? [] : this.tous('transports').filter((t) => ['DEMANDE', 'EN_COURS'].includes(t.statut) || (t.statut === 'TERMINE' && Date.parse(t.date_fin) > recent))
        .sort((a, b) => b.urgent - a.urgent || a.date_demande.localeCompare(b.date_demande)).map((t) => this.vueTransport(t)),
      alertes: alertes({ lits, services, demandes: vuesDemandes, sejours, occupationDe }).filter((a) => nominatif || !MEDICALES.includes(a.genre)),
      activite: journal.filter((e) => nominatif || ['Lit', 'Service'].includes(e.entite)).slice(0, 12).map((e) => this.vueJournal(e)),
      notifications: journal.filter((e) => annonces.includes(e.type_action) && e.utilisateur_id !== u.id && e.horodatage >= hier).slice(0, 20).map((e) => this.vueJournal(e)),
    }];
  }

  // ---- Patients et dossiers ----
  chercherPatients(q) {
    const s = sansAccent(q), enCours = new Set(this.tous('sejours').filter((x) => x.etape !== 'SORTI').map((x) => x.patient_id));
    return this.tous('patients').filter((p) => sansAccent(nomComplet(p)).includes(s) || p.ipp.endsWith(q) || (p.cin && sansAccent(p.cin) === s))
      .sort((a, b) => a.nom.localeCompare(b.nom) || a.prenom.localeCompare(b.prenom)).slice(0, 8).map((p) => ({ ...this.vuePatient(p), en_cours: enCours.has(p.id) }));
  }
  termines(q) {
    const s = sansAccent(q);
    return this.tous('sejours').filter((x) => x.etape === 'SORTI' && (!s || x.numero.includes(q) || sansAccent(nomComplet(this.patientDe(x))).includes(s) || this.patientDe(x).ipp.endsWith(q)))
      .sort((a, b) => b.date_sortie.localeCompare(a.date_sortie)).slice(0, 40).map((x) => ({ ...choisir(x, 'id', 'numero', 'motif', 'date_arrivee', 'date_sortie'), mode: x.sortie_mode, patient: nomComplet(this.patientDe(x)), ipp: this.patientDe(x).ipp,
        service: this.m.services.get(this.tous('admissions').findLast((a) => a.sejour_id === x.id)?.service_id)?.nom ?? null }));
  }
  dossier(s, u) {
    const p = this.patientDe(s), demandes = this.tous('admissions').filter((a) => a.sejour_id === s.id), ids = new Set(demandes.map((a) => a.id)), ouverte = this.demandeOuverte(s);
    const de = (type) => this.tous(type).filter((x) => x.sejour_id === s.id), signe = (x, ...cles) => ({ ...choisir(x, 'date', ...cles), par: this.nomDe(x.utilisateur_id) });
    const vue = {
      ...choisir(s, 'id', 'numero', 'etape', 'voie', 'arrivee_par', 'motif', 'code_famille', 'sortie_mode'),
      patient: { ...this.vuePatient(p), ...choisir(p, 'telephone', 'assurance', 'contact_nom', 'contact_telephone') },
      dates: { arrivee: s.date_arrivee, tri: s.date_tri, decision: s.date_decision, installation: s.date_installation, sortie_decidee: s.date_sortie_decidee, sortie: s.date_sortie,
        reservation: this.tous('propositions').filter((x) => ids.has(x.admission_id) && x.statut === 'VALIDEE').map((x) => x.date_decision).sort()[0] ?? null },
      lits: this.tous('occupations').filter((o) => ids.has(o.admission_id)).sort((a, b) => a.date_entree.localeCompare(b.date_entree)).map((o) => {
        const l = this.m.lits.get(o.lit_id);
        return { lit_id: l.id, code: l.code, service_id: l.service_id, service: this.m.services.get(l.service_id).nom, chambre: l.chambre, entree: o.date_entree, sortie: o.date_sortie, sortie_prevue: o.sortie_prevue };
      }),
      demande: ouverte ? this.vueDemande(ouverte) : null, transports: this.transportsDe(s).map((t) => this.vueTransport(t)),
      anterieurs: this.tous('sejours').filter((x) => x.patient_id === p.id && x.id !== s.id).reverse().slice(0, 10).map((x) => choisir(x, 'id', 'numero', 'motif', 'date_arrivee', 'date_sortie')),
      journal: de('journal').sort((a, b) => b.horodatage.localeCompare(a.horodatage) || b.id - a.id).slice(0, 200).map((e) => this.vueJournal(e)),
    };
    if (!peut(u.role, 'dossier.soins')) return vue;
    vue.patient.allergies = p.allergies ?? null;
    return { ...vue, tri_niveau: s.tri_niveau, diagnostic: s.diagnostic, medecin: this.nomDe(s.medecin_id),
      constantes: de('constantes').sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id).map((c) => signe(c, 'id', 'temperature', 'pouls', 'tension_sys', 'tension_dia', 'spo2', 'frequence_resp', 'oxygene', 'conscience_alteree', 'douleur', 'score')),
      prescriptions: de('prescriptions').reverse().map((x) => ({ ...signe(x, 'id', 'type', 'libelle', 'detail', 'statut'), soins: this.tous('soins').filter((f) => f.prescription_id === x.id).map((f) => signe(f, 'resultat')) })),
      notes: de('notes').reverse().map((n) => signe(n, 'texte')),
      sortie: s.date_sortie_decidee ? { compte_rendu: s.sortie_compte_rendu, ordonnance: s.sortie_ordonnance, consignes: s.sortie_consignes, rendez_vous: s.sortie_rendez_vous } : null };
  }
  /** Espace famille : où est mon proche et quand le voir. Aucune information médicale. */
  famille(code) {
    const s = this.ouverte && this.tous('sejours').find((x) => x.code_famille && x.code_famille === code);
    if (!s) return null;
    const lit = this.m.lits.get(this.litDuSejour(s)?.lit_id), service = this.m.services.get(lit?.service_id), v = REGLAGES.visites;
    const situation = s.sortie_mode === 'DECES' ? "Merci de vous adresser à l'accueil du service." : s.etape === 'SORTIE_DECIDEE' ? 'Sa sortie est en préparation.' : lit ? 'Votre proche est installé dans son service.' : 'Votre proche est pris en charge.';
    return { prenom: this.patientDe(s).prenom, situation, service: service?.nom ?? 'Urgences', etage: service?.etage ?? 0, chambre: lit?.chambre ?? null, visites: lit ? v[service.nom] ?? v.defaut : "à voir avec l'accueil des urgences" };
  }

  // ---- Journal, rapports et FHIR ----
  lireJournal(q, avant) {
    const s = sansAccent(q);
    return this.tous('journal').reverse().filter((e) => e.id < avant && (!s || sansAccent(e.description).includes(s) || sansAccent(this.nomDe(e.utilisateur_id)).includes(s))).slice(0, 50).map((e) => this.vueJournal(e));
  }
  rapports() {
    const ouverts = this.tous('services').filter((s) => s.ouvert), lits = this.tous('lits').filter((l) => this.m.services.get(l.service_id).ouvert), occ = this.tous('occupations'), semaine = Date.now() - 7 * 864e5;
    const moyenne = (l) => (l.length ? l.reduce((a, b) => a + b) / l.length : 0), ecart = (a, b) => (Date.parse(b) - Date.parse(a)) / 60000;
    const valides = this.tous('propositions').filter((p) => p.statut === 'VALIDEE'), sorties = occ.filter((o) => Date.parse(o.date_sortie) > semaine);
    const attente = (a) => Math.round(moyenne(this.tous('sejours').filter((s) => s.voie === 'URGENCES' && Date.parse(s[a]) > semaine).map((s) => ecart(s.date_arrivee, s[a]))));
    return {
      tri_min: attente('date_tri'), urgences_min: attente('date_installation'),
      jours: [6, 5, 4, 3, 2, 1, 0].map((j) => {
        const d = new Date(Date.now() - j * 864e5); if (j) d.setUTCHours(12, 0, 0, 0);
        const n = occ.filter((o) => Date.parse(o.date_entree) <= d && (!o.date_sortie || Date.parse(o.date_sortie) > d)).length;
        return { date: d.toISOString(), taux: Math.round((100 * n) / lits.length), occupes: n };
      }),
      attribution_min: Math.round(moyenne(valides.filter((p) => Date.parse(p.date_decision) > semaine).map((p) => ecart(this.m.admissions.get(p.admission_id).date_demande, p.date_decision)))),
      nettoyage_min: this.dureeNettoyage(),
      sejour_h: Math.round(moyenne(sorties.map((o) => ecart(o.date_entree, o.date_sortie))) / 6) / 10,
      sorties_7j: sorties.length,
      premier_choix: Math.round((100 * valides.filter((p) => p.rang === 1).length) / Math.max(1, valides.length)),
      services: ouverts.map((s) => { const g = lits.filter((l) => l.service_id === s.id), n = g.filter((l) => l.etat === 'OCCUPE').length; return { nom: s.nom, lits: g.length, occupes: n, taux: Math.round((100 * n) / g.length) }; }),
    };
  }
  fhir(id) {
    const cs = 'http://terminology.hl7.org/CodeSystem/';
    const r = (l) => ({ resourceType: 'Location', id: String(l.id), meta: { lastUpdated: l.derniere_maj }, identifier: [{ system: 'urn:litgds:lit', value: l.code }], status: 'active',
      operationalStatus: { system: `${cs}v2-0116`, code: HL7[l.etat][0], display: HL7[l.etat][1] }, name: `Lit ${l.code}`, description: `${this.m.services.get(l.service_id).nom}, chambre ${l.chambre}`, mode: 'instance',
      physicalType: { coding: [{ system: `${cs}location-physical-type`, code: 'bd', display: 'Bed' }] } });
    if (id) return r(this.trouver('lits', id));
    const lits = this.tous('lits').filter((l) => this.m.services.get(l.service_id).ouvert);
    return { resourceType: 'Bundle', type: 'searchset', total: lits.length, entry: lits.map((l) => ({ fullUrl: `urn:litgds:lit:${l.code}`, resource: r(l), search: { mode: 'match' } })) };
  }
}
