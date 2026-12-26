/* Lits libres attendus sur 48 heures, d'après les sorties prévues et la durée réelle du nettoyage. */
import { h, leJour } from '../outils.js';

export const titre = 'Prévision';
const HORIZONS = [0, 6, 12, 24, 36, 48];

export function dessiner(zone, etat) {
  const menage = etat.nettoyage_min * 60000, maintenant = Date.now();
  /** Heure à laquelle ce lit devrait être prêt, ou null si on ne sait pas. */
  const pret = (l) => ({
    DISPONIBLE: 0, RESERVE: null, HORS_SERVICE: null, A_NETTOYER: menage, EN_NETTOYAGE: menage / 2,
    OCCUPE: l.sortie_prevue ? Math.max(0, new Date(l.sortie_prevue) - maintenant) + menage : null,
  })[l.etat];
  const libres = (lits, heures) => lits.filter((l) => pret(l) !== null && pret(l) <= heures * 36e5).length;
  const attente = (id) => etat.admissions.filter((a) => a.statut === 'EN_ATTENTE' && a.service_id === id).length;
  const lignes = etat.services.map((s) => { const g = etat.lits.filter((l) => l.service_id === s.id); return { s, n: HORIZONS.map((t) => libres(g, t)), total: g.length, attente: attente(s.id) }; });
  const total = HORIZONS.map((_, i) => lignes.reduce((t, l) => t + l.n[i], 0)), max = Math.max(...total);
  const sorties = etat.lits.filter((l) => l.etat === 'OCCUPE' && l.sortie_prevue).sort((a, b) => new Date(a.sortie_prevue) - new Date(b.sortie_prevue)).slice(0, 10);
  const teinte = (n, l) => (n <= l.attente ? 'manque' : n / l.total < 0.15 ? 'juste' : 'large');

  zone.innerHTML = `<div class="entete-vue"><div><h1>Prévision sur 48 heures</h1><p>Lits prêts attendus si les sorties prévues ont lieu, avec ${etat.nettoyage_min} min pour nettoyer chaque lit.</p></div></div>
    <ol class="marches" aria-label="Lits prêts dans tout l'hôpital">${total.map((n, i) => `<li><b class="num">${n}</b><i style="height: ${Math.round((110 * n) / max)}px"></i><span>${i ? `+ ${HORIZONS[i]} h` : 'maintenant'}</span></li>`).join('')}</ol>
    <div class="deux-colonnes"><section><table class="table prevision-table"><thead><tr><th>Service</th><th>Demandes</th>${HORIZONS.map((t) => `<th>${t ? `+ ${t} h` : 'Maint.'}</th>`).join('')}</tr></thead>
      <tbody>${lignes.map((l) => `<tr><th scope="row">${h(l.s.nom)}<small>${l.total} lits</small></th><td class="num">${l.attente || ''}</td>${l.n.map((n) => `<td><span class="case ${teinte(n, l)} num">${n}</span></td>`).join('')}</tr>`).join('')}</tbody></table>
      <p class="legende-prevision"><span class="case manque">0</span> pas assez pour les demandes en attente <span class="case juste">1</span> moins de 15 % du service <span class="case large">5</span> confortable</p>
      <p>Les arrivées à venir ne sont pas connues : elles ne sont pas comptées. Un patient sans sortie prévue garde son lit.</p></section>
    <aside class="panneau"><h2>Prochaines sorties</h2><ol class="histoire">${sorties.map((l) => `<li><time datetime="${l.sortie_prevue}">${new Date(l.sortie_prevue) < maintenant ? 'à confirmer' : leJour(l.sortie_prevue)}</time><span><button class="lien num" data-lit="${l.id}">${l.code}</button>${l.patient ? ` <a class="lien" href="#/patient?n=${l.sejour_id}">${h(l.patient)}</a>` : ''}</span></li>`).join('')}</ol></aside></div>`;
}
