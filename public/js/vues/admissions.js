/* Toutes les demandes ouvertes ; celle qui est choisie montre les lits proposés par l'agent. */
import { h, duree, PRIORITES, peut } from '../outils.js';
import { blocDemande } from '../propositions.js';

export const titre = 'Admissions';
let choisie = null;

export function monter(zone) {
  zone.innerHTML = `<div class="entete-vue"><div><h1>Admissions et transferts</h1><p id="nombre"></p></div>
    ${peut('admission.creer') ? '<button class="btn fort" data-nouvelle-admission>Nouvelle admission</button>' : ''}</div>
    <div class="deux-colonnes inverse"><ul class="file" id="file"></ul><section class="panneau" id="detail" aria-live="polite"></section></div>`;
  zone.querySelector('#file').addEventListener('click', (e) => {
    const b = e.target.closest('[data-demande]');
    if (b) location.hash = `#/admissions?n=${b.dataset.demande}`;
  });
}

export function dessiner(zone, etat) {
  choisie = Number(new URLSearchParams(location.hash.split('?')[1]).get('n')) || choisie;
  const a = etat.admissions.find((x) => x.id === choisie) ?? etat.admissions[0];
  const attente = etat.admissions.filter((x) => x.statut === 'EN_ATTENTE').length;
  zone.querySelector('#nombre').textContent = `${attente} en attente d'un lit, ${etat.admissions.length - attente} avec un lit réservé`;
  zone.querySelector('#file').innerHTML = etat.admissions.map((x) => `<li><button data-demande="${x.id}" aria-pressed="${x === a}">
    <span><b class="num">${x.id}</b> <b>${h(x.patient.nom)}</b></span><span class="etat ${x.statut === 'VALIDEE' ? 'reserve' : x.priorite.toLowerCase()}">${x.statut === 'VALIDEE' ? 'Lit réservé' : PRIORITES[x.priorite]}</span>
    <small>${h(x.service)}${x.type === 'TRANSFERT' ? ', transfert' : ''}</small><small>${duree(x.date_demande)}</small></button></li>`).join('');
  zone.querySelector('#detail').innerHTML = a ? blocDemande(a) : '<p>Aucune demande ouverte. Tout le monde a un lit.</p>';
}
