/*
 * L'hôpital au début d'une démonstration : 88 lits et dix jours d'activité fictive, calculés à partir
 * d'un instant t0 et d'une graine fixe. Le même t0 redonne exactement les mêmes données :
 * la base n'a donc à garder que t0 et ce qui a changé depuis.
 */
import { classer } from './regles.js';

const SERVICES = [['Urgences', 'A', 0, [2, 2, 2, 1]], ['Réanimation', 'R', 0, [1, 1, 1, 1, 1]], ['Médecine', 'B', 1, [1, 2, 2, 2, 2, 1]], ['Maternité', 'M', 1, [2, 2, 2]], ['Chirurgie', 'C', 2, [2, 2, 2, 2, 1]], ['Cardiologie', 'D', 2, [2, 2, 2, 1]]];
const REPARTITION = { Urgences: [12, 1, 0, 1, 0], Réanimation: [8, 1, 1, 0, 0], Médecine: [14, 4, 1, 1, 0], Maternité: [6, 5, 0, 1, 0], Chirurgie: [9, 6, 0, 1, 2], Cardiologie: [7, 5, 0, 1, 1] };
const EQUIPE = [['Salma', 'Bennis', 'admission', 'ADMISSION', null], ['Youssef', 'Tazi', 'medecin', 'MEDECIN', 3], ['Nadia', 'Chraibi', 'infirmier', 'INFIRMIER', 5], ['Omar', 'Fassi', 'entretien', 'ENTRETIEN', null], ['Leila', 'Mansouri', 'admin', 'ADMIN', null], ['Karim', 'Alami', 'medecin2', 'MEDECIN', 6], ['Hind', 'Ziani', 'infirmier2', 'INFIRMIER', 1], ['Rachid', 'Naciri', 'entretien2', 'ENTRETIEN', null]];
const NOMS = ['El Amrani', 'Bennani', 'Alaoui', 'Berrada', 'El Idrissi', 'Tahiri', 'Skalli', 'Ouazzani', 'Lahlou', 'Kabbaj', 'Sefrioui', 'Benjelloun', 'Cherkaoui', 'Filali', 'Hajji', 'Jabri', 'Kettani', 'Lamrani', 'Mernissi', 'Naji', 'Rami', 'Sabri', 'Slaoui', 'Zerouali'];
const ATTENTES = [12, 41, 24, 34, 7];
const MIN = 60000, JOUR = 1440;

export const TYPES = ['services', 'utilisateurs', 'lits', 'patients', 'admissions', 'propositions', 'occupations', 'taches', 'journal'];

export function creer(t0) {
  const m = Object.fromEntries(TYPES.map((t) => [t, new Map()]));
  let g = 2026;                                               // générateur mulberry32
  const alea = () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const de = (a, b) => a + Math.floor(alea() * (b - a + 1));
  const un = (l) => l[de(0, l.length - 1)];
  const iso = (t) => new Date(t).toISOString();
  const mettre = (type, o) => (m[type].set(o.id, o), o);
  const journal = [];
  let n = 0, sales = 0, tache = 0, prop = 0;

  EQUIPE.forEach(([prenom, nom, email, role, service_id], i) => mettre('utilisateurs', { id: i + 1, prenom, nom, email: `${email}@litgds.test`, role, service_id, actif: true, mdp: null }));
  const agent = (role) => un([...m.utilisateurs.values()].filter((u) => u.role === role)).id;
  const noter = (t, type, entite, cible, description, role, par = agent(role)) => journal.push({ t, type, entite, entite_id: cible, description, utilisateur_id: par, role });

  SERVICES.forEach(([nom, lettre, etage, chambres], s) => {
    const parRangee = chambres.reduce((a, b) => a + b);
    mettre('services', { id: s + 1, nom, lettre, etage, capacite: 2 * parRangee });
    let numero = 0;
    ['haut', 'bas'].forEach((cote, i) => {
      let rang = 0;
      chambres.forEach((nombre, c) => {
        for (let k = 0; k < nombre; k++) {
          mettre('lits', { id: m.lits.size + 1, code: `${lettre}-${String(++numero).padStart(2, '0')}`, service_id: s + 1, chambre: etage * 100 + (s % 2 ? 50 : 0) + i * chambres.length + c + 1,
            cote, rang: ++rang, isolement: nombre === 1, moniteur: nom === 'Réanimation' || (['Urgences', 'Cardiologie'].includes(nom) && cote === 'haut'), etat: 'DISPONIBLE', derniere_maj: iso(t0) });
        }
      });
    });
  });

  const patient = (id, maternite) => mettre('patients', { id, identifiant: `PF-${String(id).padStart(5, '0')}`, sexe: maternite ? 'F' : un(['F', 'M']), nom: `${String.fromCharCode(de(65, 90))}. ${un(NOMS)}`,
    date_naissance: iso(t0 - (maternite ? de(20, 40) * 365 : de(18, 88) * 365 + de(0, 364)) * JOUR * MIN).slice(0, 10) });

  const sejour = (lit, entree, sortie, prevue) => {
    const id = ++n, decision = entree - de(10, 40) * MIN, demande = decision - de(3, 24) * MIN, medecin = agent('MEDECIN');
    patient(id);
    mettre('admissions', { id, type: 'ENTREE', priorite: un(['URGENTE', 'HAUTE', 'NORMALE', 'NORMALE']), statut: sortie ? 'TERMINEE' : 'PLACEE', motif: null, besoin_isolement: lit.isolement, besoin_moniteur: lit.moniteur, date_demande: iso(demande), patient_id: id, service_id: lit.service_id, utilisateur_id: agent('ADMISSION') });
    mettre('propositions', { id: ++prop, admission_id: id, lit_id: lit.id, score: de(74, 97), rang: de(1, 100) <= 78 ? 1 : 2, criteres: [], statut: 'VALIDEE', valideur_id: medecin, date_decision: iso(decision) });
    mettre('occupations', { id, admission_id: id, lit_id: lit.id, date_entree: iso(entree), sortie_prevue: iso(prevue), date_sortie: sortie ? iso(sortie) : null });
    noter(decision, 'RESERVATION', 'Lit', lit.id, `${lit.code} réservé pour la demande n° ${id}`, 'MEDECIN', medecin);
    noter(entree, 'INSTALLATION', 'Lit', lit.id, `Patient installé en ${lit.code}`, 'INFIRMIER');
    if (sortie) noter(sortie, 'SORTIE', 'Lit', lit.id, `${lit.code} à nettoyer : sortie du patient`, 'INFIRMIER');
    return id;
  };
  const nettoyage = (lit, occupation_id, creation, debut, fin) => {
    const qui = agent('ENTRETIEN');
    mettre('taches', { id: ++tache, lit_id: lit.id, occupation_id, agent_id: debut ? qui : null, statut: fin ? 'TERMINEE' : debut ? 'EN_COURS' : 'A_FAIRE', date_creation: iso(creation), date_debut: debut && iso(debut), date_fin: fin && iso(fin) });
    if (debut) noter(debut, 'NETTOYAGE_DEBUT', 'Lit', lit.id, `Nettoyage de ${lit.code} commencé`, 'ENTRETIEN', qui);
    if (fin) noter(fin, 'NETTOYAGE_FIN', 'Lit', lit.id, `${lit.code} propre et disponible`, 'ENTRETIEN', qui);
  };
  /** Séjour terminé dont le lit est redevenu prêt à « pret » ; rend l'heure d'entrée. */
  const sejourPasse = (lit, pret) => {
    const debut = pret - de(16, 38) * MIN, sortie = debut - de(5, 32) * MIN, entree = sortie - de(JOUR, 4 * JOUR) * MIN;
    nettoyage(lit, sejour(lit, entree, sortie, sortie), sortie, debut, pret);
    return entree;
  };

  for (const s of m.services.values()) {
    const etats = ['OCCUPE', 'DISPONIBLE', 'RESERVE', 'A_NETTOYER', 'EN_NETTOYAGE'].flatMap((e, i) => Array(REPARTITION[s.nom][i]).fill(e));
    for (const lit of [...m.lits.values()].filter((l) => l.service_id === s.id)) {
      const etat = etats.splice(de(0, etats.length - 1), 1)[0];
      let depuis, curseur;
      if (etat === 'OCCUPE') {
        depuis = curseur = t0 - de(180, 4 * JOUR) * MIN;
        sejour(lit, depuis, null, t0 + (de(1, 100) <= 30 ? de(-40, 420) : de(600, 4 * JOUR)) * MIN);
      } else if (etat === 'A_NETTOYER' || etat === 'EN_NETTOYAGE') {
        const nettoie = etat === 'EN_NETTOYAGE';
        depuis = t0 - (nettoie ? de(5, 25) : ATTENTES[sales++ % 5]) * MIN;
        const sortie = nettoie ? depuis - de(8, 30) * MIN : depuis;
        curseur = sortie - de(JOUR, 4 * JOUR) * MIN;
        nettoyage(lit, sejour(lit, curseur, sortie, sortie), sortie, nettoie ? depuis : null, null);
      } else {
        depuis = t0 - (etat === 'RESERVE' ? de(8, 40) : de(30, 900)) * MIN;
        curseur = sejourPasse(lit, etat === 'RESERVE' ? depuis - de(60, 400) * MIN : depuis);
      }
      Object.assign(lit, { etat, derniere_maj: iso(depuis) });
      while (curseur > t0 - 10 * JOUR * MIN) curseur = sejourPasse(lit, curseur - de(200, 3200) * MIN);
    }
  }

  // Les demandes du jour
  let num = 2041;
  const demande = (service_id, priorite, isolement, moniteur, quand, statut, motif) => {
    const p = patient(++n, motif.startsWith('Accouchement')), auteur = agent('ADMISSION');
    const a = mettre('admissions', { id: num++, type: 'ENTREE', priorite, statut, motif, besoin_isolement: isolement, besoin_moniteur: moniteur, date_demande: iso(quand), patient_id: p.id, service_id, utilisateur_id: auteur });
    noter(quand, 'DEMANDE', 'Admission', a.id, `Admission demandée n° ${a.id}, ${m.services.get(service_id).nom}`, 'ADMISSION', auteur);
    return a;
  };
  for (const lit of [...m.lits.values()].filter((l) => l.etat === 'RESERVE')) {
    const t = Date.parse(lit.derniere_maj), medecin = agent('MEDECIN');
    const a = demande(lit.service_id, 'HAUTE', lit.isolement, lit.moniteur, t - 12 * MIN, 'VALIDEE', 'Arrivée programmée');
    mettre('propositions', { id: ++prop, admission_id: a.id, lit_id: lit.id, score: 91, rang: 1, criteres: [], statut: 'VALIDEE', valideur_id: medecin, date_decision: lit.derniere_maj });
    noter(t, 'RESERVATION', 'Lit', lit.id, `${lit.code} réservé pour la demande n° ${a.id}`, 'MEDECIN', medecin);
  }
  for (const [s, p, i, mo, min, motif] of [[3, 'URGENTE', false, false, 14, 'Fièvre persistante, passage par les urgences'], [6, 'HAUTE', false, true, 18, 'Surveillance du rythme cardiaque'], [5, 'NORMALE', false, false, 6, 'Intervention programmée demain'], [4, 'HAUTE', false, false, 9, 'Accouchement prévu dans la journée'], [3, 'NORMALE', true, false, 32, 'Isolement préventif']]) {
    const a = demande(s, p, i, mo, t0 - min * MIN, 'EN_ATTENTE', motif);
    classer(a, [...m.lits.values()], [...m.services.values()]).slice(0, 3).forEach((c, r) => mettre('propositions', { id: ++prop, admission_id: a.id, lit_id: c.lit.id, score: c.score, rang: r + 1, criteres: c.criteres, statut: 'PROPOSEE', valideur_id: null, date_decision: null }));
  }

  journal.sort((a, b) => a.t - b.t).forEach(({ t, ...e }, i) => mettre('journal', { id: i + 1, horodatage: iso(t), ...e }));
  return m;
}
