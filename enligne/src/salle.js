/*
 * Une salle = un hôpital complet pour un visiteur et ceux à qui il donne son lien.
 * Ce fichier gère les connexions, les droits et les adresses de l'API ; les règles sont dans cycle.js et parcours.js.
 */
import { Lectures } from './lectures.js';
import { ROLES, Refus, nomComplet, peut } from './regles.js';
import * as F from './saisies.js';

const CONSERVATION = 30 * 864e5;
const MOT_DE_PASSE = 'litgds-2026';
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function hacher(mdp, sel = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const cle = await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp), 'PBKDF2', false, ['deriveBits']);
  return `${sel}:${hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sel), iterations: 100000 }, cle, 256))}`;
}

export class Salle extends Lectures {
  essais = [];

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
    if (this.qui(jeton)?.role !== 'ADMIN') return false;
    this.vider();
    return true;
  }
  async alarm() { await this.ctx.storage.deleteAll(); this.ctx.abort('Salle effacée après 30 jours sans connexion'); }

  // ---- API : mêmes adresses et mêmes réponses que la version Laravel (routes/web.php) ----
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
    const exiger = (a) => { if (!peut(u.role, a)) throw new Refus('Votre métier ne permet pas cette action.', 403); };
    const route = `${methode} ${[ressource, id && ':id', action, detail].filter(Boolean).join('/')}`;
    const cherche = (min) => { const t = (q.get('q') ?? '').trim().slice(0, 60); if (t.length < min) throw new Refus('Saisie incomplète.', 422, { q: ['Tapez au moins deux lettres.'] }); return t; };
    /** Agit sur un lit, un séjour, une demande… puis renvoie sa version à jour. */
    const agir = (droit, type, vue, f, statut = 200) => {
      exiger(droit);
      const cible = this.atomique(() => { const o = this.trouver(type, id); return f(o) ?? o; });
      return [statut, vue(cible)];
    };
    const surLit = (droit, f) => agir(droit, 'lits', (l) => this.ficheLit(l, u), (l) => { f(l); });
    const surSejour = (droit, f) => agir(droit, 'sejours', (s) => this.dossier(s, u), (s) => { f(s); });
    const surPrescription = (droit, f) => agir(droit, 'prescriptions', (s) => this.dossier(s, u), f);
    const surDemande = (droit, type, f) => agir(droit, type, (a) => this.vueDemande(a), f);
    const surTransport = (droit, cible) => agir(droit, 'transports', (t) => this.vueTransport(t), (t) => this.avancerTransport(t, cible, u));

    switch (route) {
      case 'GET etat': return this.etat(Number(q.get('depuis')), u);
      case 'GET journal': exiger('journal.lire'); return [200, this.lireJournal(cherche(0), Number(q.get('avant')) || Infinity)];
      case 'GET rapports': exiger('rapport.lire'); return [200, this.rapports()];

      case 'GET lits/:id': return [200, this.ficheLit(this.trouver('lits', id), u)];
      case 'POST lits/:id/installation': return surLit('lit.installer', (l) => this.installer(l, F.saisir(corps, F.INSTALLATION).sortie_prevue, u));
      case 'DELETE lits/:id/reservation': return surLit('lit.liberer', (l) => this.annulerReservation(l, u));
      case 'POST lits/:id/nettoyage/debut': return surLit('nettoyage.commencer', (l) => this.nettoyer(l, true, u));
      case 'POST lits/:id/nettoyage/fin': return surLit('nettoyage.terminer', (l) => this.nettoyer(l, false, u));
      case 'POST lits/:id/panne': return surLit('lit.panne', (l) => this.declarerPanne(l, F.saisir(corps, F.MOTIF).motif, u));
      case 'POST lits/:id/panne/fin': return surLit('lit.panne', (l) => this.terminerPanne(l, u));
      case 'POST lits/:id/transfert': return agir('lit.transfert', 'lits', (a) => ({ admission_id: a.id }), (l) => this.transferer(l, F.saisir(corps, { ...F.demande(this.m.services), ...F.TRANSFERT }), u), 201);

      case 'GET patients': exiger('dossier.lire'); return [200, this.chercherPatients(cherche(2))];
      case 'GET sejours': exiger('dossier.lire'); return [200, this.termines(cherche(0))];
      case 'GET sejours/:id': exiger('dossier.lire'); return [200, this.dossier(this.trouver('sejours', id), u)];
      case 'POST sejours': return this.arrivee(exiger, corps, u);
      case 'POST sejours/:id/identite': return surSejour('patient.modifier', (s) => {
        this.ecrire('patients', this.trouver('patients', s.patient_id), F.saisir(corps, F.IDENTITE));
        this.noter('IDENTITE', 'Sejour', s, `Identité mise à jour, dossier ${s.numero}`, u);
      });
      case 'POST sejours/:id/tri': return surSejour('sejour.trier', (s) => { const { tri_niveau, ...c } = F.saisir(corps, F.TRI); this.trier(s, tri_niveau, c, u); });
      case 'POST sejours/:id/constantes': return surSejour('sejour.surveiller', (s) => this.surveiller(s, F.saisir(corps, F.CONSTANTES), u));
      case 'POST sejours/:id/notes': return surSejour('sejour.surveiller', (s) => this.observer(s, F.saisir(corps, F.NOTE).texte, u));
      case 'POST sejours/:id/hospitalisation': return surSejour('sejour.decider', (s) => { const { diagnostic, ...d } = F.saisir(corps, { ...F.DIAGNOSTIC, ...F.demande(this.m.services) }); this.hospitaliser(s, diagnostic, d, u); });
      case 'POST sejours/:id/sortie': return surSejour('sejour.decider', (s) => this.deciderSortie(s, F.saisir(corps, F.SORTIE), u));
      case 'DELETE sejours/:id/sortie': return surSejour('sejour.decider', (s) => this.annulerSortie(s, u));
      case 'POST sejours/:id/depart': return surSejour('sejour.depart', (s) => { F.saisir(corps, F.DEPART); this.partir(s, u); });
      case 'POST sejours/:id/prescriptions': return surSejour('soin.prescrire', (s) => this.prescrire(s, F.saisir(corps, F.PRESCRIPTION), corps.confirmer === true, u));
      case 'POST sejours/:id/famille': return surSejour('famille.gerer', (s) => this.ouvrirFamille(s, u));
      case 'DELETE sejours/:id/famille': return surSejour('famille.gerer', (s) => this.fermerFamille(s, u));
      case 'POST sejours/:id/transports': return agir('transport.demander', 'sejours', (t) => this.vueTransport(t), (s) => this.demanderTransport(s, F.saisir(corps, F.TRANSPORT), u), 201);
      case 'POST prescriptions/:id/realisation': return surPrescription('soin.realiser', (p) => this.realiser(p, F.saisir(corps, F.resultat(p.type === 'EXAMEN')).resultat, u));
      case 'POST prescriptions/:id/arret': return surPrescription('soin.prescrire', (p) => this.arreter(p, u));

      case 'POST transports/:id/prise': return surTransport('transport.faire', 'EN_COURS');
      case 'POST transports/:id/arrivee': return surTransport('transport.faire', 'TERMINE');
      case 'POST transports/:id/annulation': return surTransport('transport.demander', 'ANNULE');

      case 'GET admissions': exiger('dossier.lire'); return [200, this.ouvertes().map((a) => this.vueDemande(a))];
      case 'POST admissions/:id/recherche': return surDemande('admission.recalculer', 'admissions', (a) => this.relancer(a, u));
      case 'POST admissions/:id/annulation': return surDemande('admission.annuler', 'admissions', (a) => this.annuler(a, u));
      case 'POST propositions/:id/validation': exiger('proposition.valider'); return [200, this.vueDemande(this.valider(id, u))];
      case 'POST propositions/:id/refus': return surDemande('proposition.refuser', 'propositions', (p) => this.refuser(p, u));

      case 'GET equipe': exiger('equipe.gerer'); return [200, this.tous('utilisateurs').sort((a, b) => Object.keys(ROLES).indexOf(a.role) - Object.keys(ROLES).indexOf(b.role) || a.nom.localeCompare(b.nom)).map((x) => this.vueCompte(x))];
      case 'POST equipe': exiger('equipe.gerer'); return [201, await this.creerCompte(corps, u)];
      case 'POST equipe/:id/bascule': return agir('equipe.gerer', 'utilisateurs', (x) => this.vueCompte(x), (x) => { this.basculer(x, u); });
      default:
        if (methode === 'POST' && ressource === 'afflux' && (!id || id === 'fin') && !action) {
          exiger('afflux.gerer');
          const motif = id ? null : F.saisir(corps, F.MOTIF).motif;
          return [200, this.atomique(() => this.basculerAfflux(!id, motif, u))];
        }
        if (methode === 'GET' && ressource === 'fhir' && id === 'Location') return [200, this.fhir(action), 'application/fhir+json'];
        throw new Refus('Adresse inconnue.', 404);
    }
  }

  arrivee(exiger, corps, u) {
    exiger('sejour.creer');
    const programme = corps.voie === 'PROGRAMMEE', ancien = Number(corps.patient_id) || null;
    // Une seule vérification, pour montrer toutes les erreurs à la fois.
    const tout = F.saisir(corps, { ...F.ARRIVEE, ...(ancien ? {} : F.IDENTITE), ...(programme ? F.demande(this.m.services) : {}) });
    const garder = (regles) => Object.fromEntries(Object.keys(regles).map((c) => [c, tout[c]]));
    const s = this.atomique(() => this.arriver(ancien, ancien ? null : garder(F.IDENTITE), garder(F.ARRIVEE), programme ? garder(F.demande(this.m.services)) : null, u));
    return [201, this.dossier(s, u)];
  }

  // ---- Équipe ----
  vueCompte(u) { return { id: u.id, nom: nomComplet(u), email: u.email, role: ROLES[u.role], service: this.m.services.get(u.service_id)?.nom ?? null, actif: u.actif }; }
  async creerCompte(c, u) {
    const e = {}, texte = (v, n) => typeof v === 'string' && v.trim() && v.length <= n;
    const email = String(c.email ?? '').trim().toLowerCase();
    if (!texte(c.prenom, 60)) e.prenom = ['Le prénom est obligatoire.'];
    if (!texte(c.nom, 60)) e.nom = ['Le nom est obligatoire.'];
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 120) e.email = ["L'adresse e-mail n'est pas valable."];
    if (typeof c.mot_de_passe !== 'string' || c.mot_de_passe.length < 8 || c.mot_de_passe.length > 72) e.mot_de_passe = ['Le mot de passe doit avoir de 8 à 72 caractères.'];
    if (!ROLES[c.role]) e.role = ['Le rôle est obligatoire.'];
    if (Object.keys(e).length) throw new Refus('Saisie incomplète.', 422, e);
    const mdp = await hacher(c.mot_de_passe);
    if (this.tous('utilisateurs').some((x) => x.email === email)) throw new Refus('Saisie incomplète.', 422, { email: ['Cette adresse est déjà utilisée.'] });
    return this.atomique(() => {
      const n = this.ecrire('utilisateurs', { prenom: c.prenom.trim(), nom: c.nom.trim(), email, role: c.role, service_id: this.m.services.has(Number(c.service_id)) ? Number(c.service_id) : null, actif: true, mdp });
      this.noter('COMPTE_CREE', 'Utilisateur', n, `Compte créé : ${nomComplet(n)}`, u);
      return this.vueCompte(n);
    });
  }
  basculer(x, u) {
    if (x.id === u.id) throw new Refus('Vous ne pouvez pas désactiver votre propre compte.');
    this.ecrire('utilisateurs', x, { actif: !x.actif });
    this.noter('COMPTE_MODIFIE', 'Utilisateur', x, `Compte ${x.actif ? 'réactivé' : 'désactivé'} : ${nomComplet(x)}`, u);
  }
}
