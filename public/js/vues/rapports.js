/* Indicateurs calculés par le serveur à partir des séjours réels de la base. */
import { api, h } from '../outils.js';

export const titre = 'Rapports';
const jour = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' });

export async function monter(zone) {
  zone.innerHTML = '<div class="entete-vue"><div><h1>Rapports</h1><p>Les sept derniers jours, calculés à partir des séjours enregistrés</p></div></div><p class="attente">Calcul en cours…</p>';
  const r = await api('rapports');
  const L = innerWidth < 700 ? 380 : 640, H = 250, g = 44, d = 20, haut = 16, bas = 32, min = 40, max = 100;
  const x = (i) => g + (i * (L - g - d)) / 6;
  const y = (t) => haut + ((max - t) * (H - haut - bas)) / (max - min);
  const pts = r.jours.map((j, i) => [x(i), y(Math.max(min, j.taux))]);
  zone.querySelector('.attente').outerHTML = `
    <dl class="mesures">
      <div><dt>De l'arrivée au tri</dt><dd><b class="num">${r.tri_min}</b> min</dd></div>
      <div><dt>De l'arrivée au lit</dt><dd><b class="num">${Math.floor(r.urgences_min / 60)}</b> h <b class="num">${String(r.urgences_min % 60).padStart(2, '0')}</b></dd></div>
      <div><dt>Attribuer un lit</dt><dd><b class="num">${r.attribution_min}</b> min</dd></div>
      <div><dt>De la sortie au lit prêt</dt><dd><b class="num">${r.nettoyage_min}</b> min</dd></div>
      <div><dt>Séjour moyen</dt><dd><b class="num">${String(r.sejour_h).replace('.', ',')}</b> h</dd></div>
      <div><dt>Sorties en sept jours</dt><dd><b class="num">${r.sorties_7j}</b></dd></div>
      <div><dt>Premier choix de l'agent retenu</dt><dd><b class="num">${r.premier_choix}</b> %</dd></div>
    </dl>
    <div class="graphes">
      <figure><figcaption>Lits occupés à midi, en % des lits ouverts</figcaption>
        <svg viewBox="0 0 ${L} ${H}" role="img" aria-label="Taux d'occupation : ${r.jours.map((j) => `${jour.format(new Date(j.date))} ${j.taux} %`).join(', ')}">
          ${[40, 60, 80, 100].map((t) => `<line class="grille" x1="${g}" x2="${L - d}" y1="${y(t)}" y2="${y(t)}"/><text x="${g - 10}" y="${y(t) + 5}" text-anchor="end">${t}</text>`).join('')}
          <line class="seuil" x1="${g}" x2="${L - d}" y1="${y(85)}" y2="${y(85)}"/><text class="seuil-t" x="${L - d}" y="${y(85) - 6}" text-anchor="end">seuil de tension, 85 %</text>
          <polyline class="courbe" points="${pts.map((p) => p.join(',')).join(' ')}"/>
          ${r.jours.map((j, i) => `<g class="point"><rect x="${x(i) - 40}" y="${haut}" width="80" height="${H - haut - bas}" fill="transparent"/><circle cx="${pts[i][0]}" cy="${pts[i][1]}" r="5"/><text class="valeur" x="${pts[i][0]}" y="${pts[i][1] + 24}" text-anchor="middle">${j.taux}</text><title>${j.occupes} lits occupés</title></g>
          <text x="${x(i)}" y="${H - 8}" text-anchor="middle">${i === 6 ? 'maint.' : jour.format(new Date(j.date))}</text>`).join('')}
        </svg></figure>
      <figure><figcaption>Occupation par service, maintenant</figcaption>
        <ul class="barres">${r.services.map((s) => `<li><span>${h(s.nom)}</span><span class="rail"><i style="width: ${s.taux}%"></i></span><span class="num">${s.occupes}/${s.lits}</span></li>`).join('')}</ul></figure>
    </div>`;
}
