/* Petites fonctions partagées par toutes les vues. */

export const contexte = JSON.parse(document.querySelector('#contexte').textContent);
const racine = document.querySelector('meta[name=racine]').content;
const jeton = document.querySelector('meta[name=csrf-token]').content;

export const peut = (action) => contexte.droits.includes(action);

/** Tout texte venu de la base passe par ici avant d'entrer dans le HTML. */
export const h = (texte) => String(texte ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function api(chemin, { methode = 'GET', corps } = {}) {
  const reponse = await fetch(`${racine}/api/${chemin}`, {
    method: methode,
    headers: { Accept: 'application/json', 'X-CSRF-TOKEN': jeton, ...(corps && { 'Content-Type': 'application/json' }) },
    body: corps && JSON.stringify(corps),
  });
  if (reponse.status === 401 || reponse.status === 419) {
    location.href = `${racine}/connexion`;              // session expirée
    return new Promise(() => {});
  }
  if (reponse.status === 204) return null;
  const donnees = await reponse.json();
  if (!reponse.ok) {
    const details = donnees.errors ? Object.values(donnees.errors).flat().join(' ') : donnees.message;
    throw Object.assign(new Error(details || 'Une erreur est survenue. Réessayez.'), { statut: reponse.status });
  }
  return donnees;
}

let minuterie;
export function dire(texte, genre = 'ok') {
  const zone = document.querySelector('#message');
  zone.textContent = texte;
  zone.className = `visible ${genre}`;
  clearTimeout(minuterie);
  minuterie = setTimeout(() => (zone.className = ''), genre === 'ok' ? 3500 : 7000);
}

export function duree(iso) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
  if (m < 1) return "à l'instant";
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
  return `${Math.floor(m / 1440)} j`;
}
export const ilYA = (iso) => (duree(iso).startsWith('à') ? duree(iso) : `il y a ${duree(iso)}`);

const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const jourHeure = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const aHeure = (iso) => heure.format(new Date(iso));
export const leJour = (iso) => jourHeure.format(new Date(iso));
const dateSeule = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
export const laDate = (iso) => dateSeule.format(new Date(iso));

/** Adresse complète d'une page, pour un QR code. En ligne, celle d'un dossier ou d'un lit garde la salle du visiteur. */
export function adresse(chemin, ancre = '') {
  const salle = chemin === 'application' && contexte.salle;
  return new URL(`${racine}/${chemin}`.replace(/^\/\//, '/'), location.href).href + (salle ? `?salle=${salle}` : '') + ancre;
}

/** Score NEWS2 : la couleur et le mot qui l'accompagnent. */
export const GRAVITE = (score) => (score >= 7 ? ['urgente', 'alerte'] : score >= 5 ? ['haute', 'à surveiller'] : ['normale', 'stable']);
export const TRI = { 1: 'Vital', 2: 'Très urgent', 3: 'Urgent', 4: 'Peu urgent', 5: 'Non urgent' };
export const PRIORITES = { URGENTE: 'Urgente', HAUTE: 'Haute', NORMALE: 'Normale' };
