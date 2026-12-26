/* Schémas dessinés en SVG : modèle de données, cycle du lit, architecture. */
const E = '#043a38', V = '#0a6b58', R = '#ad3227', T = '#bfd2cc';
const txt = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.t ?? 11}" font-weight="${o.g ?? 400}" fill="${o.c ?? E}" text-anchor="${o.a ?? 'start'}">${s}</text>`;

export function mcd() {
  const L = 176, h = (c) => 26 + c.length * 15 + 8;
  const t = {
    Role: [0, 0, ['id', 'code', 'libelle']],
    Utilisateur: [262, 0, ['id', 'nom, prenom', 'email', 'mot_de_passe (haché)', 'actif', '#role_id', '#service_id (facultatif)']],
    JournalEvenement: [524, 0, ['id', 'horodatage', 'type_action', 'entite, entite_id', 'description, role', '#sejour_id', '#utilisateur_id']],
    Service: [786, 0, ['id', 'nom, lettre', 'etage', 'capacite', 'ouvert, ouvert_depuis', 'ouvert_motif']],
    Patient: [0, 200, ['id', 'ipp', 'nom, prenom, sexe', 'date_naissance, cin', 'telephone, assurance', 'contact à prévenir', 'allergies']],
    Sejour: [262, 200, ['id', 'numero, voie', 'arrivee_par, motif', 'etape (6 valeurs)', 'tri_niveau (1 à 5)', 'diagnostic', 'six dates du parcours', 'sortie_mode', 'compte rendu, ordonnance', 'consignes, rendez-vous', 'code_famille', '#patient_id', '#medecin_id']],
    Admission: [524, 200, ['id', 'type (ENTREE, TRANSFERT)', 'priorite', 'statut', 'besoin_isolement', 'besoin_moniteur', 'motif, date_demande', '#sejour_id, #patient_id', '#service_id', '#utilisateur_id']],
    Lit: [786, 200, ['id', 'code (ex. B-12)', 'chambre, cote, rang', 'isolement, moniteur', 'etat (6 valeurs)', 'derniere_maj', '#service_id']],
    Constante: [0, 384, ['id', 'date', 'temperature, pouls', 'tension, spo2', 'frequence_resp, oxygene', 'conscience, douleur', 'score (NEWS2)', '#sejour_id', '#utilisateur_id']],
    Prescription: [262, 476, ['id', 'type (médicament,', '   examen, soin)', 'libelle, detail', 'statut, date', '#sejour_id', '#utilisateur_id']],
    Proposition: [524, 438, ['id', 'score, rang', 'criteres (JSON)', 'statut', 'date_proposition', 'date_decision', '#admission_id, #lit_id', '#valideur_id']],
    Panne: [786, 438, ['id', 'motif', 'date_debut, date_fin', '#lit_id', '#utilisateur_id']],
    NoteSuivi: [0, 588, ['id', 'date, texte', '#sejour_id', '#utilisateur_id']],
    Soin: [262, 654, ['id', 'date, resultat', '#prescription_id', '#utilisateur_id']],
    Occupation: [524, 640, ['id', 'date_entree', 'sortie_prevue', 'date_sortie', '#admission_id, #lit_id', '#proposition_id']],
    TacheNettoyage: [786, 640, ['id', 'statut, date_creation', 'date_debut, date_fin', '#lit_id', '#occupation_id', '#agent_id']],
    Transport: [0, 718, ['id', 'depart, destination', 'moyen, urgent, statut', 'trois dates', '#sejour_id', '#demandeur_id', '#brancardier_id']],
  };
  const boite = ([n, [x, y, c]]) => `<rect x="${x}" y="${y}" width="${L}" height="${h(c)}" rx="6" fill="#fff" stroke="${E}" stroke-width="1.6"/><path d="M${x} ${y + 22}V${y + 6}a6 6 0 0 1 6-6h${L - 12}a6 6 0 0 1 6 6v16z" fill="${E}"/>${txt(x + 9, y + 15.500, n, { c: '#fff', g: 700, t: 12 })}${c.map((s, i) => txt(x + 9, y + 38 + i * 15, s, { c: i === 0 ? R : s[0] === '#' ? V : E, g: i === 0 || s[0] === '#' ? 650 : 400 })).join('')}`;
  const lien = (d, a, b, m) => `<path d="${d}" fill="none" stroke="${E}" stroke-width="1.4"/>${[a, b].map(([x, y, s, an]) => txt(x, y, s, { t: 10.5, g: 700, c: R, a: an })).join('')}${m ? txt(...m, { t: 10.5, c: '#45625f', a: 'middle' }) : ''}`;
  return `<svg viewBox="-4 -4 970 866">
    ${lien('M176 40H262', [181, 35, '1'], [257, 35, '0..*', 'end'], [219, 54, 'possède'])}
    ${lien('M438 40H524', [443, 35, '1'], [519, 35, '0..*', 'end'], [481, 54, 'laisse'])}
    ${lien('M350 139V200', [355, 151, '0..1'], [355, 195, '0..*'], [330, 174, 'suit'])}
    ${lien('M874 124V200', [879, 137, '1'], [879, 195, '0..*'], [846, 166, 'contient'])}
    ${lien('M176 250H262', [181, 245, '1'], [257, 245, '0..*', 'end'], [219, 264, 'vient pour'])}
    ${lien('M438 250H524', [443, 245, '1'], [519, 245, '0..*', 'end'], [481, 264, 'demande'])}
    ${lien('M262 370H219V760M219 440H176M219 625H176M219 760H176', [257, 365, '1', 'end'], [181, 435, '0..*'])}
    ${txt(181, 620, '0..*', { t: 10.500, g: 700, c: R })}${txt(181, 755, '0..*', { t: 10.500, g: 700, c: R })}
    ${lien('M350 429V476', [355, 442, '1'], [355, 471, '0..*'], [322, 457, 'comporte'])}
    ${lien('M350 615V654', [355, 628, '1'], [355, 649, '0..*'], [322, 639, 'exécutée'])}
    ${lien('M612 384V438', [617, 397, '1'], [617, 433, '0..*'], [584, 415, 'génère'])}
    ${lien('M700 480H743V310H786', [705, 475, '0..*'], [781, 305, '1', 'end'])}
    ${lien('M874 339V438', [879, 352, '1'], [879, 433, '0..*'], [840, 390, 'tombe en'])}
    ${lien('M612 592V640', [617, 605, '1'], [617, 635, '0..1'], [566, 620, 'se concrétise en'])}
    ${lien('M700 690H786', [705, 685, '1'], [781, 685, '0..1', 'end'], [743, 704, 'déclenche'])}
    ${Object.entries(t).map(boite).join('')}
    ${txt(262, 782, 'Rouge : clé primaire', { c: R, g: 650 })}${txt(262, 800, 'Vert, précédé de # : clé étrangère', { c: V, g: 650 })}
    ${txt(262, 822, 'Pour garder le schéma lisible, les liens secondaires ne sont pas tracés : auteur de chaque action (#utilisateur_id), service demandé,')}${txt(262, 838, 'lit nettoyé et lit occupé. Les clés # les indiquent.')}</svg>`;
}

export function cycle(dessinLit) {
  const etapes = [['DISPONIBLE', 'Disponible', 'Validation', 'médecin, infirmier'], ['RESERVE', 'Réservé', 'Installation', 'admissions, infirmier'],
    ['OCCUPE', 'Occupé', 'Départ ou transfert', 'infirmier, admissions'], ['A_NETTOYER', 'À nettoyer', 'Début du nettoyage', 'entretien'], ['EN_NETTOYAGE', 'En nettoyage']];
  return `<div class="cycle">${etapes.map(([e, n, a, q]) => `<div class="c-lit">${dessinLit(e)}<b>${n}</b></div>${a ? `<div class="c-pas"><b>${a}</b><small>${q}</small><i></i></div>` : ''}`).join('')}</div>
    <p class="c-retour">Fin du nettoyage (entretien) : le lit redevient disponible</p>
    <p class="c-panne"><span>${dessinLit('HORS_SERVICE')}</span><b>Hors service.</b> Un infirmier ou l'entretien peut retirer un lit vide en cas de panne. Une fois réparé, il passe par le nettoyage avant de resservir.</p>`;
}

export function architecture() {
  const b = (x, y, w, hh, t, l, plein) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="8" fill="${plein ? E : '#fff'}" stroke="${E}" stroke-width="1.8"/>${txt(x + 12, y + 22, t, { g: 700, t: 13, c: plein ? '#fff' : E })}${l.map((s, i) => txt(x + 12, y + 41 + i * 15.500, s, { t: 11, c: plein ? '#fff' : E })).join('')}`;
  const f = (d) => `<path d="${d}" fill="none" stroke="${E}" stroke-width="1.8" marker-end="url(#f)"/>`;
  return `<svg viewBox="-3 -3 726 306"><defs><marker id="f" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 8 4 0 8z" fill="${E}"/></marker></defs>
    ${b(0, 0, 176, 118, 'Navigateur', ['Pages Blade', 'JavaScript (modules)', 'lit.js dessine les lits', 'relit l’état toutes les 4 s'])}
    ${b(272, 0, 190, 118, 'API Laravel', ['connexion et session', 'jeton CSRF', 'droits selon le rôle', 'vérification des saisies'])}
    ${b(272, 176, 190, 118, 'Règles métier', ['ParcoursPatient, CycleDuLit', 'une transaction par action', 'verrou sur le lit', 'écriture du journal'], true)}
    ${b(544, 0, 176, 118, 'AgentVeille', ['compare aux seuils', 'alertes', 'prévision des lits', '(lecture seule)'])}
    ${b(544, 176, 176, 118, 'MySQL', ['17 tables métier', 'clés étrangères', 'SELECT … FOR UPDATE'])}
    ${b(0, 176, 176, 118, 'AgentProposition', ['écarte les lits', 'qui ne conviennent pas', 'note les autres sur 100', 'propose les trois meilleurs'])}
    ${f('M180 48H266')}${f('M268 74H182')}${txt(224, 40, 'actions', { a: 'middle', t: 10.500 })}${txt(224, 90, 'JSON', { a: 'middle', t: 10.500 })}
    ${f('M367 122V170')}${f('M466 59H538')}${f('M632 172V124')}${f('M466 235H538')}${f('M268 235H182')}${txt(224, 227, 'consulte', { a: 'middle', t: 10.500 })}</svg>`;
}

export function parcours() {
  const e = [['Arrivée', 'admissions', 'identité, motif, allergies'], ['Tri', 'infirmier', 'niveau 1 à 5, constantes'], ['Décision', 'médecin', 'domicile ou hospitalisation'],
    ['Lit réservé', 'médecin, infirmier', 'lit choisi parmi trois'], ['Séjour', 'infirmier, médecin', 'soins, examens, transports'], ['Sortie décidée', 'médecin', 'compte rendu, ordonnance'], ['Départ', 'infirmier, admissions', 'le lit part au nettoyage']];
  return `<ol class="parcours-doc">${e.map(([n, q, d], i) => `<li><i>${i + 1}</i><b>${n}</b><small>${q}</small><span>${d}</span></li>`).join('')}</ol>`;
}
