/* La fiche accrochée au pied du lit : son état, son patient, son historique et les actions permises. */
import { ETATS, dessinLit } from './lit.js';
import { api, dire, peut, h, duree, leJour, ilYA } from './outils.js';
import { formulaireInstallation, formulairePanne, formulaireTransfert } from './formulaires.js';
import { ouvrirDocument } from './documents.js';

const fiche = document.querySelector('#fiche');
let ouverte = null;       // { id, depuis }

export async function ouvrirFiche(id, etat) {
  ouverte = { id };
  await charger(etat);
  if (ouverte && !fiche.open) fiche.showModal();
}
fiche.addEventListener('close', () => (ouverte = null));

export function rafraichirFiche(etat) {
  const lit = ouverte && etat.lits.find((l) => l.id === ouverte.id);
  if (lit && lit.etat !== ouverte.etat) charger(etat);
}

async function charger(etat) {
  const id = ouverte.id;
  let lit;
  try { lit = await api(`lits/${id}`); } catch (e) { ouverte = null; return dire(e.message, 'erreur'); }
  if (ouverte?.id !== id) return;
  ouverte.etat = lit.etat;
  const service = etat.services.find((s) => s.id === lit.service_id);
  const demande = etat.admissions.find((a) => a.statut === 'VALIDEE' && a.propositions.some((p) => p.lit_id === id && p.statut === 'VALIDEE'));

  fiche.innerHTML = `
    <div class="fiche-tete">
      <div class="fiche-lit">${dessinLit(lit.etat)}</div>
      <div>
        <h2 class="num" tabindex="-1" autofocus>${lit.code}</h2>
        <span class="etat ${ETATS[lit.etat].cle}">${ETATS[lit.etat].nom}</span>
        <p>depuis ${duree(lit.depuis)}</p>
      </div>
      <button class="fermer" aria-label="Fermer la fiche">✕</button>
    </div>
    <dl class="faits">
      <div><dt>Service</dt><dd>${h(service.nom)}</dd></div>
      <div><dt>Chambre</dt><dd>${String(lit.chambre).padStart(3, '0')}${lit.isolement ? ', individuelle (isolement)' : ', double'}</dd></div>
      ${lit.moniteur ? '<div><dt>Équipement</dt><dd>Moniteur</dd></div>' : ''}
      ${lit.patient ? `<div><dt>${lit.etat === 'RESERVE' ? 'Attendu' : 'Patient'}</dt><dd>${h(lit.patient)}</dd></div>` : ''}
      ${lit.panne ? `<div><dt>Panne</dt><dd>${h(lit.panne)}</dd></div>` : ''}
      ${lit.sortie_prevue ? `<div><dt>Sortie prévue</dt><dd>${leJour(lit.sortie_prevue)}</dd></div>` : ''}
      ${demande ? `<div><dt>Demande</dt><dd>n° ${demande.id}</dd></div>` : ''}
      ${lit.agent ? `<div><dt>Entretien</dt><dd>${h(lit.agent)}</dd></div>` : ''}
    </dl>
    <div class="fiche-actions">${actions(lit)}</div>
    <h3>Historique</h3>
    <ol class="histoire">${lit.historique.map((e) => `<li><time datetime="${e.horodatage}">${ilYA(e.horodatage)}</time><span>${h(e.description)}<small>${h(e.par)}</small></span></li>`).join('') || '<li>Rien pour le moment.</li>'}</ol>`;

  fiche.querySelector('.fermer').addEventListener('click', () => fiche.close());
  fiche.querySelector('#installer')?.addEventListener('click', () => formulaireInstallation(lit.id, lit.code));
  fiche.querySelector('#transferer')?.addEventListener('click', () => formulaireTransfert(lit.id, lit.code, lit.patient, etat, lit.service_id));
  fiche.querySelector('#panne')?.addEventListener('click', () => formulairePanne(lit));
  fiche.querySelector('#etiquette').addEventListener('click', () => ouvrirDocument('lit', lit, etat));
}

function actions(lit) {
  const b = (chemin, texte, succes, fort = true, methode = 'POST') =>
    `<button class="btn ${fort ? 'fort' : ''}" data-action="lits/${lit.id}/${chemin}" data-methode="${methode}" data-succes="${succes}">${texte}</button>`;
  const dossier = lit.sejour_id ? `<a class="btn ${lit.etat === 'OCCUPE' ? 'fort' : ''}" href="#/patient?n=${lit.sejour_id}">Ouvrir le dossier du patient</a>` : '';
  const panne = peut('lit.panne') ? '<button class="btn" id="panne">Signaler une panne</button>' : '';
  const etiquette = '<button class="btn" id="etiquette">Étiquette avec QR code</button>';
  return ({
    RESERVE: () => (peut('lit.installer') ? '<button class="btn fort" id="installer">Installer le patient</button>' : '') + dossier
      + (peut('lit.liberer') ? b('reservation', 'Annuler la réservation', `${lit.code} est de nouveau disponible.`, false, 'DELETE') : ''),
    OCCUPE: () => dossier + (peut('lit.transfert') ? '<button class="btn" id="transferer">Demander un transfert</button>' : ''),
    A_NETTOYER: () => (peut('nettoyage.commencer') ? b('nettoyage/debut', 'Commencer le nettoyage', `Nettoyage de ${lit.code} commencé.`) : "<p>L'entretien est prévenu.</p>") + panne,
    EN_NETTOYAGE: () => (peut('nettoyage.terminer') ? b('nettoyage/fin', 'Terminer le nettoyage', `${lit.code} est disponible.`) : '<p>Le lit sera bientôt prêt.</p>'),
    HORS_SERVICE: () => (peut('lit.panne') ? b('panne/fin', 'Lit réparé', `${lit.code} part au nettoyage.`) : '<p>Ce lit attend sa réparation.</p>'),
    DISPONIBLE: () => `<p>Ce lit est prêt.</p>${panne}`,
  })[lit.etat]() + etiquette;
}
