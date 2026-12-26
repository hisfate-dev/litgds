/*
 * Mêmes règles que app/Enums/EtatLit.php, app/Services/Score.php et app/Services/Agent*.php,
 * réécrites en JavaScript pour Cloudflare, qui n'exécute pas PHP.
 * Les réglages (droits, seuils, notifications) viennent de config/litgds.php par reglages.json : ils ne sont écrits qu'une fois.
 */
import reglages from './reglages.json';

export const REGLAGES = reglages;
export const ROLES = REGLAGES.roles;
export const peut = (role, action) => role === 'ADMIN' || (REGLAGES.droits[action] ?? []).includes(role);
export const droits = (role) => Object.keys(REGLAGES.droits).filter((a) => peut(role, a));

export const NOMS = { DISPONIBLE: 'Disponible', RESERVE: 'Réservé', OCCUPE: 'Occupé', A_NETTOYER: 'À nettoyer', EN_NETTOYAGE: 'En nettoyage', HORS_SERVICE: 'Hors service' };
export const ETATS = Object.keys(NOMS);
export const SUIVANTS = { DISPONIBLE: ['RESERVE', 'HORS_SERVICE'], RESERVE: ['OCCUPE', 'DISPONIBLE'], OCCUPE: ['A_NETTOYER'], A_NETTOYER: ['EN_NETTOYAGE', 'HORS_SERVICE'], EN_NETTOYAGE: ['DISPONIBLE'], HORS_SERVICE: ['A_NETTOYER'] };
export const HL7 = { DISPONIBLE: ['U', 'Unoccupied'], RESERVE: ['U', 'Unoccupied'], OCCUPE: ['O', 'Occupied'], A_NETTOYER: ['K', 'Contaminated'], EN_NETTOYAGE: ['H', 'Housekeeping'], HORS_SERVICE: ['C', 'Closed'] };

export class Refus extends Error {
  constructor(message, statut = 409, champs = null) { super(message); this.statut = statut; this.champs = champs; }
}

export const maintenant = () => new Date().toISOString();
export const minutes = (iso) => Math.floor(Math.abs(Date.now() - new Date(iso)) / 60000);
export function duree(iso) {
  const m = minutes(iso);
  return m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${Math.floor(m / 1440)} j`;
}
export const nomComplet = (p) => `${p.prenom} ${p.nom}`;
export const sansAccent = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Score NEWS2 (Royal College of Physicians, 2017), échelle 1 de saturation. */
export function news2(c) {
  const palier = (v, p) => p.find(([max]) => v <= max)[1], I = Infinity;
  return palier(c.frequence_resp, [[8, 3], [11, 1], [20, 0], [24, 2], [I, 3]]) + palier(c.spo2, [[91, 3], [93, 2], [95, 1], [I, 0]]) + (c.oxygene ? 2 : 0)
    + palier(c.tension_sys, [[90, 3], [100, 2], [110, 1], [219, 0], [I, 3]]) + palier(c.pouls, [[40, 3], [50, 1], [90, 0], [110, 1], [130, 2], [I, 3]])
    + (c.conscience_alteree ? 3 : 0) + palier(c.temperature, [[35, 3], [36, 1], [38, 0], [39, 1], [I, 2]]);
}

/** L'allergie du dossier que cette prescription réveille, ou undefined. */
export const allergie = (allergies, texte) => (allergies ?? '').split(',').map((a) => a.trim()).filter(Boolean)
  .find((a) => (REGLAGES.allergies[sansAccent(a)] ?? [sansAccent(a)]).some((mot) => sansAccent(texte).includes(mot)));

/** Agent orienté but : écarte les lits inadaptés, puis note les autres sur 100. */
export function classer(demande, lits, services) {
  const poids = REGLAGES.poids, service = (id) => services.get(id), voulu = service(demande.service_id);
  const ouverts = lits.filter((l) => service(l.service_id).ouvert), marge = {};
  for (const s of services.values()) {
    const g = ouverts.filter((l) => l.service_id === s.id);
    marge[s.id] = g.filter((l) => l.etat === 'DISPONIBLE').length / Math.max(1, g.length);
  }
  const convient = (l) => l.etat === 'DISPONIBLE'
    && (!demande.besoin_isolement || l.isolement) && (!demande.besoin_moniteur || l.moniteur)
    && ['Réanimation', 'Maternité'].every((n) => (service(l.service_id).nom === n) === (voulu.nom === n));

  return ouverts.filter(convient).map((l) => {
    const proximite = l.service_id === voulu.id ? 1 : service(l.service_id).etage === voulu.etage ? 0.5 : 0.2;
    const inutiles = Number(l.isolement && !demande.besoin_isolement) + Number(l.moniteur && !demande.besoin_moniteur);
    const libre = marge[l.service_id];
    const criteres = [
      { nom: 'Service', points: Math.round(poids.service * proximite), max: poids.service, raison: { 1: 'service demandé', 0.5: 'autre service, même étage', 0.2: 'autre étage' }[proximite] },
      { nom: 'Équipement', points: Math.round(poids.equipement * (1 - inutiles / 2)), max: poids.equipement, raison: inutiles ? 'équipement non nécessaire ici' : "exactement ce qu'il faut" },
      { nom: 'Équilibre', points: Math.round(poids.equilibre * Math.min(1, libre / 0.4)), max: poids.equilibre, raison: `service libre à ${Math.round(libre * 100)} %` },
      { nom: 'Rotation', points: Math.round(poids.rotation * Math.min(1, minutes(l.derniere_maj) / 720)), max: poids.rotation, raison: `prêt depuis ${duree(l.derniere_maj)}` },
    ];
    return { lit: l, criteres, score: criteres.reduce((t, c) => t + c.points, 0) };
  }).sort((a, b) => b.score - a.score || a.lit.code.localeCompare(b.lit.code));
}

/** Agent fondé sur un modèle : compare l'hôpital aux seuils et signale ce qui traîne. */
export function alertes({ lits, services, demandes, sejours, occupationDe }) {
  const s = REGLAGES.seuils, r = [];
  const plus = (genre, gravite, titre, detail, cible) => r.push({ genre, gravite, titre, detail, ...cible });
  for (const a of demandes.filter((d) => d.statut === 'EN_ATTENTE')) {
    if (minutes(a.date_demande) >= s.admission[a.priorite]) plus('admission', a.priorite === 'URGENTE' ? 3 : 2, `Demande n° ${a.id} sans lit`, `${a.service}, attend depuis ${duree(a.date_demande)}`, { admission_id: a.id });
  }
  for (const x of sejours) {
    const m = minutes(x.depuis);
    if (x.etape === 'ARRIVE' && m >= s.arrivee) plus('tri', 3, `${x.patient} attend le tri`, `Depuis ${duree(x.date_arrivee)}`, { sejour_id: x.id });
    else if (x.etape === 'TRIE' && x.tri && m > s.tri[x.tri]) plus('medecin', x.tri <= 2 ? 3 : 2, `${x.patient} attend le médecin`, `Tri ${x.tri}, depuis ${duree(x.depuis)}`, { sejour_id: x.id });
    if (x.constante?.score >= s.score) plus('score', 3, `${x.patient} : score ${x.constante.score}`, `Relevé il y a ${duree(x.constante.date)}`, { sejour_id: x.id });
  }
  for (const l of lits) {
    const m = minutes(l.derniere_maj), d = duree(l.derniere_maj), prevue = occupationDe(l.id)?.sortie_prevue;
    if (l.etat === 'A_NETTOYER' && m >= s.nettoyage_attente) plus('nettoyage', 2, `${l.code} attend le nettoyage`, `Depuis ${d}`, { lit_id: l.id });
    else if (l.etat === 'EN_NETTOYAGE' && m >= s.nettoyage_duree) plus('nettoyage', 1, `Nettoyage long sur ${l.code}`, `Commencé il y a ${d}`, { lit_id: l.id });
    else if (l.etat === 'RESERVE' && m >= s.reservation) plus('reservation', 2, `${l.code} réservé, patient non installé`, `Depuis ${d}`, { lit_id: l.id });
    else if (l.etat === 'OCCUPE' && prevue && new Date(prevue) < Date.now()) plus('sortie', 1, `Sortie à confirmer sur ${l.code}`, `Prévue il y a ${duree(prevue)}`, { lit_id: l.id });
  }
  for (const x of services) {
    const g = lits.filter((l) => l.service_id === x.id);
    const taux = Math.round((100 * g.filter((l) => l.etat === 'OCCUPE').length) / g.length);
    if (taux >= s.tension) plus('tension', 2, `${x.nom} sous tension`, `${taux} % des lits occupés`, { service_id: x.id });
  }
  return r.sort((a, b) => b.gravite - a.gravite);
}

/** Lits du service qui devraient se libérer avant la fin de l'horizon, nettoyage compris. */
export function prevision(lits, occupationDe, nettoyage) {
  const limite = Date.now() + (REGLAGES.seuils.horizon_prevision * 60 - nettoyage) * 60000;
  return lits.filter((l) => ['A_NETTOYER', 'EN_NETTOYAGE'].includes(l.etat)
    || (l.etat === 'OCCUPE' && occupationDe(l.id)?.sortie_prevue && new Date(occupationDe(l.id).sortie_prevue) <= limite)).length;
}
