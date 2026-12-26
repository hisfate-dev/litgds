/* Les courses de brancardage : à prendre, en cours, terminées. */
import { h, duree, leJour, peut } from '../outils.js';

export const titre = 'Brancardage';
const MOYENS = { FAUTEUIL: 'fauteuil', LIT: 'lit', A_PIED: 'à pied' };

export function dessiner(zone, etat) {
  const de = (s) => etat.transports.filter((t) => t.statut === s);
  const course = (t) => `<li class="course ${t.urgent && t.statut !== 'TERMINE' ? 'urgente' : ''}"><div><p><b>${h(t.depart)}</b> vers <b>${h(t.destination)}</b></p><p>${h(t.patient)}, ${MOYENS[t.moyen]}</p>
    <small>${t.urgent ? '<span class="etat urgente">Urgent</span> ' : ''}${t.statut === 'DEMANDE' ? `demandé il y a ${duree(t.date_demande)}` : t.statut === 'EN_COURS' ? `${h(t.brancardier)}, parti il y a ${duree(t.date_debut)}` : `${h(t.brancardier ?? '')}, arrivé ${leJour(t.date_fin)}`}</small></div>
    ${peut('transport.faire') && t.statut !== 'TERMINE' ? (t.statut === 'DEMANDE' ? `<button class="btn petit fort" data-action="transports/${t.id}/prise" data-succes="Course prise.">Prendre</button>` : `<button class="btn petit fort" data-action="transports/${t.id}/arrivee" data-succes="Patient arrivé.">Arrivé</button>`) : ''}</li>`;
  const colonne = (cle, nom, l, vide) => `<section class="tache-col ${cle}"><h2>${nom} <span class="num">${l.length}</span></h2><ul>${l.map(course).join('') || `<li class="vide">${vide}</li>`}</ul></section>`;
  zone.innerHTML = `<div class="entete-vue"><div><h1>Brancardage</h1><p>Les courses urgentes passent en premier. Une demande se fait depuis le dossier du patient.</p></div></div>
    <div class="taches">${colonne('sale', 'À prendre', de('DEMANDE'), 'Aucune course en attente.')}${colonne('menage', 'En cours', de('EN_COURS'), 'Aucune course en cours.')}
    ${colonne('dispo', 'Terminées aujourd\'hui', de('TERMINE').sort((a, b) => new Date(b.date_fin) - new Date(a.date_fin)).slice(0, 8), 'Aucune course terminée.')}</div>`;
}
