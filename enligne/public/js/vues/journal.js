/* Le journal : qui a fait quoi, quand et avec quel rôle. */
import { api, h, leJour } from '../outils.js';

export const titre = 'Journal';
const ligne = (e) => `<tr><td><time class="num" datetime="${e.horodatage}">${leJour(e.horodatage)}</time></td><td>${h(e.description)}</td><td>${h(e.par)}<small>${h(e.role)}</small></td></tr>`;

export async function monter(zone) {
  zone.innerHTML = `<div class="entete-vue"><div><h1>Journal</h1><p>Chaque action est horodatée et signée.</p></div></div>
    <div class="filtres"><label><span class="sr">Rechercher</span><input class="saisie" type="search" id="q" placeholder="Lit, demande ou personne"></label></div>
    <table class="table journal-table"><thead><tr><th>Quand</th><th>Quoi</th><th>Qui</th></tr></thead><tbody></tbody></table><p><button class="btn" id="suite" hidden>Voir plus ancien</button></p>`;
  const corps = zone.querySelector('tbody'), q = zone.querySelector('#q'), suite = zone.querySelector('#suite');
  let dernier = null, tour = 0;
  const charger = async (neuf) => {
    const moi = ++tour;
    const r = await api(`journal?${new URLSearchParams({ ...(q.value && { q: q.value }), ...(!neuf && dernier && { avant: dernier }) })}`);
    if (moi !== tour) return;
    if (neuf) corps.innerHTML = '';
    corps.insertAdjacentHTML('beforeend', r.map(ligne).join('') || (neuf ? '<tr><td colspan="3">Aucun événement trouvé.</td></tr>' : ''));
    dernier = r.at(-1)?.id;
    suite.hidden = r.length < 50;
  };
  let attente;
  q.addEventListener('input', () => { clearTimeout(attente); attente = setTimeout(() => charger(true), 250); });
  suite.addEventListener('click', () => charger(false));
  await charger(true);
}
