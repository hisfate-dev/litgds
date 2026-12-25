/* Les deux formulaires de demande de lit : nouvelle admission et transfert. */
import { h } from './outils.js';
import { agir } from './application.js';

const feuille = document.querySelector('#formulaire');

const communs = (etat, choisi) => `
  <label class="champ">Service demandé
    <select name="service_id" required>${etat.services.map((s) => `<option value="${s.id}" ${s.id === choisi ? 'selected' : ''}>${h(s.nom)} (${s.comptes.DISPONIBLE} ${s.comptes.DISPONIBLE > 1 ? 'libres' : 'libre'})</option>`).join('')}</select></label>
  <fieldset class="choix"><legend>Priorité</legend>
    ${[['NORMALE', 'Normale'], ['HAUTE', 'Haute'], ['URGENTE', 'Urgente']].map(([v, t], i) => `<label><input type="radio" name="priorite" value="${v}" ${i ? '' : 'checked'}><span>${t}</span></label>`).join('')}</fieldset>
  <fieldset class="choix"><legend>Besoins</legend>
    <label><input type="checkbox" name="besoin_isolement"><span>Chambre d'isolement</span></label>
    <label><input type="checkbox" name="besoin_moniteur"><span>Moniteur</span></label></fieldset>
  <label class="champ">Motif (facultatif)<input name="motif" maxlength="160"></label>`;

function ouvrir(titre, champs, bouton, envoyer) {
  document.querySelector('#fiche').close();
  feuille.innerHTML = `<form><header><h2 tabindex="-1">${titre}</h2><button type="button" class="fermer" aria-label="Fermer">✕</button></header>
    ${champs}<footer><button class="btn fort">${bouton}</button></footer></form>`;
  feuille.querySelector('.fermer').addEventListener('click', () => feuille.close());
  feuille.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const corps = Object.fromEntries([...f].filter(([, v]) => v !== ''));
    corps.besoin_isolement = f.has('besoin_isolement');
    corps.besoin_moniteur = f.has('besoin_moniteur');
    const envoi = feuille.querySelector('footer .btn');
    envoi.disabled = true;
    const r = await envoyer(corps);
    envoi.disabled = false;
    if (r) {
      feuille.close();
      location.hash = `#/admissions?n=${r.id ?? r.admission_id}`;
    }
  });
  feuille.showModal();
}

export function formulaireAdmission(etat) {
  ouvrir('Nouvelle admission', `
    <label class="champ">Nom du patient (fictif)<input name="nom" autofocus required maxlength="80" placeholder="N. El Amrani"></label>
    <div class="cote-a-cote">
      <label class="champ">Date de naissance<input type="date" name="date_naissance" required min="1901-01-01" max="${new Date().toISOString().slice(0, 10)}"></label>
      <label class="champ">Sexe<select name="sexe" required><option value="">Choisir</option><option value="F">Femme</option><option value="M">Homme</option></select></label>
    </div>${communs(etat)}`, 'Chercher un lit',
  (corps) => agir('admissions', { corps, succes: "Demande créée. L'agent a cherché un lit." }));
}

export function formulaireTransfert(lit, etat) {
  ouvrir(`Transférer ${h(lit.patient)}`, `<p>Le lit ${lit.code} partira au nettoyage quand le patient sera installé ailleurs.</p>${communs(etat, lit.service_id)}`,
    'Chercher un lit', (corps) => agir(`lits/${lit.id}/transfert`, { corps, succes: "Transfert demandé. L'agent a cherché un lit." }));
}
