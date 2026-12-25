import { peut, h } from './outils.js';

/** L'action principale d'un lit, selon son état et les droits de la personne connectée. */
export function actionPrincipale(lit) {
  const bouton = (chemin, texte, succes) => `<button class="btn petit" data-action="${chemin}" data-succes="${h(succes)}">${texte}</button>`;
  if (lit.etat === 'A_NETTOYER' && peut('nettoyage.commencer')) return bouton(`lits/${lit.id}/nettoyage/debut`, 'Commencer', `Nettoyage de ${lit.code} commencé.`);
  if (lit.etat === 'EN_NETTOYAGE' && peut('nettoyage.terminer')) return bouton(`lits/${lit.id}/nettoyage/fin`, 'Terminer', `${lit.code} est disponible.`);
  if (lit.etat === 'RESERVE' && peut('lit.installer')) return `<button class="btn petit" data-lit="${lit.id}">Installer</button>`;
  if (lit.etat === 'OCCUPE' && peut('lit.sortie')) return `<button class="btn petit" data-lit="${lit.id}">Sortie</button>`;
  return `<button class="btn petit discret" data-lit="${lit.id}">Voir</button>`;
}
