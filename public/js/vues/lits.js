/* Page principale de gestion : la liste des lits à gauche, la demande la plus pressée à droite. */
import { ETATS, ORDRE, dessinLit } from '../lit.js';
import { h, duree, leJour, peut } from '../outils.js';
import { actionPrincipale } from '../actions.js';
import { blocDemande } from '../propositions.js';

export const titre = 'Lits';
const f = { q: '', service: '', etat: '' };

export function monter(zone, etat) {
  zone.innerHTML = `
    <div class="entete-vue"><div><h1>Gestion des lits</h1><p id="nombre"></p></div>
      ${peut('sejour.creer') ? '<button class="btn fort" data-nouvelle-arrivee>Nouvelle arrivée</button>' : ''}</div>
    <div class="deux-colonnes"><section>
      <div class="filtres">
        <label><span class="sr">Rechercher</span><input class="saisie" type="search" id="q" placeholder="Lit ou patient" value="${h(f.q)}"></label>
        <label><span class="sr">Service</span><select class="saisie" id="service"><option value="">Tous les services</option>${etat.services.map((s) => `<option value="${s.id}" ${String(s.id) === f.service ? 'selected' : ''}>${h(s.nom)}</option>`).join('')}</select></label>
        <label><span class="sr">État</span><select class="saisie" id="etat"><option value="">Tous les états</option>${ORDRE.map((e) => `<option value="${e}" ${e === f.etat ? 'selected' : ''}>${ETATS[e].nom}</option>`).join('')}</select></label>
      </div>
      <table class="table lits-table"><thead><tr><th>Lit</th><th>Service, chambre</th><th>État</th><th>Patient</th><th><span class="sr">Action</span></th></tr></thead><tbody id="lignes"></tbody></table>
    </section>
    <aside class="panneau"><h2>Demande la plus pressée</h2><div id="demande"></div></aside></div>`;
  const maj = () => {
    f.q = zone.querySelector('#q').value; f.service = zone.querySelector('#service').value; f.etat = zone.querySelector('#etat').value;
    lignes(zone);
  };
  zone.querySelector('.filtres').addEventListener('input', maj);
}

let courant;
export function dessiner(zone, etat) {
  courant = etat;
  lignes(zone);
  const a = etat.admissions.find((x) => x.statut === 'EN_ATTENTE');
  zone.querySelector('#demande').innerHTML = a ? blocDemande(a, { limite: matchMedia('(max-width: 900px)').matches ? 1 : 3 }) + '<p><a class="lien" href="#/admissions">Voir toutes les demandes</a></p>'
    : "<p>Aucune demande en attente.</p>";
}

const RANG = { A_NETTOYER: 0, RESERVE: 1, EN_NETTOYAGE: 2, HORS_SERVICE: 3, DISPONIBLE: 4, OCCUPE: 5 };

function lignes(zone) {
  const service = new Map(courant.services.map((s) => [s.id, s.nom]));
  const q = f.q.trim().toLowerCase();
  const vus = courant.lits.filter((l) => (!f.service || String(l.service_id) === f.service) && (!f.etat || l.etat === f.etat)
    && (!q || l.code.toLowerCase().includes(q) || (l.patient ?? '').toLowerCase().includes(q)))
    .sort((a, b) => RANG[a.etat] - RANG[b.etat] || a.code.localeCompare(b.code));
  zone.querySelector('#nombre').textContent = `${vus.length} ${vus.length > 1 ? 'lits' : 'lit'} sur ${courant.lits.length}, ceux qui demandent une action en premier`;
  zone.querySelector('#lignes').innerHTML = vus.map((l) => `<tr>
    <td><button class="code" data-lit="${l.id}"><span class="mini">${dessinLit(l.etat)}</span><b class="num">${l.code}</b></button></td>
    <td>${h(service.get(l.service_id))}, <span class="num">${String(l.chambre).padStart(3, '0')}</span></td>
    <td><span class="etat ${ETATS[l.etat].cle}">${ETATS[l.etat].nom}</span> <small>${duree(l.depuis)}</small></td>
    <td>${l.patient ? `<a class="lien" href="#/patient?n=${l.sejour_id}">${h(l.patient)}</a>` : ''}${l.sortie_prevue ? `<small>sortie ${leJour(l.sortie_prevue)}</small>` : ''}</td>
    <td>${actionPrincipale(l)}</td></tr>`).join('') || '<tr><td colspan="5">Aucun lit ne correspond. Élargissez les filtres.</td></tr>';
}
