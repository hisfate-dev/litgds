/*
 * Cœur de l'interface : une seule source de vérité (etat), relue toutes les quatre secondes,
 * et une vue par onglet. Les vues ne font que dessiner l'état et déclencher des actions.
 */
import { api, contexte, dire, h, peut } from './outils.js';
import { ouvrirFiche, rafraichirFiche } from './fiche.js';
import { formulaireArrivee } from './formulaires.js';
import { recevoir } from './notifications.js';
import { aMoi } from './parcours.js';
import * as patients from './vues/patients.js';
import * as patient from './vues/patient.js';
import * as plan from './vues/plan.js';
import * as lits from './vues/lits.js';
import * as admissions from './vues/admissions.js';
import * as entretien from './vues/entretien.js';
import * as brancardage from './vues/brancardage.js';
import * as prevision from './vues/prevision.js';
import * as rapports from './vues/rapports.js';
import * as journal from './vues/journal.js';
import * as equipe from './vues/equipe.js';

const VUES = { patients, plan, lits, admissions, entretien, brancardage, prevision, rapports, journal, equipe, patient };
// Chaque métier a ses pages, dans l'ordre où il s'en sert ; la première est sa page d'accueil.
const PAGES = {
  ADMISSION: ['patients', 'plan', 'admissions', 'lits', 'prevision'],
  MEDECIN: ['patients', 'plan', 'admissions', 'lits', 'prevision', 'rapports'],
  INFIRMIER: ['patients', 'plan', 'admissions', 'lits', 'brancardage', 'prevision', 'rapports'],
  ENTRETIEN: ['entretien', 'plan'],
  BRANCARDIER: ['brancardage', 'plan'],
  ADMIN: ['plan', 'patients', 'lits', 'admissions', 'entretien', 'brancardage', 'prevision', 'rapports', 'journal', 'equipe'],
}[contexte.role];
const zone = document.querySelector('#vue');
export let etat = null;

const nomVue = () => {
  const n = location.hash.replace('#/', '').split('?')[0];
  return PAGES.includes(n) || (n === 'patient' && peut('dossier.lire')) ? n : n === 'lit' && PAGES.includes('plan') ? 'plan' : PAGES[0];
};

function dessinerOnglets() {
  const pastille = {
    patients: etat.sejours.filter(aMoi).length, admissions: etat.admissions.filter((a) => a.statut === 'EN_ATTENTE').length,
    entretien: etat.comptes.A_NETTOYER, brancardage: etat.transports.filter((t) => t.statut === 'DEMANDE').length,
  };
  const ici = nomVue() === 'patient' ? 'patients' : nomVue();
  const lien = (n) => `<a href="#/${n}" ${n === ici ? 'aria-current="page"' : ''}>${VUES[n].titre}${pastille[n] ? ` <span class="num">${pastille[n]}</span>` : ''}</a>`;
  // Au-delà de sept pages, les moins fréquentes vont dans le menu du compte ; sur téléphone, au-delà de quatre.
  document.querySelector('#onglets').innerHTML = PAGES.slice(0, 7).map((n, i) => (i > 3 ? lien(n).replace('<a ', '<a class="secondaire" ') : lien(n))).join('');
  document.querySelector('#autres-pages').innerHTML = PAGES.map((n, i) => (i > 3 ? `<a class="${i < 7 ? 'seul-mobile' : ''}" href="#/${n}">${VUES[n].titre}</a>` : '')).join('');
}

function dessinerAfflux() {
  const b = document.querySelector('#afflux-actif');
  b.hidden = !etat.afflux;
  if (etat.afflux) b.innerHTML = `<b>Plan d'afflux massif en cours.</b> ${h(etat.afflux.motif)}`;
}

let vueAffichee = null;
async function afficher() {
  const n = nomVue(), litDemande = location.hash.match(/^#\/lit\?n=(\d+)/);
  dessinerOnglets();
  dessinerAfflux();
  document.title = `LitGDS · ${VUES[n].titre}`;
  if (n !== vueAffichee) {
    vueAffichee = n;
    zone.innerHTML = '';
    zone.onclick = null;
    zone.className = `vue-${n}`;
    scrollTo(0, 0);
    await VUES[n].monter?.(zone, etat);
  }
  if (n === nomVue()) await VUES[n].dessiner?.(zone, etat);
  // Étiquette de lit scannée ou notification : la fiche s'ouvre par-dessus la page.
  if (litDemande) { history.replaceState(null, '', `#/${n}`); await ouvrirFiche(Number(litDemande[1]), etat); }
}

let derniereComplete = 0;
let enCours = null;
/** Relit l'état. Sans changement, le serveur répond « 204 » et rien n'est redessiné. */
export function actualiser(force = false) {
  enCours ??= (async () => {
    const complete = force || !etat || Date.now() - derniereComplete > 60000;
    const direct = document.querySelector('#direct');
    try {
      const nouveau = await api(`etat${complete ? '' : `?depuis=${etat.version}`}`);
      if (nouveau) {
        etat = nouveau;
        derniereComplete = Date.now();
        await afficher();
        rafraichirFiche(etat);
        recevoir(etat.notifications, etat.version);
      }
      direct.classList.remove('coupe');
      document.querySelector('#direct-texte').textContent = `En direct, ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
    } catch (e) {
      direct.classList.add('coupe');
      document.querySelector('#direct-texte').textContent = 'Connexion perdue';
      if (!etat) zone.innerHTML = '<p class="attente">Le serveur ne répond pas. Nouvel essai dans quelques secondes.</p>';
    }
  })().finally(() => (enCours = null));
  return enCours;
}

/** Envoie une action, annonce le résultat, puis relit l'état. */
export async function agir(chemin, { methode = 'POST', corps, succes } = {}) {
  let resultat = null;
  try {
    resultat = await api(chemin, { methode, corps });
    if (succes) dire(succes);
  } catch (e) {
    dire(e.message, 'erreur');
  }
  await enCours;
  await actualiser(true);
  return resultat;
}

document.addEventListener('click', async (e) => {
  const lit = e.target.closest('[data-lit]');
  if (lit) return ouvrirFiche(Number(lit.dataset.lit), etat);
  if (e.target.closest('[data-nouvelle-arrivee]')) return formulaireArrivee(etat);
  const action = e.target.closest('[data-action]');
  if (action) {
    action.disabled = true;
    await agir(action.dataset.action, { methode: action.dataset.methode, succes: action.dataset.succes });
    action.disabled = false;
  }
  for (const m of document.querySelectorAll('.compte, .cloche')) if (!m.contains(e.target) || e.target.closest('.menu a')) m.open = false;
});

document.querySelector('#nuit').addEventListener('click', () => {
  const nuit = document.documentElement.toggleAttribute('data-nuit');
  nuit ? localStorage.setItem('litgds.nuit', '1') : localStorage.removeItem('litgds.nuit');
});

// Un clic hors d'une fenêtre la ferme.
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('mousedown', (e) => e.target === d && d.close()));

addEventListener('hashchange', () => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); if (etat) afficher(); });
document.addEventListener('visibilitychange', () => !document.hidden && actualiser());
actualiser();
// Page cachée : on continue plus lentement, pour que les notifications arrivent quand même.
let tic = 0;
setInterval(() => (!document.hidden || ++tic % 4 === 0) && actualiser(), 4000);
