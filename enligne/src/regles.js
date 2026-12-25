/*
 * Mêmes règles que config/litgds.php, app/Enums/EtatLit.php et app/Services/Agent*.php,
 * réécrites en JavaScript pour Cloudflare, qui n'exécute pas PHP.
 */
export const ROLES = { ADMISSION: 'Agent des admissions', MEDECIN: 'Médecin', INFIRMIER: 'Infirmier / cadre de santé', ENTRETIEN: "Agent d'entretien", ADMIN: 'Administrateur' };

const DROITS = {
  'admission.creer': ['ADMISSION', 'MEDECIN'], 'admission.annuler': ['ADMISSION', 'MEDECIN'], 'admission.recalculer': ['ADMISSION', 'MEDECIN', 'INFIRMIER'],
  'proposition.valider': ['MEDECIN', 'INFIRMIER'], 'proposition.refuser': ['MEDECIN', 'INFIRMIER'],
  'lit.installer': ['ADMISSION', 'INFIRMIER'], 'lit.liberer': ['ADMISSION', 'INFIRMIER'], 'lit.sortie': ['MEDECIN', 'INFIRMIER'], 'lit.transfert': ['MEDECIN', 'INFIRMIER'],
  'nettoyage.commencer': ['ENTRETIEN'], 'nettoyage.terminer': ['ENTRETIEN'], 'equipe.gerer': [],
};
export const peut = (role, action) => role === 'ADMIN' || (DROITS[action] ?? []).includes(role);
export const droits = (role) => Object.keys(DROITS).filter((a) => peut(role, a));

export const NOMS = { DISPONIBLE: 'Disponible', RESERVE: 'Réservé', OCCUPE: 'Occupé', A_NETTOYER: 'À nettoyer', EN_NETTOYAGE: 'En nettoyage' };
export const ETATS = Object.keys(NOMS);
export const SUIVANTS = { DISPONIBLE: ['RESERVE'], RESERVE: ['OCCUPE', 'DISPONIBLE'], OCCUPE: ['A_NETTOYER'], A_NETTOYER: ['EN_NETTOYAGE'], EN_NETTOYAGE: ['DISPONIBLE'] };
export const HL7 = { DISPONIBLE: ['U', 'Unoccupied'], RESERVE: ['U', 'Unoccupied'], OCCUPE: ['O', 'Occupied'], A_NETTOYER: ['K', 'Contaminated'], EN_NETTOYAGE: ['H', 'Housekeeping'] };

const POIDS = { service: 50, equipement: 20, equilibre: 15, rotation: 15 };
const SEUILS = { attente: 30, duree: 45, reservation: 60, admission: { URGENTE: 10, HAUTE: 30, NORMALE: 90 }, tension: 85, horizon: 6 };

export class Refus extends Error {
  constructor(message, statut = 409) { super(message); this.statut = statut; }
}

export const minutes = (iso) => Math.floor(Math.abs(Date.now() - new Date(iso)) / 60000);
export function duree(iso) {
  const m = minutes(iso);
  return m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${Math.floor(m / 1440)} j`;
}

/** Agent orienté but : écarte les lits inadaptés, puis note les autres sur 100. */
export function classer(demande, lits, services) {
  const service = (id) => services.find((s) => s.id === id);
  const voulu = service(demande.service_id);
  const marge = Object.fromEntries(services.map((s) => {
    const g = lits.filter((l) => l.service_id === s.id);
    return [s.id, g.filter((l) => l.etat === 'DISPONIBLE').length / Math.max(1, g.length)];
  }));
  const convient = (l) => l.etat === 'DISPONIBLE'
    && (!demande.besoin_isolement || l.isolement) && (!demande.besoin_moniteur || l.moniteur)
    && ['Réanimation', 'Maternité'].every((n) => (service(l.service_id).nom === n) === (voulu.nom === n));

  return lits.filter(convient).map((l) => {
    const proximite = l.service_id === voulu.id ? 1 : service(l.service_id).etage === voulu.etage ? 0.5 : 0.2;
    const inutiles = Number(l.isolement && !demande.besoin_isolement) + Number(l.moniteur && !demande.besoin_moniteur);
    const libre = marge[l.service_id];
    const criteres = [
      { nom: 'Service', points: Math.round(POIDS.service * proximite), max: POIDS.service, raison: { 1: 'service demandé', 0.5: 'autre service, même étage', 0.2: 'autre étage' }[proximite] },
      { nom: 'Équipement', points: Math.round(POIDS.equipement * (1 - inutiles / 2)), max: POIDS.equipement, raison: inutiles ? 'équipement non nécessaire ici' : "exactement ce qu'il faut" },
      { nom: 'Équilibre', points: Math.round(POIDS.equilibre * Math.min(1, libre / 0.4)), max: POIDS.equilibre, raison: `service libre à ${Math.round(libre * 100)} %` },
      { nom: 'Rotation', points: Math.round(POIDS.rotation * Math.min(1, minutes(l.derniere_maj) / 720)), max: POIDS.rotation, raison: `prêt depuis ${duree(l.derniere_maj)}` },
    ];
    return { lit: l, criteres, score: criteres.reduce((t, c) => t + c.points, 0) };
  }).sort((a, b) => b.score - a.score || a.lit.code.localeCompare(b.lit.code));
}

/** Agent fondé sur un modèle : compare l'hôpital aux seuils et signale ce qui traîne. */
export function alertes({ lits, services, demandes, occupationDe }) {
  const r = [];
  const plus = (genre, gravite, titre, detail, cible) => r.push({ genre, gravite, titre, detail, ...cible });
  for (const a of demandes.filter((d) => d.statut === 'EN_ATTENTE')) {
    if (minutes(a.date_demande) >= SEUILS.admission[a.priorite]) plus('admission', a.priorite === 'URGENTE' ? 3 : 2, `Demande n° ${a.id} sans lit`, `${services.find((s) => s.id === a.service_id).nom}, attend depuis ${duree(a.date_demande)}`, { admission_id: a.id });
  }
  for (const l of lits) {
    const m = minutes(l.derniere_maj), d = duree(l.derniere_maj), prevue = occupationDe(l.id)?.sortie_prevue;
    if (l.etat === 'A_NETTOYER' && m >= SEUILS.attente) plus('nettoyage', 2, `${l.code} attend le nettoyage`, `Depuis ${d}`, { lit_id: l.id });
    else if (l.etat === 'EN_NETTOYAGE' && m >= SEUILS.duree) plus('nettoyage', 1, `Nettoyage long sur ${l.code}`, `Commencé il y a ${d}`, { lit_id: l.id });
    else if (l.etat === 'RESERVE' && m >= SEUILS.reservation) plus('reservation', 2, `${l.code} réservé, patient non installé`, `Depuis ${d}`, { lit_id: l.id });
    else if (l.etat === 'OCCUPE' && prevue && new Date(prevue) < Date.now()) plus('sortie', 1, `Sortie à confirmer sur ${l.code}`, `Prévue il y a ${duree(prevue)}`, { lit_id: l.id });
  }
  for (const s of services) {
    const g = lits.filter((l) => l.service_id === s.id);
    const taux = Math.round((100 * g.filter((l) => l.etat === 'OCCUPE').length) / g.length);
    if (taux >= SEUILS.tension) plus('tension', 2, `${s.nom} sous tension`, `${taux} % des lits occupés`, { service_id: s.id });
  }
  return r.sort((a, b) => b.gravite - a.gravite);
}

/** Lits du service qui devraient se libérer dans les six heures, nettoyage compris. */
export function prevision(lits, occupationDe, nettoyage) {
  const limite = Date.now() + (SEUILS.horizon * 60 - nettoyage) * 60000;
  return lits.filter((l) => ['A_NETTOYER', 'EN_NETTOYAGE'].includes(l.etat)
    || (l.etat === 'OCCUPE' && occupationDe(l.id)?.sortie_prevue && new Date(occupationDe(l.id).sortie_prevue) <= limite)).length;
}
