/* La tournée d'entretien : trois colonnes, du lit défait au lit prêt. */
import { ETATS, dessinLit } from '../lit.js';
import { h, duree } from '../outils.js';
import { actionPrincipale } from '../actions.js';

export const titre = 'Entretien';

export function dessiner(zone, etat) {
  const service = new Map(etat.services.map((s) => [s.id, s]));
  const recents = etat.lits.filter((l) => l.etat === 'DISPONIBLE').sort((a, b) => b.depuis.localeCompare(a.depuis)).slice(0, 6);
  const de = (e) => etat.lits.filter((l) => l.etat === e).sort((a, b) => a.depuis.localeCompare(b.depuis));
  const colonne = (cle, nom, lits, vide, bouton) => `<section class="tache-col ${cle}"><h2>${nom} <span class="num">${lits.length}</span></h2>
    <ul>${lits.map((l) => {
    const retard = l.etat === 'A_NETTOYER' && Date.now() - new Date(l.depuis) > 30 * 60000;
    return `<li class="tache"><button class="vignette" data-lit="${l.id}" aria-label="Voir le lit ${l.code}">${dessinLit(l.etat)}</button>
      <div><p><b class="num">${l.code}</b></p><p>${h(service.get(l.service_id).nom)}, ch. <span class="num">${String(l.chambre).padStart(3, '0')}</span></p>
      <p class="${retard ? 'erreur' : ''}">${ETATS[l.etat].nom} depuis ${duree(l.depuis)}</p>${l.agent ? `<p>${h(l.agent)}</p>` : ''}</div>${bouton ? actionPrincipale(l) : ''}</li>`;
  }).join('') || `<li class="vide">${vide}</li>`}</ul></section>`;

  zone.innerHTML = `<div class="entete-vue"><div><h1>Tournée d'entretien</h1><p>Le lit qui attend depuis le plus longtemps passe en premier.</p></div></div>
    <div class="taches">${colonne('sale', 'À nettoyer', de('A_NETTOYER'), 'Aucun lit à nettoyer.', true)}
    ${colonne('menage', 'En cours', de('EN_NETTOYAGE'), 'Aucun nettoyage en cours.', true)}
    ${colonne('dispo', 'Prêts, les plus récents', recents, 'Aucun lit prêt.', false)}</div>
    ${de('HORS_SERVICE').length ? `<section class="hors-service"><h2>Hors service</h2><ul>${de('HORS_SERVICE').map((l) => `<li><button class="code" data-lit="${l.id}"><span class="mini">${dessinLit(l.etat)}</span><b class="num">${l.code}</b></button> ${h(service.get(l.service_id).nom)}, depuis ${duree(l.depuis)}</li>`).join('')}</ul></section>` : ''}`;
}
