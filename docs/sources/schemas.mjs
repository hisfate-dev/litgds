/* Schémas dessinés en SVG : modèle de données, cycle du lit, architecture. */
const E = '#043a38', V = '#0a6b58', R = '#ad3227', T = '#bfd2cc';
const txt = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.t ?? 11}" font-weight="${o.g ?? 400}" fill="${o.c ?? E}" text-anchor="${o.a ?? 'start'}">${s}</text>`;

export function mcd() {
  const L = 176, h = (c) => 26 + c.length * 15 + 8;
  const t = {
    Role: [0, 0, ['id', 'code', 'libelle']],
    Utilisateur: [262, 0, ['id', 'nom, prenom', 'email', 'mot_de_passe (haché)', 'actif', '#role_id', '#service_id (facultatif)']],
    Service: [786, 0, ['id', 'nom, lettre', 'etage', 'capacite']],
    Patient: [0, 200, ['id', 'identifiant_fictif', 'nom', 'sexe', 'date_naissance']],
    Admission: [262, 200, ['id', 'type (ENTREE, TRANSFERT)', 'priorite', 'statut', 'besoin_isolement', 'besoin_moniteur', 'motif, date_demande', '#patient_id', '#service_id', '#utilisateur_id']],
    Proposition: [524, 200, ['id', 'score, rang', 'criteres (JSON)', 'statut', 'date_proposition', 'date_decision', '#admission_id', '#lit_id', '#valideur_id']],
    Lit: [786, 200, ['id', 'code (ex. B-12)', 'chambre, cote, rang', 'isolement, moniteur', 'etat (5 valeurs)', 'derniere_maj', '#service_id']],
    JournalEvenement: [0, 424, ['id', 'horodatage', 'type_action', 'entite, entite_id', 'description, role', '#utilisateur_id']],
    Occupation: [524, 424, ['id', 'date_entree', 'sortie_prevue', 'date_sortie', '#admission_id', '#lit_id', '#proposition_id']],
    TacheNettoyage: [786, 424, ['id', 'statut', 'date_creation', 'date_debut, date_fin', '#lit_id', '#occupation_id', '#agent_id']],
  };
  const boite = ([n, [x, y, c]]) => `<rect x="${x}" y="${y}" width="${L}" height="${h(c)}" rx="6" fill="#fff" stroke="${E}" stroke-width="1.6"/><path d="M${x} ${y + 22}V${y + 6}a6 6 0 0 1 6-6h${L - 12}a6 6 0 0 1 6 6v16z" fill="${E}"/>${txt(x + 9, y + 15.500, n, { c: '#fff', g: 700, t: 12 })}${c.map((s, i) => txt(x + 9, y + 38 + i * 15, s, { c: i === 0 ? R : s[0] === '#' ? V : E, g: i === 0 || s[0] === '#' ? 650 : 400 })).join('')}`;
  const lien = (d, a, b, m) => `<path d="${d}" fill="none" stroke="${E}" stroke-width="1.4"/>${[a, b].map(([x, y, s, an]) => txt(x, y, s, { t: 10.5, g: 700, c: R, a: an })).join('')}${m ? txt(...m, { t: 10.5, c: '#45625f', a: 'middle' }) : ''}`;
  return `<svg viewBox="-4 -4 970 574">
    ${lien('M176 40H262', [181, 35, '1'], [257, 35, '0..*', 'end'], [219, 54, 'possède'])}
    ${lien('M438 40H786', [443, 35, '0..*'], [781, 35, '0..1', 'end'], [612, 54, 'est affecté à'])}
    ${lien('M350 139V200', [355, 151, '1'], [355, 195, '0..*'], [330, 174, 'crée'])}
    ${lien('M874 94V200', [879, 107, '1'], [879, 195, '0..*'], [846, 150, 'contient'])}
    ${lien('M176 250H262', [181, 245, '1'], [257, 245, '0..*', 'end'], [219, 264, 'concerne'])}
    ${lien('M438 250H524', [443, 245, '1'], [519, 245, '0..*', 'end'], [481, 264, 'génère'])}
    ${lien('M700 250H786', [705, 245, '0..*'], [781, 245, '1', 'end'], [743, 264, 'porte sur'])}
    ${lien('M612 369V424', [617, 382, '1'], [617, 419, '0..1'], [566, 401, 'se concrétise en'])}
    ${lien('M874 339V424', [879, 352, '1'], [879, 419, '0..*'], [846, 385, 'nécessite'])}
    ${lien('M700 480H786', [705, 475, '1'], [781, 475, '0..1', 'end'], [743, 494, 'déclenche'])}
    ${Object.entries(t).map(boite).join('')}
    ${txt(262, 450, 'Rouge : clé primaire', { c: R, g: 650 })}${txt(262, 468, 'Vert, précédé de # : clé étrangère', { c: V, g: 650 })}
    ${txt(262, 490, 'Non tracés, pour la lisibilité :')}${txt(262, 505, 'Utilisateur et Journal, Utilisateur et')}${txt(262, 520, 'Tâche, Service et Admission, Lit')}${txt(262, 535, 'et Occupation (voir les clés #).')}</svg>`;
}

export function cycle(dessinLit) {
  const etapes = [['DISPONIBLE', 'Disponible', 'Validation', 'médecin, infirmier'], ['RESERVE', 'Réservé', 'Installation', 'admissions, infirmier'],
    ['OCCUPE', 'Occupé', 'Sortie ou transfert', 'médecin, infirmier'], ['A_NETTOYER', 'À nettoyer', 'Début du nettoyage', 'entretien'], ['EN_NETTOYAGE', 'En nettoyage']];
  return `<div class="cycle">${etapes.map(([e, n, a, q]) => `<div class="c-lit">${dessinLit(e)}<b>${n}</b></div>${a ? `<div class="c-pas"><b>${a}</b><small>${q}</small><i></i></div>` : ''}`).join('')}</div>
    <p class="c-retour">Fin du nettoyage (entretien) : le lit redevient disponible</p>`;
}

export function architecture() {
  const b = (x, y, w, hh, t, l, plein) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="8" fill="${plein ? E : '#fff'}" stroke="${E}" stroke-width="1.8"/>${txt(x + 12, y + 22, t, { g: 700, t: 13, c: plein ? '#fff' : E })}${l.map((s, i) => txt(x + 12, y + 41 + i * 15.500, s, { t: 11, c: plein ? '#fff' : E })).join('')}`;
  const f = (d) => `<path d="${d}" fill="none" stroke="${E}" stroke-width="1.8" marker-end="url(#f)"/>`;
  return `<svg viewBox="-3 -3 726 306"><defs><marker id="f" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 8 4 0 8z" fill="${E}"/></marker></defs>
    ${b(0, 0, 176, 118, 'Navigateur', ['Pages Blade', 'JavaScript (modules)', 'lit.js dessine les lits', 'relit l’état toutes les 4 s'])}
    ${b(272, 0, 190, 118, 'API Laravel', ['connexion et session', 'jeton CSRF', 'droits selon le rôle', 'vérification des saisies'])}
    ${b(272, 176, 190, 118, 'CycleDuLit', ['une transaction par action', 'verrou sur le lit', 'états permis seulement', 'écriture du journal'], true)}
    ${b(544, 0, 176, 118, 'AgentVeille', ['compare aux seuils', 'alertes', 'prévision à 6 heures', '(lecture seule)'])}
    ${b(544, 176, 176, 118, 'MySQL', ['10 tables', 'clés étrangères', 'SELECT … FOR UPDATE'])}
    ${b(0, 176, 176, 118, 'AgentProposition', ['écarte les lits', 'qui ne conviennent pas', 'note les autres sur 100', 'propose les trois meilleurs'])}
    ${f('M180 48H266')}${f('M268 74H182')}${txt(224, 40, 'actions', { a: 'middle', t: 10.500 })}${txt(224, 90, 'JSON', { a: 'middle', t: 10.500 })}
    ${f('M367 122V170')}${f('M466 59H538')}${f('M632 172V124')}${f('M466 235H538')}${f('M268 235H182')}${txt(224, 227, 'consulte', { a: 'middle', t: 10.500 })}</svg>`;
}
