/*
 * Cœur de l'interface : une seule source de vérité (etat), relue toutes les quatre secondes,
 * et une vue par onglet. Les vues ne font que dessiner l'état et déclencher des actions.
 */
import { api, dire, peut } from './outils.js';
import { ouvrirFiche, rafraichirFiche } from './fiche.js';
import { formulaireAdmission } from './formulaires.js';
import * as plan from './vues/plan.js';
import * as lits from './vues/lits.js';
import * as admissions from './vues/admissions.js';
import * as entretien from './vues/entretien.js';
import * as rapports from './vues/rapports.js';
import * as journal from './vues/journal.js';
import * as equipe from './vues/equipe.js';

const VUES = { plan, lits, admissions, entretien, rapports, journal, equipe };
const zone = document.querySelector('#vue');
export let etat = null;

const nomVue = () => {
  const n = location.hash.replace('#/', '').split('?')[0];
  return VUES[n] && (n !== 'equipe' || peut('equipe.gerer')) ? n : 'plan';
};

function dessinerOnglets() {
  const urgents = etat.admissions.filter((a) => a.statut === 'EN_ATTENTE').length;
  const taches = etat.comptes.A_NETTOYER;
  const pastille = { admissions: urgents, entretien: taches };
  document.querySelector('#onglets').innerHTML = Object.entries(VUES)
    .filter(([n]) => n !== 'equipe' || peut('equipe.gerer'))
    .map(([n, v]) => `<a href="#/${n}" class="${['rapports', 'journal', 'equipe'].includes(n) ? 'secondaire' : ''}" ${n === nomVue() ? 'aria-current="page"' : ''}>${v.titre}${pastille[n] ? ` <span class="num">${pastille[n]}</span>` : ''}</a>`).join('');
}

let vueAffichee = null;
async function afficher() {
  const n = nomVue();
  dessinerOnglets();
  document.title = `LitGDS · ${VUES[n].titre}`;
  if (n !== vueAffichee) {
    vueAffichee = n;
    zone.innerHTML = '';
    zone.className = `vue-${n}`;
    scrollTo(0, 0);
    await VUES[n].monter?.(zone, etat);
  }
  if (n === nomVue()) VUES[n].dessiner?.(zone, etat);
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
  if (e.target.closest('[data-nouvelle-admission]')) return formulaireAdmission(etat);
  const action = e.target.closest('[data-action]');
  if (action) {
    action.disabled = true;
    await agir(action.dataset.action, { methode: action.dataset.methode, succes: action.dataset.succes });
    action.disabled = false;
  }
  if (!e.target.closest('.compte') || e.target.closest('.menu a')) document.querySelector('.compte').open = false;
});

document.querySelector('#nuit').addEventListener('click', () => {
  const nuit = document.documentElement.toggleAttribute('data-nuit');
  nuit ? localStorage.setItem('litgds.nuit', '1') : localStorage.removeItem('litgds.nuit');
});

// Un clic hors d'une fenêtre la ferme.
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('mousedown', (e) => e.target === d && d.close()));

addEventListener('hashchange', () => etat && afficher());
document.addEventListener('visibilitychange', () => !document.hidden && actualiser());
actualiser();
setInterval(() => !document.hidden && actualiser(), 4000);
