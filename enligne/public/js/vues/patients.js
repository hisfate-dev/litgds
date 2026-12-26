/* La file des patients, de l'arrivée au départ : une colonne par étape où quelqu'un attend. */
import { api, h, duree, leJour, laDate, peut, GRAVITE, TRI } from '../outils.js';
import { ETAPES, SORTIES, aMoi } from '../parcours.js';

export const titre = 'Patients';
const COLONNES = ['ARRIVE', 'TRIE', 'LIT_DEMANDE', 'SORTIE_DECIDEE'];
const DELAIS = { 1: 0, 2: 15, 3: 60, 4: 120, 5: 240 };
const f = { q: '', service: '', sortis: false };
let courant, tour = 0;

export function monter(zone, etat) {
  zone.innerHTML = `
    <div class="entete-vue"><div><h1>Patients</h1><p id="resume"></p></div>${peut('sejour.creer') ? '<button class="btn fort" data-nouvelle-arrivee>Nouvelle arrivée</button>' : ''}</div>
    <div class="file-patients" id="file"></div>
    <section class="hospitalises"><div class="filtres">
      <fieldset class="choix"><legend class="sr">Liste</legend><label><input type="radio" name="liste" value="" ${f.sortis ? '' : 'checked'}><span>Dans un lit</span></label><label><input type="radio" name="liste" value="1" ${f.sortis ? 'checked' : ''}><span>Sortis</span></label></fieldset>
      <label><span class="sr">Rechercher</span><input class="saisie" type="search" id="q" placeholder="Nom, IPP ou lit" value="${h(f.q)}"></label>
      <label id="par-service"><span class="sr">Service</span><select class="saisie" id="service"><option value="">Tous les services</option>${etat.services.map((s) => `<option ${s.nom === f.service ? 'selected' : ''}>${h(s.nom)}</option>`).join('')}</select></label></div>
      <table class="table patients-table"><thead id="tete"></thead><tbody id="lignes"></tbody></table></section>`;
  zone.querySelector('.filtres').addEventListener('input', () => {
    f.q = zone.querySelector('#q').value; f.service = zone.querySelector('#service').value; f.sortis = !!zone.querySelector('[name=liste]:checked').value;
    lister(zone);
  });
}

export function dessiner(zone, etat) {
  courant = etat;
  const mien = etat.sejours.filter(aMoi).length;
  zone.querySelector('#resume').innerHTML = `<b class="num">${etat.sejours.length}</b> patients présents${mien ? `, <b class="num">${mien}</b> ${mien > 1 ? 'attendent' : 'attend'} une action de votre part` : ''}`;
  zone.querySelector('#file').innerHTML = COLONNES.map((e) => {
    const s = etat.sejours.filter((x) => x.etape === e).sort((a, b) => (a.tri ?? 6) - (b.tri ?? 6) || a.depuis.localeCompare(b.depuis));
    return `<section class="colonne"><h2>${ETAPES[e].nom} <span class="num">${s.length}</span></h2><ul>${s.map(carte).join('') || '<li class="vide">Personne.</li>'}</ul></section>`;
  }).join('');
  if (!f.sortis) lister(zone);
}

function carte(s) {
  const retard = (s.etape === 'ARRIVE' && minutes(s.depuis) >= 10) || (s.etape === 'TRIE' && s.tri && minutes(s.depuis) > DELAIS[s.tri]);
  const reserve = s.demande_statut === 'VALIDEE';
  return `<li><a class="carte-patient ${aMoi(s) ? 'a-moi' : ''}" href="#/patient?n=${s.id}">
    <span class="ligne-carte"><b>${h(s.patient)}</b>${s.tri && s.etape !== 'SORTIE_DECIDEE' ? `<span class="tri t${s.tri}" title="Tri : ${TRI[s.tri]}"><span class="sr">Niveau </span>${s.tri}</span>` : ''}</span>
    <span>${s.sexe === 'F' ? 'Femme' : 'Homme'}${s.age == null ? '' : `, ${s.age} ans`}. ${h(s.motif)}</span>
    <span class="ligne-carte"><small class="${retard ? 'erreur' : ''}">${s.lit ? `${s.lit}, ` : ''}${reserve ? 'lit réservé, à installer' : `depuis ${duree(s.depuis)}`}</small>
    ${aMoi(s) ? `<span class="faire">${reserve ? 'Installer' : ETAPES[s.etape].action}</span>` : ''}</span></a></li>`;
}
const minutes = (iso) => (Date.now() - new Date(iso)) / 60000;

async function lister(zone) {
  const moi = ++tour, q = f.q.trim().toLowerCase();
  zone.querySelector('#par-service').hidden = f.sortis;
  if (f.sortis) {
    const r = await api(`sejours?q=${encodeURIComponent(f.q.trim())}`);
    if (moi !== tour) return;
    zone.querySelector('#tete').innerHTML = '<tr><th>Patient</th><th>Séjour</th><th>Service</th><th>Sortie</th></tr>';
    zone.querySelector('#lignes').innerHTML = r.map((s) => `<tr><td><a class="lien" href="#/patient?n=${s.id}">${h(s.patient)}</a><small>IPP ${s.ipp}</small></td><td>${h(s.motif)}<small>du ${laDate(s.date_arrivee)}</small></td><td>${h(s.service ?? 'Urgences')}</td><td>${leJour(s.date_sortie)}<small>${SORTIES[s.mode] ?? ''}</small></td></tr>`).join('')
      || '<tr><td colspan="4">Aucun séjour terminé ne correspond.</td></tr>';
    return;
  }
  const vus = courant.sejours.filter((s) => s.lit && (!f.service || s.service === f.service) && (!q || `${s.patient} ${s.ipp} ${s.lit}`.toLowerCase().includes(q)))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.lit.localeCompare(b.lit));
  const soins = peut('dossier.soins');
  zone.querySelector('#tete').innerHTML = `<tr><th>Patient</th><th>Lit</th><th>Motif</th>${soins ? '<th>Gravité</th>' : ''}<th>Sortie prévue</th></tr>`;
  zone.querySelector('#lignes').innerHTML = vus.map((s) => `<tr><td><a class="lien" href="#/patient?n=${s.id}">${h(s.patient)}</a><small>${s.age == null ? '' : `${s.age} ans`}</small></td>
    <td><button class="lien num" data-lit="${s.lit_id}">${s.lit}</button><small>${h(s.service)}</small></td><td>${h(s.motif)}</td>
    ${soins ? `<td>${s.score == null ? '' : `<span class="etat ${GRAVITE(s.score)[0]}"><span class="num">${s.score}</span> ${GRAVITE(s.score)[1]}</span>`}</td>` : ''}
    <td>${s.etape === 'SORTIE_DECIDEE' ? '<span class="etat dispo">Décidée</span>' : s.sortie_prevue ? leJour(s.sortie_prevue) : 'Inconnue'}</td></tr>`).join('') || '<tr><td colspan="5">Aucun patient ne correspond. Élargissez la recherche.</td></tr>';
}
