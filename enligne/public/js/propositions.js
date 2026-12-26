/* Une demande et les lits que l'agent lui propose, avec le détail de chaque note. */
import { dessinLit } from './lit.js';
import { h, duree, peut, PRIORITES } from './outils.js';

export function besoins(a) {
  return [a.besoin_isolement && 'isolement', a.besoin_moniteur && 'moniteur'].filter(Boolean).join(', ') || 'aucun besoin particulier';
}

export function blocDemande(a, { limite = 3 } = {}) {
  const props = a.propositions.filter((p) => p.statut === 'PROPOSEE').slice(0, limite);
  const reserve = a.propositions.find((p) => p.statut === 'VALIDEE');
  return `
    <header class="demande-tete">
      <h3>Demande n° <span class="num">${a.id}</span></h3>
      <span class="etat ${a.priorite.toLowerCase()}">${PRIORITES[a.priorite]}</span>
      <p><a class="lien" href="#/patient?n=${a.sejour_id}">${h(a.patient.nom)}</a>, ${a.patient.sexe === 'F' ? 'femme' : 'homme'}, ${a.patient.age ?? 'âge inconnu'}${a.patient.age == null ? '' : ' ans'}. ${a.type === 'TRANSFERT' ? 'Transfert' : 'Entrée'} en <b>${h(a.service)}</b>, ${besoins(a)}.</p>
      ${a.motif ? `<p>${h(a.motif)}</p>` : ''}
      <p class="attend">Demandée par ${h(a.auteur)}, attend depuis ${duree(a.date_demande)}</p>
    </header>
    ${reserve ? `<p class="reserve-info">Le lit <button class="lien num" data-lit="${reserve.lit_id}">${reserve.lit}</button> est réservé. Il reste à installer le patient.</p>`
    : props.length ? `<ul class="propositions">${props.map((p) => proposition(p)).join('')}</ul>`
    : `<p class="vide">Aucun lit prêt ne convient pour le moment. L'agent cherchera de nouveau dès qu'un lit sera nettoyé.</p>`}
    ${a.statut === 'EN_ATTENTE' ? `<footer>
      ${peut('admission.recalculer') ? `<button class="btn petit" data-action="admissions/${a.id}/recherche" data-succes="Recherche relancée.">Relancer la recherche</button>` : ''}
      ${peut('admission.annuler') ? `<button class="btn petit discret" data-action="admissions/${a.id}/annulation" data-succes="Demande n° ${a.id} annulée.">Annuler la demande</button>` : ''}
    </footer>` : ''}`;
}

function proposition(p) {
  return `<li class="proposition">
    <button class="vignette" data-lit="${p.lit_id}" aria-label="Voir le lit ${p.lit}">${dessinLit('DISPONIBLE')}</button>
    <div class="corps-prop">
      <p class="ligne-prop"><b class="num">${p.lit}</b> <span>${h(p.service)}</span> <span class="score"><b class="num">${p.score}</b>/100</span></p>
      <div class="criteres" role="list">${p.criteres.map((c) => `<div role="listitem" style="flex: ${c.max}"><span class="jauge"><i style="width: ${(100 * c.points) / c.max}%"></i></span><span class="sr">${h(c.nom)} : ${c.points} sur ${c.max}</span></div>`).join('')}</div>
      <ul class="raisons">${p.criteres.map((c) => `<li><b class="num">${c.points}</b> ${h(c.raison)}</li>`).join('')}</ul>
      ${peut('proposition.valider') ? `<p class="choix-prop"><button class="btn petit ${p.rang === 1 ? 'fort' : ''}" data-action="propositions/${p.id}/validation" data-succes="${p.lit} est réservé.">Valider ${p.lit}</button>
      <button class="btn petit discret" data-action="propositions/${p.id}/refus" data-succes="${p.lit} écarté.">Refuser</button></p>` : ''}
    </div></li>`;
}
