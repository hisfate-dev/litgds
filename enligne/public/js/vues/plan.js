/* Le plan : trois étages vus du dessus. Les chambres donnent sur un couloir qui porte le nom du service. */
import { ETATS, ORDRE, dessinLit } from '../lit.js';
import { h, ilYA, peut } from '../outils.js';
import { agir } from '../application.js';
import { formulaireAfflux } from '../formulaires.js';

export const titre = 'Plan';
const ETAGES = ['Rez-de-chaussée', '1er étage', '2e étage'];
let filtre = null;
const connus = new Map();        // dernier état dessiné de chaque lit, pour n'animer que ce qui change

export function monter(zone) {
  connus.clear();
  zone.innerHTML = `
    <div class="entete-vue">
      <div><h1>Plan des lits</h1><p id="resume"></p></div>
      <p class="boutons">${peut('afflux.gerer') ? '<button class="btn" id="afflux"></button>' : ''}${peut('sejour.creer') ? '<button class="btn fort" data-nouvelle-arrivee>Nouvelle arrivée</button>' : ''}</p>
    </div>
    <div class="etats" id="etats" role="group" aria-label="Filtrer le plan par état"></div>
    <div class="plan-et-cote"><div class="etages" id="etages"></div>
      <aside class="cote"><section><h2>À traiter</h2><ul id="alertes" class="alertes"></ul></section>
      <section><h2>Activité récente</h2><ol id="activite" class="histoire"></ol></section></aside></div>`;
  zone.querySelector('#afflux')?.addEventListener('click', (e) => {
    if (!e.currentTarget.dataset.ouvert) return formulaireAfflux();
    agir('afflux/fin', { succes: "Fin du plan d'afflux." });
  });
  zone.querySelector('#etats').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    filtre = filtre === b.dataset.etat ? null : b.dataset.etat;
    appliquerFiltre(zone);
  });
}

function appliquerFiltre(zone) {
  zone.querySelectorAll('#etats button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.etat === filtre)));
  zone.querySelector('#etages').classList.toggle('filtre', !!filtre);
  zone.querySelectorAll('.place').forEach((p) => p.classList.toggle('vu', p.dataset.etat === filtre));
}

export function dessiner(zone, etat) {
  const total = etat.lits.length;
  const afflux = zone.querySelector('#afflux');
  if (afflux) { afflux.textContent = etat.afflux ? "Terminer le plan d'afflux" : "Plan d'afflux massif"; afflux.dataset.ouvert = etat.afflux ? '1' : ''; }
  zone.querySelector('#resume').innerHTML = `<b class="num">${etat.comptes.OCCUPE}</b> lits occupés sur <b class="num">${total}</b>, soit <b class="num">${Math.round((100 * etat.comptes.OCCUPE) / total)}</b> %`;

  zone.querySelector('#etats').innerHTML = ORDRE.filter((e) => e !== 'HORS_SERVICE' || etat.comptes[e]).map((e) => `<button type="button" class="${ETATS[e].cle}" data-etat="${e}" style="flex-grow: ${etat.comptes[e]}" aria-pressed="false">
    <span class="mini">${dessinLit(e)}</span><b class="num">${etat.comptes[e]}</b><span>${etat.comptes[e] > 1 ? ETATS[e].pluriel : ETATS[e].nom}</span></button>`).join('');

  zone.querySelector('#etages').innerHTML = [...(etat.afflux ? ['X'] : []), 2, 1, 0].map((n) => `<section class="etage ${n === 'X' ? 'zone-afflux' : ''}"><h2>${ETAGES[n] ?? "Ouverte par le plan d'afflux"}</h2><div class="ailes">
    ${etat.services.filter((s) => (n === 'X' ? s.lettre === 'X' : s.etage === n && s.lettre !== 'X')).map((s) => aile(s, etat)).join('')}</div></section>`).join('');

  zone.querySelector('#alertes').innerHTML = etat.alertes.slice(0, 7).map((a) => {
    const lien = a.lit_id ? `<button class="lien" data-lit="${a.lit_id}">${h(a.titre)}</button>`
      : a.sejour_id ? `<a class="lien" href="#/patient?n=${a.sejour_id}">${h(a.titre)}</a>`
      : a.admission_id ? `<a class="lien" href="#/admissions?n=${a.admission_id}">${h(a.titre)}</a>` : `<b>${h(a.titre)}</b>`;
    return `<li class="g${a.gravite}">${lien}<span>${h(a.detail)}</span></li>`;
  }).join('') || '<li>Rien à signaler.</li>';
  zone.querySelector('#activite').innerHTML = etat.activite.slice(0, 6).map((e) => `<li><time datetime="${e.horodatage}">${ilYA(e.horodatage)}</time><span>${h(e.description)}<small>${h(e.par)}</small></span></li>`).join('');
  appliquerFiltre(zone);
}

function aile(service, etat) {
  const lits = etat.lits.filter((l) => l.service_id === service.id);
  const colonnes = lits.filter((l) => l.cote === 'haut').length;
  const taux = Math.round((100 * service.comptes.OCCUPE) / lits.length);
  return `<div class="aile" style="--col: ${colonnes}">
    ${rangee(lits, 'haut')}
    <div class="couloir"><h3>${h(service.nom)}</h3><p><span class="num">${service.comptes.OCCUPE}/${lits.length}</span> occupés${taux >= 85 ? ', <b class="tension">sous tension</b>' : ''}${service.prevision ? `<span class="prevision">, <span class="num">+${service.prevision}</span> d'ici 6 h</span>` : ''}</p></div>
    ${rangee(lits, 'bas')}</div>`;
}

function rangee(lits, cote) {
  const chambres = Map.groupBy ? Map.groupBy(lits.filter((l) => l.cote === cote), (l) => l.chambre)
    : lits.filter((l) => l.cote === cote).reduce((m, l) => m.set(l.chambre, [...(m.get(l.chambre) ?? []), l]), new Map());
  return `<div class="rangee ${cote}">${[...chambres.values()].map((c) => `<div class="chambre" style="flex-grow: ${c.length}">${c.map(place).join('')}</div>`).join('')}</div>`;
}

function place(lit) {
  const change = connus.has(lit.id) && connus.get(lit.id) !== lit.etat;
  connus.set(lit.id, lit.etat);
  const nom = `${lit.code}, ${ETATS[lit.etat].nom}${lit.patient ? `, ${lit.patient}` : ''}`;
  return `<button class="place ${change ? 'change' : ''}" data-lit="${lit.id}" data-etat="${lit.etat}" title="${h(nom)}" aria-label="${h(nom)}">${dessinLit(lit.etat)}<span class="num">${lit.code.slice(0, 2)}<wbr>${lit.code.slice(2)}</span></button>`;
}
