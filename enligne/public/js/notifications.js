/* La cloche : ce qui vient de se passer et qui concerne mon métier. */
import { contexte, h, ilYA } from './outils.js';

const cloche = document.querySelector('#cloche'), bandeaux = document.querySelector('#bandeaux');
const cle = `litgds.vu.${contexte.id}`;
const URGENTS = ['AGGRAVATION', 'SANS_LIT', 'AFFLUX_OUVERT'];
let vu = null, connu = null, liste = [];

const stocker = (id) => { vu = id; try { localStorage.setItem(cle, id); } catch { /* navigation privée */ } };

/** Où mène une notification. */
function cible(n) {
  if (n.type === 'LIT_PRET' || n.type === 'SANS_LIT' || n.type === 'DEMANDE') return `href="#/admissions?n=${n.entite_id}"`;
  if (n.type.startsWith('TRANSPORT') && contexte.role === 'BRANCARDIER') return 'href="#/brancardage"';
  if (n.entite === 'Lit') return `href="#/lit?n=${n.entite_id}"`;
  if (n.sejour_id && contexte.droits.includes('dossier.lire')) return `href="#/patient?n=${n.sejour_id}"`;
  return 'href="#/plan"';
}

export function recevoir(nouvelles, version) {
  if (connu === null) {
    vu = Number(localStorage.getItem(cle)) || version;            // à la première visite, rien n'est « nouveau »
    if (vu > version) vu = version;                                // la base a été remise à zéro
    connu = version;
  }
  const arrivees = nouvelles.filter((n) => n.id > connu);
  connu = Math.max(connu, version);
  liste = nouvelles;
  arrivees.reverse().slice(-3).forEach(annoncer);
  dessiner();
}

function annoncer(n) {
  const a = document.createElement('div');
  a.innerHTML = `<a class="bandeau ${URGENTS.includes(n.type) ? 'urgent' : ''}" ${cible(n)}>${h(n.description)}<small>${h(n.par ?? 'LitGDS')}</small></a>`;
  bandeaux.append(a.firstChild);
  const b = bandeaux.lastElementChild;
  b.addEventListener('click', () => b.remove());
  setTimeout(() => b.remove(), 9000);
  if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    const systeme = new Notification('LitGDS', { body: n.description, tag: `litgds-${n.id}` });
    systeme.onclick = () => { window.focus(); b.click(); systeme.close(); };
  }
}

function dessiner() {
  const n = liste.filter((x) => x.id > vu).length;
  const pastille = cloche.querySelector('.num');
  pastille.hidden = !n;
  pastille.textContent = n > 9 ? '9+' : n;
  cloche.querySelector('summary').setAttribute('aria-label', n ? `${n} nouvelles notifications` : 'Notifications');
  document.title = document.title.replace(/^\(\d+\+?\) /, '');
  if (n) document.title = `(${n}) ${document.title}`;
  const demander = 'Notification' in window && Notification.permission === 'default';
  cloche.querySelector('.menu').innerHTML = `<h2>Notifications</h2><ul>${liste.map((x) => `<li class="${x.id > vu ? 'neuf' : ''}"><a ${cible(x)}>${h(x.description)}<small>${ilYA(x.horodatage)}${x.par ? `, ${h(x.par)}` : ''}</small></a></li>`).join('') || '<li><p>Rien de nouveau pour votre métier.</p></li>'}</ul>
    ${demander ? '<button type="button" id="autoriser">Me prévenir aussi hors de cette page</button>' : ''}`;
}

cloche.addEventListener('toggle', () => { if (!cloche.open && liste.length) { stocker(Math.max(vu, ...liste.map((x) => x.id))); dessiner(); } });
cloche.addEventListener('click', async (e) => {
  if (e.target.closest('#autoriser')) { await Notification.requestPermission(); dessiner(); }
  if (e.target.closest('a')) cloche.open = false;
});
