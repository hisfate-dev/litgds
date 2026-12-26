/* Le dossier d'un patient : où il en est, ce qu'il faut faire maintenant, ses soins et tout ce qui s'est passé. */
import { api, h, duree, leJour, laDate, peut, GRAVITE, TRI } from '../outils.js';
import { ETAPES, SORTIES } from '../parcours.js';
import { dessinLit } from '../lit.js';
import { blocDemande } from '../propositions.js';
import * as F from '../formulaires.js';
import { ouvrirDocument, documentsPrets } from '../documents.js';

export const titre = 'Dossier patient';
let s = null, etat = null;

const VENUE = { MOYENS_PERSONNELS: 'par ses moyens', AMBULANCE: 'en ambulance', AUTRE_HOPITAL: "d'un autre hôpital" };
const TYPES = { MEDICAMENT: 'Médicament', EXAMEN: 'Examen', SOIN: 'Soin' };
const numero = () => Number(new URLSearchParams(location.hash.split('?')[1]).get('n'));

export function monter(zone) {
  s = null;
  zone.innerHTML = '<p class="attente">Ouverture du dossier…</p>';
  zone.onclick = (e) => {
    const b = e.target.closest('[data-form], [data-document], [data-resultat]');
    if (!b || !s) return;
    if (b.dataset.document) return ouvrirDocument(b.dataset.document, s, etat);
    if (b.dataset.resultat) return F.formulaireResultat(s.prescriptions.find((p) => p.id === Number(b.dataset.resultat)));
    const lit = s.lits.find((l) => !l.sortie), reserve = s.demande?.propositions.find((p) => p.statut === 'VALIDEE');
    ({
      tri: () => F.formulaireTri(s), constantes: () => F.formulaireConstantes(s), hospitalisation: () => F.formulaireHospitalisation(s, etat), sortie: () => F.formulaireSortie(s),
      depart: () => F.formulaireDepart(s), prescription: () => F.formulairePrescription(s), note: () => F.formulaireNote(s), identite: () => F.formulaireIdentite(s), transport: () => F.formulaireTransport(s),
      installation: () => F.formulaireInstallation(reserve.lit_id, reserve.lit), transfert: () => F.formulaireTransfert(lit.lit_id, lit.code, `${s.patient.prenom} ${s.patient.nom}`, etat, lit.service_id),
    })[b.dataset.form]();
  };
}

export async function dessiner(zone, nouvel) {
  etat = nouvel;
  const n = numero();
  try { s = await api(`sejours/${n}`); } catch (e) { zone.innerHTML = `<p class="attente">${h(e.message)} <a href="#/patients">Revenir aux patients</a></p>`; return; }
  if (n !== numero() || !zone.classList.contains('vue-patient')) return;
  const p = s.patient, soins = !!s.constantes, lit = s.lits.find((l) => !l.sortie), actif = s.etape !== 'SORTI';
  document.title = `LitGDS · ${p.prenom} ${p.nom}`;
  const relevesOuverts = zone.querySelector('details')?.open;
  zone.innerHTML = `
    <p class="retour"><a href="#/patients">Patients</a></p>
    <header class="dossier-tete">
      <div><h1>${h(p.prenom)} ${h(p.nom)}</h1>
        <p>${p.sexe === 'F' ? 'Femme' : 'Homme'}${p.age == null ? ', âge inconnu' : `, ${p.age} ans, ${p.sexe === 'F' ? 'née' : 'né'} le ${laDate(p.date_naissance)}`}. IPP <span class="num">${p.ipp}</span>, dossier <span class="num">${s.numero}</span></p>
        ${p.allergies ? `<p class="allergie">Allergie : ${h(p.allergies)}</p>` : ''}</div>
      <div class="boutons">
        ${actif ? '<button class="btn" data-document="bracelet">Bracelet</button>' : ''}
        ${documentsPrets(s).map(([c, nom]) => `<button class="btn" data-document="${c}">${nom}</button>`).join('')}
        ${actif && peut('patient.modifier') ? '<button class="btn" data-form="identite">Modifier l\'identité</button>' : ''}</div>
      ${lit ? `<button class="dossier-lit" data-lit="${lit.lit_id}" aria-label="Voir le lit ${lit.code}">${dessinLit('OCCUPE')}<span><b class="num">${lit.code}</b>${h(lit.service)}<small>chambre ${String(lit.chambre).padStart(3, '0')}</small></span></button>` : ''}
    </header>
    ${couloir()}
    ${prochaine()}
    <div class="dossier-corps"><div>${soins ? surveillance(actif) + traitements(actif) + notes(actif) : ''}${soins ? '' : sejour()}</div>
      <aside>${soins ? sejour() : ''}${courses(actif)}${famille(actif)}<section><h2>Chronologie</h2><ol class="histoire">${chronologie()}</ol></section>${anterieurs()}</aside></div>`;
  if (relevesOuverts) zone.querySelector('details').open = true;
}

/** Le parcours dessiné comme le plan : six pièces le long d'un couloir. */
function couloir() {
  const d = s.dates, direct = s.voie === 'PROGRAMMEE', sansLit = s.etape !== 'LIT_DEMANDE' && !d.installation && (d.sortie_decidee || d.sortie);
  const pieces = [['Arrivée', d.arrivee], ['Tri', d.tri, direct && 'non nécessaire'], ['Médecin', d.decision ?? (sansLit ? d.sortie_decidee : null)], ['Lit réservé', d.reservation, sansLit && 'non nécessaire'], ['Séjour', d.installation, sansLit && 'non nécessaire'], ['Départ', d.sortie]];
  const ici = { ARRIVE: 1, TRIE: 2, LIT_DEMANDE: s.demande?.statut === 'VALIDEE' ? 4 : 3, HOSPITALISE: 4, SORTIE_DECIDEE: 5, SORTI: -1 }[s.etape];
  return `<ol class="parcours" aria-label="Étapes du séjour">${pieces.map(([nom, quand, saute], i) => {
    const etat = i === ici ? 'ici' : quand ? 'faite' : saute ? 'sautee' : 'a-venir';
    return `<li class="${etat}" ${i === ici ? 'aria-current="step"' : ''}><b>${nom}</b><span>${i === ici && !quand ? 'en cours' : quand ? leJour(quand) : saute || ''}</span></li>`;
  }).join('')}</ol>`;
}

function prochaine() {
  const e = ETAPES[s.etape], bouton = (form, texte, fort = true) => `<button class="btn ${fort ? 'fort' : ''}" data-form="${form}">${texte}</button>`;
  if (s.etape === 'SORTI') return `<section class="prochaine finie"><div><h2>Séjour terminé</h2><p>${SORTIES[s.sortie_mode] ?? ''}, le ${leJour(s.dates.sortie)}.</p></div></section>`;
  const attend = `<p>À faire par ${e.qui}.</p>`;
  let titre, corps = '', boutons = '';
  if (s.etape === 'ARRIVE') { titre = 'Trier le patient'; boutons = peut('sejour.trier') ? bouton('tri', 'Commencer le tri') : attend; }
  if (s.etape === 'TRIE') {
    titre = 'Décision du médecin';
    boutons = peut('sejour.decider') ? bouton('hospitalisation', 'Hospitaliser') + bouton('sortie', 'Laisser sortir', false) : attend;
  }
  if (s.demande) {
    if (s.demande.statut === 'VALIDEE') {
      const r = s.demande.propositions.find((x) => x.statut === 'VALIDEE');
      titre = `Installer le patient en ${r.lit}`;
      boutons = (peut('lit.installer') ? bouton('installation', 'Installer') : "<p>À faire par l'infirmier ou les admissions.</p>") + (peut('lit.liberer') ? `<button class="btn" data-action="lits/${r.lit_id}/reservation" data-methode="DELETE" data-succes="${r.lit} est de nouveau disponible.">Annuler la réservation</button>` : '');
    } else {
      titre = s.demande.type === 'TRANSFERT' ? 'Choisir un lit pour le transfert' : 'Choisir un lit';
      corps = `<div class="panneau">${blocDemande(s.demande)}</div>`;
    }
  } else if (s.etape === 'HOSPITALISE') {
    titre = 'Suivre le patient, puis décider la sortie';
    boutons = (peut('sejour.decider') ? bouton('sortie', 'Décider la sortie') : '') + (peut('lit.transfert') ? bouton('transfert', 'Transférer', false) : '') || attend;
  } else if (s.etape === 'SORTIE_DECIDEE') {
    titre = 'Préparer le départ';
    boutons = (peut('sejour.depart') ? bouton('depart', 'Enregistrer le départ') : attend) + (peut('sejour.decider') ? `<button class="btn" data-action="sejours/${s.id}/sortie" data-methode="DELETE" data-succes="La sortie est annulée.">Annuler la sortie</button>` : '');
  }
  const debut = { ARRIVE: s.dates.arrivee, TRIE: s.dates.tri ?? s.dates.arrivee, LIT_DEMANDE: s.dates.decision, HOSPITALISE: s.dates.installation, SORTIE_DECIDEE: s.dates.sortie_decidee }[s.etape];
  return `<section class="prochaine"><div><h2>${titre}</h2><p>${e.attente} depuis ${duree(debut)}. ${h(s.motif)}.</p></div><div class="boutons">${boutons}</div></section>${corps}`;
}

function surveillance(actif) {
  const c = s.constantes, d = c.at(-1);
  const ajouter = actif && s.etape !== 'ARRIVE' && peut('sejour.surveiller') ? '<button class="btn petit" data-form="constantes">Relever</button>' : '';
  if (!d) return `<section><div class="titre-section"><h2>Surveillance</h2>${ajouter}</div><p>Aucune constante relevée.</p></section>`;
  const courbe = (nom, unite, valeurs, dernier) => {
    const v = valeurs.flat(), min = Math.min(...v), max = Math.max(...v), L = 180, H = 44, y = (x) => 5 + ((max - x) * (H - 10)) / (max - min || 1), x = (i) => 4 + (i * (L - 8)) / Math.max(1, c.length - 1);
    const lignes = (Array.isArray(valeurs[0]) ? [0, 1].map((k) => valeurs.map((t) => t[k])) : [valeurs]).map((l) => `<polyline points="${l.map((t, i) => `${x(i)},${y(t)}`).join(' ')}"/><circle cx="${x(l.length - 1)}" cy="${y(l.at(-1))}" r="3.500"/>`).join('');
    return `<li><span>${nom}</span><b><span class="num">${dernier}</span> ${unite}</b>${c.length > 1 ? `<svg viewBox="0 0 ${L} ${H}" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${lignes}</svg>` : ''}</li>`;
  };
  const [cle, mot] = GRAVITE(d.score), n = (x) => String(x).replace('.', ',');
  return `<section><div class="titre-section"><h2>Surveillance</h2>${ajouter}</div>
    <div class="surveillance"><p class="score-grand ${cle}"><b class="num">${d.score}</b><span>${mot}<small>score NEWS2, sur 20</small></span></p>
    <ul class="courbes">${courbe('Température', '°C', c.map((x) => x.temperature), n(d.temperature))}${courbe('Pouls', '/min', c.map((x) => x.pouls), d.pouls)}
      ${courbe('Tension', 'mmHg', c.map((x) => [x.tension_sys, x.tension_dia]), `${d.tension_sys}/${d.tension_dia}`)}${courbe('Saturation', '%', c.map((x) => x.spo2), d.spo2)}</ul></div>
    <details><summary>Tous les relevés (${c.length})</summary><table class="table releves"><thead><tr><th>Quand</th><th>T°</th><th>Pouls</th><th>Tension</th><th>SpO₂</th><th>Resp.</th><th>Douleur</th><th>Score</th></tr></thead>
    <tbody>${[...c].reverse().map((x) => `<tr><td>${leJour(x.date)}<small>${h(x.par)}</small></td><td>${n(x.temperature)}</td><td>${x.pouls}</td><td>${x.tension_sys}/${x.tension_dia}</td><td>${x.spo2}${x.oxygene ? ' (O₂)' : ''}</td><td>${x.frequence_resp}</td><td>${x.douleur}/10</td><td><span class="etat ${GRAVITE(x.score)[0]} num">${x.score}</span></td></tr>`).join('')}</tbody></table></details></section>`;
}

function traitements(actif) {
  const ligne = (p) => {
    const f = p.soins[0], enCours = p.statut === 'EN_COURS' && actif;
    return `<li class="${p.statut === 'EN_COURS' ? '' : 'finie'}"><div><b>${h(p.libelle)}</b><span class="genre">${TYPES[p.type]}</span><p>${h(p.detail ?? '')}</p>
      ${f?.resultat ? `<p class="resultat">${h(f.resultat)}</p>` : ''}
      <small>${p.statut === 'ARRETEE' ? 'Arrêté. ' : ''}${f ? `${p.type === 'MEDICAMENT' ? `Donné ${p.soins.length} fois, la dernière` : 'Fait'} le ${leJour(f.date)} par ${h(f.par)}` : `Prescrit par ${h(p.par)}, le ${leJour(p.date)}`}</small></div>
      ${enCours ? `<div class="boutons">${peut('soin.realiser') ? (p.type === 'EXAMEN' ? `<button class="btn petit" data-resultat="${p.id}">Saisir le résultat</button>` : `<button class="btn petit" data-action="prescriptions/${p.id}/realisation" data-succes="${p.type === 'MEDICAMENT' ? 'Prise enregistrée.' : 'Soin enregistré.'}">${p.type === 'MEDICAMENT' ? 'Donné' : 'Fait'}</button>`) : ''}
        ${peut('soin.prescrire') ? `<button class="btn petit discret" data-action="prescriptions/${p.id}/arret" data-succes="Prescription arrêtée.">Arrêter</button>` : ''}</div>` : ''}</li>`;
  };
  const p = [...s.prescriptions].sort((a, b) => (a.statut !== 'EN_COURS') - (b.statut !== 'EN_COURS'));
  return `<section><div class="titre-section"><h2>Traitements et examens</h2>${actif && ['TRIE', 'LIT_DEMANDE', 'HOSPITALISE'].includes(s.etape) && peut('soin.prescrire') ? '<button class="btn petit" data-form="prescription">Prescrire</button>' : ''}</div>
    <ul class="traitements">${p.map(ligne).join('') || '<li>Rien de prescrit pour le moment.</li>'}</ul></section>`;
}

const notes = (actif) => `<section><div class="titre-section"><h2>Observations</h2>${actif && s.etape !== 'ARRIVE' && peut('sejour.surveiller') ? '<button class="btn petit" data-form="note">Ajouter</button>' : ''}</div>
  <ul class="observations">${s.notes.map((n) => `<li><p>${h(n.texte)}</p><small>${h(n.par)}, ${leJour(n.date)}</small></li>`).join('') || '<li>Aucune observation.</li>'}</ul></section>`;

function sejour() {
  const p = s.patient, l = (nom, v) => (v ? `<div><dt>${nom}</dt><dd>${v}</dd></div>` : '');
  return `<section><h2>Séjour</h2><dl class="faits">${l('Motif', h(s.motif))}${l('Arrivée', `${s.voie === 'URGENCES' ? 'aux urgences' : 'programmée'}, ${VENUE[s.arrivee_par]}`)}
    ${l('Tri', s.tri_niveau && `niveau ${s.tri_niveau}, ${TRI[s.tri_niveau].toLowerCase()}`)}${l('Diagnostic', h(s.diagnostic ?? ''))}${l('Médecin', h(s.medecin ?? ''))}
    ${s.lits.map((x) => l(x.sortie ? 'Ancien lit' : 'Lit', `<button class="lien num" data-lit="${x.lit_id}">${x.code}</button>, ${h(x.service)}${!x.sortie && x.sortie_prevue ? `<br>sortie prévue ${leJour(x.sortie_prevue)}` : ''}`)).join('')}
    ${l('Couverture', h(p.assurance ?? ''))}${l('CIN', h(p.cin ?? ''))}${l('Téléphone', h(p.telephone ?? ''))}${l('À prévenir', h([p.contact_nom, p.contact_telephone].filter(Boolean).join(', ')))}</dl></section>`;
}

function courses(actif) {
  const mots = { DEMANDE: 'demandé', EN_COURS: 'en cours', TERMINE: 'terminé', ANNULE: 'annulé' }, ouvert = s.transports.some((t) => ['DEMANDE', 'EN_COURS'].includes(t.statut));
  if (!actif && !s.transports.length) return '';
  return `<section><div class="titre-section"><h2>Transports</h2>${actif && !ouvert && peut('transport.demander') ? '<button class="btn petit" data-form="transport">Demander</button>' : ''}</div>
    <ul class="observations">${s.transports.slice(0, 4).map((t) => `<li><p>${h(t.depart)} vers ${h(t.destination)}</p><small>${mots[t.statut]}${t.brancardier ? ` par ${h(t.brancardier)}` : ''}, ${leJour(t.date_fin ?? t.date_debut ?? t.date_demande)}</small>
      ${t.statut === 'DEMANDE' && peut('transport.demander') ? `<button class="btn petit discret" data-action="transports/${t.id}/annulation" data-succes="Transport annulé.">Annuler</button>` : ''}</li>`).join('') || '<li>Aucun transport.</li>'}</ul></section>`;
}

function famille(actif) {
  if (!actif || !peut('famille.gerer')) return '';
  return `<section><div class="titre-section"><h2>Famille</h2>${s.code_famille ? '' : `<button class="btn petit" data-action="sejours/${s.id}/famille" data-succes="Code créé.">Créer un code</button>`}</div>
    ${s.code_famille ? `<p>Avec le code <b class="num">${s.code_famille.slice(0, 4)} ${s.code_famille.slice(4)}</b>, un proche voit le service, la chambre et les heures de visite. Rien de médical.</p>
      <p class="boutons"><button class="btn petit" data-document="famille">Imprimer le code</button><button class="btn petit discret" data-action="sejours/${s.id}/famille" data-methode="DELETE" data-succes="Code retiré.">Retirer</button></p>` : "<p>À créer si le patient est d'accord pour informer ses proches.</p>"}</section>`;
}

/** Journal, constantes, soins et observations réunis, du plus récent au plus ancien. */
function chronologie() {
  const detail = s.constantes ? ['CONSTANTES', 'NOTE', 'PRESCRIPTION', 'PRESCRIPTION_ARRETEE', 'SOIN', 'RESULTAT'] : [];
  const e = s.journal.filter((x) => !detail.includes(x.type)).map((x) => ({ t: x.horodatage, texte: x.description.replace(`, dossier ${s.numero}`, ''), par: x.par }));
  if (s.constantes) {
    s.constantes.forEach((c) => e.push({ t: c.date, texte: `Constantes : score ${c.score}`, par: c.par }));
    s.notes.forEach((n) => e.push({ t: n.date, texte: `« ${n.texte} »`, par: n.par }));
    s.prescriptions.forEach((p) => { e.push({ t: p.date, texte: `Prescrit : ${p.libelle}`, par: p.par }); p.soins.forEach((x) => e.push({ t: x.date, texte: p.type === 'MEDICAMENT' ? `Donné : ${p.libelle}` : `${p.libelle} : ${x.resultat ?? 'fait'}`, par: x.par })); });
  }
  return e.sort((a, b) => new Date(b.t) - new Date(a.t)).map((x) => `<li><time datetime="${x.t}">${leJour(x.t)}</time><span>${h(x.texte)}<small>${h(x.par ?? '')}</small></span></li>`).join('');
}

const anterieurs = () => (s.anterieurs.length ? `<section><h2>Séjours précédents</h2><ul class="observations">${s.anterieurs.map((a) => `<li><a class="lien" href="#/patient?n=${a.id}">${h(a.motif)}</a><small>du ${laDate(a.date_arrivee)}${a.date_sortie ? ` au ${laDate(a.date_sortie)}` : ''}</small></li>`).join('')}</ul></section>` : '');
