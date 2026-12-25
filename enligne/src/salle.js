/*
 * Une salle de démonstration = un Durable Object avec sa base SQLite.
 * Un Durable Object traite une seule action à la fois : c'est l'équivalent, chez Cloudflare,
 * du verrou SELECT ... FOR UPDATE de la version MySQL.
 */
import { DurableObject } from 'cloudflare:workers';
import { creer } from './depart.js';
import { ROLES, ETATS, NOMS, SUIVANTS, HL7, Refus, peut, classer, alertes, prevision } from './regles.js';

const CONSERVATION = 30 * 864e5;
export const MOT_DE_PASSE = 'litgds-2026';
const maintenant = () => new Date().toISOString();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function hacher(mdp, sel = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const cle = await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp), 'PBKDF2', false, ['deriveBits']);
  return `${sel}:${hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sel), iterations: 100000 }, cle, 256))}`;
}

export class Salle extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.ouverte = this.sql.exec("SELECT name FROM sqlite_master WHERE name = 'sessions'").toArray().length > 0;
    this.essais = [];
  }

  /** Une adresse de salle inventée ne coûte rien : la base n'est créée qu'à la première connexion. */
  ouvrir() {
    if (this.ouverte) return;
    this.sql.exec('CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT) WITHOUT ROWID');
    this.sql.exec('CREATE TABLE IF NOT EXISTS objets (type TEXT, id INTEGER, json TEXT, PRIMARY KEY (type, id)) WITHOUT ROWID');
    this.sql.exec('CREATE TABLE IF NOT EXISTS sessions (jeton TEXT PRIMARY KEY, utilisateur_id INTEGER, csrf TEXT) WITHOUT ROWID');
    this.ouverte = true;
  }

  // ---- État en mémoire : le départ calculé, puis ce que la base a enregistré par-dessus ----
  get m() {
    if (!this.monde) {
      let t0 = this.sql.exec("SELECT valeur FROM reglages WHERE cle = 't0'").toArray()[0]?.valeur;
      if (!t0) { t0 = String(Date.now()); this.sql.exec("INSERT INTO reglages VALUES ('t0', ?)", t0); }
      this.monde = creer(Number(t0));
      for (const l of this.sql.exec('SELECT type, id, json FROM objets')) this.monde[l.type].set(l.id, JSON.parse(l.json));
    }
    return this.monde;
  }
  tous(type) { return [...this.m[type].values()]; }
  trouver(type, id) { return this.m[type].get(Number(id)) ?? (() => { throw new Refus('Élément introuvable.', 404); })(); }
  ecrire(type, objet, plus = {}) {
    Object.assign(objet, plus);
    objet.id ??= Math.max(0, ...this.m[type].keys()) + 1;
    this.m[type].set(objet.id, objet);
    this.sql.exec('INSERT OR REPLACE INTO objets VALUES (?, ?, ?)', type, objet.id, JSON.stringify(objet));
    return objet;
  }
  /** Tout ou rien : en cas de refus, la base revient en arrière et la mémoire est relue. */
  atomique(action) {
    try { return this.ctx.storage.transactionSync(action); } catch (e) { this.monde = null; throw e; }
  }
  noter(type, entite, cible, description, u) {
    this.ecrire('journal', { horodatage: maintenant(), type, entite, entite_id: cible.id, description: description.slice(0, 200), utilisateur_id: u.id, role: u.role });
  }

  // ---- Connexion ----
  async connecter(email, mdp) {
    this.essais = this.essais.filter((t) => t > Date.now() - 60000);
    if (this.essais.length >= 20) return { erreur: 'Trop d\'essais. Réessayez dans une minute.' };
    this.essais.push(Date.now());
    this.ouvrir();
    const u = this.tous('utilisateurs').find((x) => x.email === String(email).trim().toLowerCase());
    const bon = u && (u.mdp ? (await hacher(mdp, u.mdp.split(':')[0])) === u.mdp : mdp === MOT_DE_PASSE);
    if (!bon || !u.actif) return { erreur: 'Adresse ou mot de passe incorrect.' };
    const jeton = hex(crypto.getRandomValues(new Uint8Array(24))), csrf = hex(crypto.getRandomValues(new Uint8Array(16)));
    this.sql.exec('INSERT INTO sessions VALUES (?, ?, ?)', jeton, u.id, csrf);
    await this.ctx.storage.setAlarm(Date.now() + CONSERVATION);
    return { jeton };
  }
  qui(jeton) {
    const s = this.ouverte && jeton && this.sql.exec('SELECT * FROM sessions WHERE jeton = ?', jeton).toArray()[0];
    const u = s && this.m.utilisateurs.get(s.utilisateur_id);
    return u?.actif ? { ...u, mdp: undefined, csrf: s.csrf } : null;
  }
  deconnecter(jeton) { if (this.ouverte) this.sql.exec('DELETE FROM sessions WHERE jeton = ?', jeton ?? ''); }
  recommencer(jeton) {
    const u = this.qui(jeton);
    if (!u) return false;
    this.ctx.storage.transactionSync(() => { for (const t of ['objets', 'sessions', 'reglages']) this.sql.exec(`DELETE FROM ${t}`); });
    this.monde = null;
    return true;
  }
  async alarm() { await this.ctx.storage.deleteAll(); this.ctx.abort('Salle effacée après 30 jours sans connexion'); }

  // ---- API : mêmes adresses et mêmes réponses que la version Laravel ----
  async api(jeton, csrf, methode, chemin, requete, corps) {
    const u = this.qui(jeton);
    if (!u) return [401, { message: 'Connectez-vous.' }];
    if (methode !== 'GET' && csrf !== u.csrf) return [419, { message: 'Session expirée.' }];
    try { return await this.router(u, methode, chemin.split('/').filter(Boolean), new URLSearchParams(requete), corps ?? {}); } catch (e) {
      if (e instanceof Refus) return [e.statut, { message: e.message, ...(e.champs && { errors: e.champs }) }];
      throw e;
    }
  }

  async router(u, methode, [ressource, id, action, detail], q, corps) {
    const exiger = (a) => { if (!peut(u.role, a)) throw new Refus('Votre rôle ne permet pas cette action.', 403); };
    const lit = () => this.trouver('lits', id);
    const route = `${methode} ${[ressource, id && ':id', action, detail].filter(Boolean).join('/')}`;
    const surLit = (droit, f) => { exiger(droit); const l = lit(); this.atomique(() => f(l)); return [200, this.ficheLit(this.trouver('lits', id))]; };
    switch (route) {
      case 'GET etat': return this.etat(Number(q.get('depuis')));
      case 'GET journal': return [200, this.lireJournal(q.get('q') ?? '', Number(q.get('avant')) || Infinity)];
      case 'GET rapports': return [200, this.rapports()];
      case 'GET lits/:id': return [200, this.ficheLit(lit())];
      case 'POST lits/:id/installation': return surLit('lit.installer', (l) => this.installer(l, corps.sortie_prevue, u));
      case 'DELETE lits/:id/reservation': return surLit('lit.liberer', (l) => this.annulerReservation(l, u));
      case 'POST lits/:id/sortie': return surLit('lit.sortie', (l) => this.sortie(l, u));
      case 'POST lits/:id/nettoyage/debut': return surLit('nettoyage.commencer', (l) => this.nettoyer(l, true, u));
      case 'POST lits/:id/nettoyage/fin': return surLit('nettoyage.terminer', (l) => this.nettoyer(l, false, u));
      case 'POST lits/:id/transfert': {
        exiger('lit.transfert');
        const d = this.verifierDemande(corps);
        return [201, { admission_id: this.atomique(() => this.transferer(lit(), d, u)).id }];
      }
      case 'GET admissions': return [200, this.ouvertes().map((a) => this.vueDemande(a))];
      case 'POST admissions': {
        exiger('admission.creer');
        const d = this.verifierDemande(corps, true);
        return [201, this.vueDemande(this.atomique(() => {
          const p = this.ecrire('patients', { nom: d.nom, sexe: d.sexe, date_naissance: d.date_naissance });
          this.ecrire('patients', p, { identifiant: `PF-${String(p.id).padStart(5, '0')}` });
          return this.demander({ ...d.demande, type: 'ENTREE', patient_id: p.id }, u);
        }))];
      }
      case 'POST admissions/:id/recherche': exiger('admission.recalculer'); return [200, this.vueDemande(this.atomique(() => this.relancer(this.trouver('admissions', id), u)))];
      case 'POST admissions/:id/annulation': exiger('admission.annuler'); return [200, this.vueDemande(this.atomique(() => this.annuler(this.trouver('admissions', id), u)))];
      case 'POST propositions/:id/validation': exiger('proposition.valider'); return [200, this.vueDemande(this.valider(id, u))];
      case 'POST propositions/:id/refus': exiger('proposition.refuser'); return [200, this.vueDemande(this.atomique(() => this.refuser(this.trouver('propositions', id), u)))];
      case 'GET equipe': exiger('equipe.gerer'); return [200, this.tous('utilisateurs').sort((a, b) => Object.keys(ROLES).indexOf(a.role) - Object.keys(ROLES).indexOf(b.role) || a.nom.localeCompare(b.nom)).map((x) => this.vueCompte(x))];
      case 'POST equipe': exiger('equipe.gerer'); return [201, await this.creerCompte(corps, u)];
      case 'POST equipe/:id/bascule': exiger('equipe.gerer'); return [200, this.atomique(() => this.basculer(this.trouver('utilisateurs', id), u))];
      default:
        if (methode === 'GET' && ressource === 'fhir' && id === 'Location') return [200, this.fhir(action), 'application/fhir+json'];
        throw new Refus('Adresse inconnue.', 404);
    }
  }

  // ---- Vérification des saisies ----
  invalide(champs) { const e = new Refus('Saisie incomplète.', 422); e.champs = champs; throw e; }
  verifierDemande(c, patient = false) {
    const e = {};
    const jour = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && d > '1900-01-01' && Date.parse(d) <= Date.now();
    if (patient) {
      if (typeof c.nom !== 'string' || !c.nom.trim() || c.nom.length > 80) e.nom = ['Le nom est obligatoire (80 caractères au plus).'];
      if (!['F', 'M'].includes(c.sexe)) e.sexe = ['Le sexe est obligatoire.'];
      if (!jour(c.date_naissance)) e.date_naissance = ['La date de naissance est obligatoire et ne peut pas être future.'];
    }
    if (!this.m.services.has(Number(c.service_id))) e.service_id = ['Le service est obligatoire.'];
    if (!['URGENTE', 'HAUTE', 'NORMALE'].includes(c.priorite)) e.priorite = ['La priorité est obligatoire.'];
    if (c.motif != null && (typeof c.motif !== 'string' || c.motif.length > 160)) e.motif = ['Le motif est limité à 160 caractères.'];
    if (Object.keys(e).length) this.invalide(e);
    const demande = { service_id: Number(c.service_id), priorite: c.priorite, besoin_isolement: !!c.besoin_isolement, besoin_moniteur: !!c.besoin_moniteur, motif: c.motif || null };
    return patient ? { demande, nom: c.nom.trim(), sexe: c.sexe, date_naissance: c.date_naissance } : demande;
  }

  // ---- Le cycle du lit (voir app/Services/CycleDuLit.php) ----
  passer(lit, cible) {
    if (!SUIVANTS[lit.etat].includes(cible)) throw new Refus(`Le lit ${lit.code} est « ${NOMS[lit.etat]} » : action impossible.`);
    this.ecrire('lits', lit, { etat: cible, derniere_maj: maintenant() });
  }
  propositionsDe(a) { return this.tous('propositions').filter((p) => p.admission_id === a.id); }
  expirer(a, statuts = ['PROPOSEE']) { for (const p of this.propositionsDe(a)) if (statuts.includes(p.statut)) this.ecrire('propositions', p, { statut: 'EXPIREE' }); }
  proposer(a) {
    this.expirer(a);
    const refuses = this.propositionsDe(a).filter((p) => p.statut === 'REFUSEE').map((p) => p.lit_id);
    return classer(a, this.tous('lits'), this.tous('services')).filter((c) => !refuses.includes(c.lit.id)).slice(0, 3)
      .map((c, i) => this.ecrire('propositions', { admission_id: a.id, lit_id: c.lit.id, score: c.score, rang: i + 1, criteres: c.criteres, statut: 'PROPOSEE', valideur_id: null, date_decision: null }));
  }
  demander(d, u) {
    const a = this.ecrire('admissions', { ...d, statut: 'EN_ATTENTE', date_demande: maintenant(), utilisateur_id: u.id });
    this.noter('DEMANDE', 'Admission', a, `${a.type === 'TRANSFERT' ? 'Transfert demandé' : 'Admission demandée'} n° ${a.id}, ${this.m.services.get(a.service_id).nom}`, u);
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
        this.noter('RESERVATION', 'Lit', lit, `${lit.code} réservé pour la demande n° ${a.id}`, u);
        return a;
      });
    } catch (e) {
      const lit = this.trouver('lits', litId);
      if (e instanceof Refus && lit.etat !== 'DISPONIBLE') this.noter('REFUS_DOUBLE', 'Lit', lit, `${lit.code} : double attribution refusée`, u);
      throw e;
    }
    // Les autres demandes qui espéraient ce lit reçoivent de nouvelles propositions.
    const perdantes = new Set(this.tous('propositions').filter((p) => p.lit_id === litId && p.statut === 'PROPOSEE').map((p) => p.admission_id));
    for (const x of perdantes) this.proposer(this.trouver('admissions', x));
    return demande;
  }
  refuser(p, u) {
    const a = this.trouver('admissions', p.admission_id), lit = this.trouver('lits', p.lit_id);
    if (a.statut !== 'EN_ATTENTE' || p.statut !== 'PROPOSEE') throw new Refus('Cette proposition a déjà été traitée.');
    this.ecrire('propositions', p, { statut: 'REFUSEE', valideur_id: u.id, date_decision: maintenant() });
    this.noter('PROPOSITION_REFUSEE', 'Lit', lit, `${lit.code} refusé pour la demande n° ${a.id}`, u);
    this.proposer(a);
    return a;
  }
  relancer(a, u) {
    if (a.statut !== 'EN_ATTENTE') throw new Refus('Cette demande a déjà un lit.');
    this.expirer(a, ['PROPOSEE', 'REFUSEE']);
    this.noter('RECHERCHE', 'Admission', a, `Demande n° ${a.id} : ${this.proposer(a).length} lit(s) proposé(s)`, u);
    return a;
  }
  annuler(a, u, raison = '') {
    if (a.statut !== 'EN_ATTENTE') throw new Refus("Libérez d'abord le lit réservé pour cette demande.");
    this.expirer(a);
    this.ecrire('admissions', a, { statut: 'ANNULEE' });
    this.noter('ANNULATION', 'Admission', a, `Demande n° ${a.id} annulée${raison}`, u);
    return a;
  }
  reservation(litId) {
    const p = this.tous('propositions').find((x) => x.lit_id === litId && x.statut === 'VALIDEE' && this.m.admissions.get(x.admission_id).statut === 'VALIDEE');
    return p && { p, a: this.m.admissions.get(p.admission_id) };
  }
  occupationDe(litId) { return this.tous('occupations').find((o) => o.lit_id === litId && !o.date_sortie); }
  installer(lit, prevue, u) {
    if (prevue && !(Date.parse(prevue) > Date.now())) this.invalide({ sortie_prevue: ['La sortie prévue doit être dans le futur.'] });
    const r = this.reservation(lit.id);
    if (!r) throw new Refus("Ce lit n'est réservé pour personne.");
    const ancienne = r.a.type === 'TRANSFERT' && this.tous('occupations').find((o) => !o.date_sortie && this.m.admissions.get(o.admission_id).patient_id === r.a.patient_id);
    this.passer(lit, 'OCCUPE');
    this.ecrire('occupations', { admission_id: r.a.id, lit_id: lit.id, date_entree: maintenant(), sortie_prevue: prevue ? new Date(prevue).toISOString() : null, date_sortie: null });
    this.ecrire('admissions', r.a, { statut: 'PLACEE' });
    this.noter('INSTALLATION', 'Lit', lit, `Patient installé en ${lit.code}`, u);
    if (ancienne) this.liberer(this.trouver('lits', ancienne.lit_id), ancienne, u, `transfert vers ${lit.code}`);
  }
  annulerReservation(lit, u) {
    const r = this.reservation(lit.id);
    if (!r) throw new Refus("Ce lit n'est réservé pour personne.");
    this.passer(lit, 'DISPONIBLE');
    this.ecrire('propositions', r.p, { statut: 'EXPIREE' });
    this.ecrire('admissions', r.a, { statut: 'EN_ATTENTE' });
    this.noter('RESERVATION_ANNULEE', 'Lit', lit, `Réservation de ${lit.code} annulée`, u);
    this.proposer(r.a);
  }
  transfertsOuverts(o) {
    const patient = this.m.admissions.get(o.admission_id).patient_id;
    return this.tous('admissions').filter((a) => a.patient_id === patient && ['EN_ATTENTE', 'VALIDEE'].includes(a.statut));
  }
  sortie(lit, u) {
    const o = this.occupationDe(lit.id);
    if (!o) throw new Refus(`Aucun patient dans le lit ${lit.code}.`);
    for (const t of this.transfertsOuverts(o)) {
      if (t.statut === 'VALIDEE') throw new Refus('Un transfert est validé pour ce patient. Installez-le ou annulez la réservation.');
      this.annuler(t, u, ' : patient sorti');
    }
    this.liberer(lit, o, u, 'sortie du patient');
  }
  liberer(lit, o, u, raison) {
    this.passer(lit, 'A_NETTOYER');
    this.ecrire('occupations', o, { date_sortie: maintenant() });
    this.ecrire('admissions', this.trouver('admissions', o.admission_id), { statut: 'TERMINEE' });
    this.ecrire('taches', { lit_id: lit.id, occupation_id: o.id, agent_id: null, statut: 'A_FAIRE', date_creation: maintenant(), date_debut: null, date_fin: null });
    this.noter('SORTIE', 'Lit', lit, `${lit.code} à nettoyer : ${raison}`, u);
  }
  transferer(lit, d, u) {
    const o = this.occupationDe(lit.id);
    if (!o) throw new Refus(`Aucun patient dans le lit ${lit.code}.`);
    if (this.transfertsOuverts(o).length) throw new Refus('Un transfert est déjà demandé pour ce patient.');
    return this.demander({ ...d, type: 'TRANSFERT', patient_id: this.m.admissions.get(o.admission_id).patient_id }, u);
  }
  nettoyer(lit, debut, u) {
    this.passer(lit, debut ? 'EN_NETTOYAGE' : 'DISPONIBLE');
    const t = this.tous('taches').find((x) => x.lit_id === lit.id && x.statut !== 'TERMINEE');
    this.ecrire('taches', t, debut ? { statut: 'EN_COURS', date_debut: maintenant(), agent_id: u.id } : { statut: 'TERMINEE', date_fin: maintenant() });
    this.noter(debut ? 'NETTOYAGE_DEBUT' : 'NETTOYAGE_FIN', 'Lit', lit, debut ? `Nettoyage de ${lit.code} commencé` : `${lit.code} propre et disponible`, u);
    if (!debut) for (const a of this.tous('admissions')) if (a.statut === 'EN_ATTENTE' && !this.propositionsDe(a).some((p) => p.statut === 'PROPOSEE')) this.proposer(a);
  }

  // ---- Équipe ----
  vueCompte(u) { return { id: u.id, nom: `${u.prenom} ${u.nom}`, email: u.email, role: ROLES[u.role], service: this.m.services.get(u.service_id)?.nom ?? null, actif: u.actif }; }
  async creerCompte(c, u) {
    const e = {}, texte = (v, n) => typeof v === 'string' && v.trim() && v.length <= n;
    const email = String(c.email ?? '').trim().toLowerCase();
    if (!texte(c.prenom, 60)) e.prenom = ['Le prénom est obligatoire.'];
    if (!texte(c.nom, 60)) e.nom = ['Le nom est obligatoire.'];
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 120) e.email = ["L'adresse e-mail n'est pas valable."];
    if (typeof c.mot_de_passe !== 'string' || c.mot_de_passe.length < 8 || c.mot_de_passe.length > 72) e.mot_de_passe = ['Le mot de passe doit avoir de 8 à 72 caractères.'];
    if (!ROLES[c.role]) e.role = ['Le rôle est obligatoire.'];
    if (Object.keys(e).length) this.invalide(e);
    const mdp = await hacher(c.mot_de_passe);
    if (this.tous('utilisateurs').some((x) => x.email === email)) this.invalide({ email: ['Cette adresse est déjà utilisée.'] });
    return this.atomique(() => {
      const n = this.ecrire('utilisateurs', { prenom: c.prenom.trim(), nom: c.nom.trim(), email, role: c.role, service_id: this.m.services.has(Number(c.service_id)) ? Number(c.service_id) : null, actif: true, mdp });
      this.noter('COMPTE_CREE', 'Utilisateur', n, `Compte créé : ${n.prenom} ${n.nom}`, u);
      return this.vueCompte(n);
    });
  }
  basculer(x, u) {
    if (x.id === u.id) throw new Refus('Vous ne pouvez pas désactiver votre propre compte.');
    this.ecrire('utilisateurs', x, { actif: !x.actif });
    this.noter('COMPTE_MODIFIE', 'Utilisateur', x, `Compte ${x.actif ? 'réactivé' : 'désactivé'} : ${x.prenom} ${x.nom}`, u);
    return this.vueCompte(x);
  }

  // ---- Lectures ----
  nomDe(id) { const u = this.m.utilisateurs.get(id); return u ? `${u.prenom} ${u.nom}` : null; }
  vueJournal(e) { return { id: e.id, horodatage: e.horodatage, type: e.type, entite: e.entite, entite_id: e.entite_id, description: e.description, par: this.nomDe(e.utilisateur_id), role: ROLES[e.role] ?? null }; }
  vueLit(l) {
    const o = this.occupationDe(l.id), a = o ? this.m.admissions.get(o.admission_id) : l.etat === 'RESERVE' ? this.reservation(l.id)?.a : null;
    const t = l.etat === 'EN_NETTOYAGE' && this.tous('taches').find((x) => x.lit_id === l.id && x.statut === 'EN_COURS');
    return { id: l.id, code: l.code, service_id: l.service_id, chambre: l.chambre, cote: l.cote, rang: l.rang, isolement: l.isolement, moniteur: l.moniteur, etat: l.etat, depuis: l.derniere_maj,
      patient: a ? this.m.patients.get(a.patient_id).nom : null, sortie_prevue: o?.sortie_prevue ?? null, agent: t ? this.nomDe(t.agent_id) : null };
  }
  ficheLit(l) { return { ...this.vueLit(l), historique: this.tous('journal').filter((e) => e.entite === 'Lit' && e.entite_id === l.id).slice(-12).reverse().map((e) => this.vueJournal(e)) }; }
  vueDemande(a) {
    const p = this.m.patients.get(a.patient_id), n = new Date(p.date_naissance), d = new Date();
    const age = d.getUTCFullYear() - n.getUTCFullYear() - (d.toISOString().slice(5, 10) < p.date_naissance.slice(5) ? 1 : 0);
    return { id: a.id, type: a.type, priorite: a.priorite, statut: a.statut, motif: a.motif, service_id: a.service_id, service: this.m.services.get(a.service_id).nom, besoin_isolement: a.besoin_isolement, besoin_moniteur: a.besoin_moniteur,
      date_demande: a.date_demande, auteur: this.nomDe(a.utilisateur_id), patient: { nom: p.nom, sexe: p.sexe, age, identifiant: p.identifiant },
      propositions: this.propositionsDe(a).filter((x) => ['PROPOSEE', 'VALIDEE'].includes(x.statut)).sort((x, y) => x.rang - y.rang).map((x) => {
        const l = this.m.lits.get(x.lit_id);
        return { id: x.id, rang: x.rang, score: x.score, statut: x.statut, criteres: x.criteres, lit_id: l.id, lit: l.code, service: this.m.services.get(l.service_id).nom };
      }) };
  }
  ouvertes() {
    const s = ['EN_ATTENTE', 'VALIDEE'], p = ['URGENTE', 'HAUTE', 'NORMALE'];
    return this.tous('admissions').filter((a) => s.includes(a.statut)).sort((a, b) => s.indexOf(a.statut) - s.indexOf(b.statut) || p.indexOf(a.priorite) - p.indexOf(b.priorite) || a.date_demande.localeCompare(b.date_demande));
  }
  dureeNettoyage() {
    const d = this.tous('taches').filter((t) => t.date_fin && Date.parse(t.date_fin) > Date.now() - 7 * 864e5).map((t) => (Date.parse(t.date_fin) - Date.parse(t.date_creation)) / 60000);
    return d.length ? Math.round(d.reduce((a, b) => a + b) / d.length) : 45;
  }
  etat(depuis) {
    const version = Math.max(...this.m.journal.keys());
    if (depuis === version) return [204, null];
    const lits = this.tous('lits').sort((a, b) => a.service_id - b.service_id || (a.cote === b.cote ? a.rang - b.rang : a.cote === 'haut' ? -1 : 1));
    const enCours = new Map(this.tous('occupations').filter((o) => !o.date_sortie).map((o) => [o.lit_id, o])), occupationDe = (id) => enCours.get(id);
    const compte = (g) => Object.fromEntries(ETATS.map((e) => [e, g.filter((l) => l.etat === e).length]));
    const services = this.tous('services'), demandes = this.ouvertes(), menage = this.dureeNettoyage();
    return [200, { version, heure: maintenant(), comptes: compte(lits),
      services: services.map((s) => { const g = lits.filter((l) => l.service_id === s.id); return { ...s, comptes: compte(g), prevision: prevision(g, occupationDe, menage) }; }),
      lits: lits.map((l) => this.vueLit(l)), admissions: demandes.map((a) => this.vueDemande(a)), alertes: alertes({ lits, services, demandes, occupationDe }),
      activite: this.tous('journal').slice(-12).reverse().map((e) => this.vueJournal(e)) }];
  }
  lireJournal(q, avant) {
    const s = q.slice(0, 60).toLowerCase();
    return this.tous('journal').reverse().filter((e) => e.id < avant && (!s || e.description.toLowerCase().includes(s) || (this.nomDe(e.utilisateur_id) ?? '').toLowerCase().includes(s))).slice(0, 50).map((e) => this.vueJournal(e));
  }
  rapports() {
    const lits = this.tous('lits'), occ = this.tous('occupations'), semaine = Date.now() - 7 * 864e5;
    const moyenne = (l) => (l.length ? l.reduce((a, b) => a + b) / l.length : 0);
    const valides = this.tous('propositions').filter((p) => p.statut === 'VALIDEE');
    const sorties = occ.filter((o) => o.date_sortie && Date.parse(o.date_sortie) > semaine);
    return {
      jours: [6, 5, 4, 3, 2, 1, 0].map((j) => {
        const d = new Date(Date.now() - j * 864e5); if (j) d.setUTCHours(12, 0, 0, 0);
        const n = occ.filter((o) => Date.parse(o.date_entree) <= d && (!o.date_sortie || Date.parse(o.date_sortie) > d)).length;
        return { date: d.toISOString(), taux: Math.round((100 * n) / lits.length), occupes: n };
      }),
      attribution_min: Math.round(moyenne(valides.filter((p) => Date.parse(p.date_decision) > semaine).map((p) => (Date.parse(p.date_decision) - Date.parse(this.m.admissions.get(p.admission_id).date_demande)) / 60000))),
      nettoyage_min: this.dureeNettoyage(),
      sejour_h: Math.round(moyenne(sorties.map((o) => (Date.parse(o.date_sortie) - Date.parse(o.date_entree)) / 36e5)) * 10) / 10,
      sorties_7j: sorties.length,
      premier_choix: Math.round((100 * valides.filter((p) => p.rang === 1).length) / Math.max(1, valides.length)),
      services: this.tous('services').map((s) => { const g = lits.filter((l) => l.service_id === s.id), n = g.filter((l) => l.etat === 'OCCUPE').length; return { nom: s.nom, lits: g.length, occupes: n, taux: Math.round((100 * n) / g.length) }; }),
    };
  }
  fhir(id) {
    const cs = 'http://terminology.hl7.org/CodeSystem/';
    const r = (l) => ({ resourceType: 'Location', id: String(l.id), meta: { lastUpdated: l.derniere_maj }, identifier: [{ system: 'urn:litgds:lit', value: l.code }], status: 'active',
      operationalStatus: { system: `${cs}v2-0116`, code: HL7[l.etat][0], display: HL7[l.etat][1] }, name: `Lit ${l.code}`, description: `${this.m.services.get(l.service_id).nom}, chambre ${l.chambre}`, mode: 'instance',
      physicalType: { coding: [{ system: `${cs}location-physical-type`, code: 'bd', display: 'Bed' }] } });
    if (id) return r(this.trouver('lits', id));
    const lits = this.tous('lits');
    return { resourceType: 'Bundle', type: 'searchset', total: lits.length, entry: lits.map((l) => ({ fullUrl: `urn:litgds:lit:${l.code}`, resource: r(l), search: { mode: 'match' } })) };
  }
}
