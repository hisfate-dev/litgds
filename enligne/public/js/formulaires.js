/* Tous les formulaires du parcours. Chacun décrit ses champs ; ouvrir() s'occupe du reste. */
import { api, dire, h, TRI } from './outils.js';
import { actualiser } from './application.js';

const feuille = document.querySelector('#formulaire');

// ---- Petits morceaux de formulaire ----
const texte = (nom, titre, o = {}) => `<label class="champ">${titre}<input name="${nom}" type="${o.type ?? 'text'}" value="${h(o.valeur ?? '')}" ${o.max ? `maxlength="${o.max}"` : ''} ${o.requis ? 'required' : ''} ${o.plus ?? ''}></label>`;
const nombre = (nom, titre, unite, min, max, o = {}) => `<label class="champ">${titre}<span class="avec-unite"><input class="num" name="${nom}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${o.pas ?? 1}" required value="${o.valeur ?? ''}"><span>${unite}</span></span></label>`;
const zoneTexte = (nom, titre, o = {}) => `<label class="champ">${titre}<textarea name="${nom}" rows="${o.lignes ?? 3}" maxlength="${o.max ?? 2000}" ${o.requis ? 'required' : ''}>${h(o.valeur ?? '')}</textarea></label>`;
const liste = (nom, titre, choix, choisi, requis = true) => `<label class="champ">${titre}<select name="${nom}" ${requis ? 'required' : ''}>${choix.map(([v, t]) => `<option value="${h(v)}" ${v === choisi ? 'selected' : ''}>${h(t)}</option>`).join('')}</select></label>`;
const radios = (nom, titre, choix, choisi) => `<fieldset class="choix"><legend>${titre}</legend>${choix.map(([v, t]) => `<label><input type="radio" name="${nom}" value="${v}" ${v === choisi ? 'checked' : ''} required><span>${t}</span></label>`).join('')}</fieldset>`;
const cases = (titre, choix) => `<fieldset class="choix"><legend>${titre}</legend>${choix.map(([n, t]) => `<label><input type="checkbox" name="${n}"><span>${t}</span></label>`).join('')}</fieldset>`;
const cote = (...c) => `<div class="cote-a-cote">${c.join('')}</div>`;

const besoinDeLit = (etat, choisi) => `
  ${liste('service_id', 'Service demandé', etat.services.filter((s) => s.lettre !== 'X').map((s) => [s.id, `${s.nom} (${s.comptes.DISPONIBLE} ${s.comptes.DISPONIBLE > 1 ? 'libres' : 'libre'})`]), choisi)}
  ${radios('priorite', 'Priorité', [['NORMALE', 'Normale'], ['HAUTE', 'Haute'], ['URGENTE', 'Urgente']], 'NORMALE')}
  ${cases('Besoins', [['besoin_isolement', "Chambre d'isolement"], ['besoin_moniteur', 'Moniteur']])}`;

const constantes = (c = {}) => `
  <div class="trois">${nombre('temperature', 'Température', '°C', 30, 44, { pas: 0.1, valeur: c.temperature })}${nombre('pouls', 'Pouls', '/min', 20, 250, { valeur: c.pouls })}${nombre('frequence_resp', 'Respiration', '/min', 4, 60, { valeur: c.frequence_resp })}
  ${nombre('tension_sys', 'Tension haute', 'mmHg', 40, 280, { valeur: c.tension_sys })}${nombre('tension_dia', 'Tension basse', 'mmHg', 20, 180, { valeur: c.tension_dia })}${nombre('spo2', 'Saturation', '%', 50, 100, { valeur: c.spo2 })}</div>
  ${cases('Au moment du relevé', [['oxygene', 'Sous oxygène'], ['conscience_alteree', 'Conscience altérée']])}
  <label class="champ">Douleur, de 0 à 10<input name="douleur" type="range" min="0" max="10" value="${c.douleur ?? 0}" oninput="this.nextElementSibling.textContent = this.value"><output class="num">${c.douleur ?? 0}</output></label>
  <p class="score-direct" id="score" aria-live="polite">Le score de gravité se calcule quand les six mesures sont saisies.</p>`;

/** Même calcul que app/Services/Score.php, pour l'afficher pendant la saisie. */
export function news2(c) {
  const palier = (v, p) => p.find(([max]) => v <= max)[1], I = Infinity;
  return palier(c.frequence_resp, [[8, 3], [11, 1], [20, 0], [24, 2], [I, 3]]) + palier(c.spo2, [[91, 3], [93, 2], [95, 1], [I, 0]]) + (c.oxygene ? 2 : 0)
    + palier(c.tension_sys, [[90, 3], [100, 2], [110, 1], [219, 0], [I, 3]]) + palier(c.pouls, [[40, 3], [50, 1], [90, 0], [110, 1], [130, 2], [I, 3]])
    + (c.conscience_alteree ? 3 : 0) + palier(c.temperature, [[35, 3], [36, 1], [38, 0], [39, 1], [I, 2]]);
}

function lire(formulaire) {
  const f = new FormData(formulaire), corps = Object.fromEntries([...f].filter(([, v]) => v !== ''));
  formulaire.querySelectorAll('input[type=checkbox]').forEach((c) => (corps[c.name] = c.checked));
  return corps;
}

/** Ouvre la feuille, envoie la saisie et garde le formulaire ouvert avec le message en cas de refus. */
function ouvrir({ titre, intro = '', champs, bouton, chemin, methode = 'POST', succes, preparer, pret, apres }) {
  document.querySelector('#fiche').close();
  feuille.innerHTML = `<form><header><h2 tabindex="-1">${titre}</h2><button type="button" class="fermer" aria-label="Fermer">✕</button></header>
    ${intro ? `<p>${intro}</p>` : ''}${champs}<p class="erreur" role="alert" hidden></p><footer><button class="btn fort">${bouton}</button></footer></form>`;
  const formulaire = feuille.querySelector('form'), erreur = feuille.querySelector('.erreur');
  feuille.querySelector('.fermer').addEventListener('click', () => feuille.close());
  if (formulaire.elements.frequence_resp) formulaire.addEventListener('input', () => montrerScore(formulaire));
  formulaire.addEventListener('submit', async (e) => {
    e.preventDefault();
    const envoi = feuille.querySelector('footer .btn.fort');
    envoi.disabled = true;
    try {
      const corps = lire(formulaire);
      const r = await api(chemin, { methode, corps: preparer ? preparer(corps) : corps });
      feuille.close();
      if (succes) dire(typeof succes === 'function' ? succes(r) : succes);
      if (apres) apres(r);
      await actualiser(true);
    } catch (x) {
      erreur.hidden = false;
      erreur.textContent = x.message;
      if (x.message.startsWith('Allergie') && !formulaire.elements.confirmer) erreur.insertAdjacentHTML('afterend', cases('', [['confirmer', "J'ai vérifié, prescrire quand même"]]));
      erreur.scrollIntoView({ block: 'nearest' });
    }
    envoi.disabled = false;
  });
  pret?.(formulaire);
  if (!feuille.open) feuille.showModal();
  feuille.scrollTop = 0;
}

function montrerScore(f) {
  const c = lire(f), noms = ['temperature', 'pouls', 'frequence_resp', 'tension_sys', 'spo2'];
  if (noms.some((n) => c[n] === undefined)) return;
  for (const n of noms) c[n] = Number(c[n]);
  const s = news2(c);
  f.querySelector('#score').innerHTML = `Score de gravité NEWS2 : <b class="num">${s}</b>${s >= 7 ? ', <b>alerte : prévenir le médecin</b>' : s >= 5 ? ', <b>à surveiller de près</b>' : ''}`;
  const niveaux = f.elements.tri_niveau;
  if (niveaux && !f.dataset.choisi) niveaux.value = String(s >= 9 ? 1 : s >= 7 ? 2 : s >= 3 ? 3 : s >= 1 ? 4 : 5);
}

// ---- Arrivée ----
const identite = (p = {}) => `
  ${cote(texte('prenom', 'Prénom', { requis: true, max: 60, valeur: p.prenom }), texte('nom', 'Nom', { requis: true, max: 60, valeur: p.nom }))}
  ${cote(texte('date_naissance', 'Date de naissance', { type: 'date', valeur: p.date_naissance, plus: `min="1901-01-01" max="${new Date().toISOString().slice(0, 10)}"` }), liste('sexe', 'Sexe', [['', 'Choisir'], ['F', 'Femme'], ['M', 'Homme']], p.sexe))}
  ${cote(texte('cin', 'CIN', { max: 12, valeur: p.cin }), texte('telephone', 'Téléphone', { type: 'tel', max: 20, valeur: p.telephone }))}
  ${liste('assurance', 'Couverture médicale', [['', 'Non renseignée'], ...['AMO CNSS', 'AMO CNOPS', 'AMO Tadamon', 'Assurance privée', 'Sans couverture'].map((x) => [x, x])], p.assurance, false)}
  ${cote(texte('contact_nom', 'Personne à prévenir', { max: 80, valeur: p.contact_nom }), texte('contact_telephone', 'Son téléphone', { type: 'tel', max: 20, valeur: p.contact_telephone }))}
  ${texte('allergies', 'Allergies, séparées par des virgules', { max: 160, valeur: p.allergies, plus: 'list="allergies-connues"' })}
  <datalist id="allergies-connues"><option>Pénicilline<option>Aspirine<option>AINS<option>Iode<option>Latex</datalist>`;

export function formulaireArrivee(etat) {
  ouvrir({
    titre: 'Nouvelle arrivée', bouton: "Enregistrer l'arrivée", chemin: 'sejours',
    champs: `${radios('voie', 'Le patient arrive', [['URGENCES', 'aux urgences'], ['PROGRAMMEE', 'pour une hospitalisation programmée']], 'URGENCES')}
      <div class="deja"><label class="champ">Déjà venu ? Chercher son nom, son CIN ou son IPP<input type="search" id="deja" autocomplete="off"></label><ul id="trouves"></ul><input type="hidden" name="patient_id"></div>
      <div id="identite"><button type="button" class="btn petit" id="inconnu">Identité inconnue</button>${identite()}</div>
      ${radios('arrivee_par', 'Venu', [['MOYENS_PERSONNELS', 'par ses moyens'], ['AMBULANCE', 'en ambulance'], ['AUTRE_HOPITAL', "d'un autre hôpital"]], 'MOYENS_PERSONNELS')}
      ${texte('motif', 'Motif de la venue', { requis: true, max: 160 })}
      <div id="programme" hidden>${besoinDeLit(etat)}</div>`,
    preparer: ({ patient_id: id, ...c }) => {
      if (c.voie === 'URGENCES') for (const n of ['service_id', 'priorite', 'besoin_isolement', 'besoin_moniteur']) delete c[n];
      return id ? { patient_id: Number(id), voie: c.voie, arrivee_par: c.arrivee_par, motif: c.motif, ...(c.voie === 'PROGRAMMEE' && { service_id: c.service_id, priorite: c.priorite, besoin_isolement: c.besoin_isolement, besoin_moniteur: c.besoin_moniteur }) } : c;
    },
    succes: (r) => `Dossier ${r.numero} ouvert pour ${r.patient.prenom} ${r.patient.nom}.`,
    apres: (r) => (location.hash = `#/patient?n=${r.id}`),
    pret(f) {
      const id = f.querySelector('#identite'), prog = f.querySelector('#programme'), trouves = f.querySelector('#trouves');
      const activer = (bloc, oui) => { bloc.hidden = !oui; bloc.querySelectorAll('input, select').forEach((c) => (c.disabled = !oui)); };
      activer(prog, false);
      f.querySelectorAll('[name=voie]').forEach((r) => r.addEventListener('change', () => activer(prog, f.elements.voie.value === 'PROGRAMMEE')));
      f.querySelector('#inconnu').addEventListener('click', () => {
        f.elements.prenom.value = 'Inconnu';
        f.elements.nom.value = `X-${Date.now().toString().slice(-4)}`;
        f.elements.sexe.focus();
      });
      let attente;
      f.querySelector('#deja').addEventListener('input', (e) => {
        clearTimeout(attente);
        f.elements.patient_id.value = '';
        activer(id, true);
        const q = e.target.value.trim();
        if (q.length < 2) return (trouves.innerHTML = '');
        attente = setTimeout(async () => {
          const r = await api(`patients?q=${encodeURIComponent(q)}`).catch(() => []);
          trouves.innerHTML = r.map((p) => `<li><button type="button" data-id="${p.id}" ${p.en_cours ? 'disabled' : ''}><b>${h(p.prenom)} ${h(p.nom)}</b> ${p.age ?? '?'} ans, IPP <span class="num">${p.ipp}</span>${p.en_cours ? ' (déjà hospitalisé)' : ''}</button></li>`).join('') || '<li>Aucun dossier trouvé : remplissez son identité.</li>';
        }, 250);
      });
      trouves.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        f.elements.patient_id.value = b.dataset.id;
        activer(id, false);
        trouves.innerHTML = `<li class="choisi">Dossier retrouvé : ${b.innerHTML}</li>`;
      });
    },
  });
}

export const formulaireIdentite = (s) => ouvrir({ titre: 'Identité du patient', champs: identite(s.patient), bouton: 'Enregistrer', chemin: `sejours/${s.id}/identite`, succes: 'Identité mise à jour.' });

// ---- Tri, constantes, décisions ----
export const formulaireTri = (s) => ouvrir({
  titre: `Tri de ${h(s.patient.prenom)} ${h(s.patient.nom)}`, intro: h(s.motif), bouton: 'Enregistrer le tri', chemin: `sejours/${s.id}/tri`, succes: 'Tri enregistré. Le médecin est prévenu.',
  champs: `${constantes()}${radios('tri_niveau', 'Niveau de tri (proposé par le score, à confirmer)', Object.entries(TRI).map(([n, t]) => [n, `<b class="num">${n}</b> ${t}`]))}`,
  pret: (f) => f.querySelectorAll('[name=tri_niveau]').forEach((r) => r.addEventListener('change', () => (f.dataset.choisi = '1'))),
});
export const formulaireConstantes = (s) => ouvrir({ titre: 'Relever les constantes', bouton: 'Enregistrer', chemin: `sejours/${s.id}/constantes`, succes: 'Constantes enregistrées.', champs: constantes() });

export const formulaireHospitalisation = (s, etat) => ouvrir({
  titre: `Hospitaliser ${h(s.patient.prenom)} ${h(s.patient.nom)}`, bouton: 'Hospitaliser et chercher un lit', chemin: `sejours/${s.id}/hospitalisation`, succes: 'Hospitalisation décidée. Des lits sont proposés.',
  champs: `${texte('diagnostic', 'Diagnostic ou hypothèse', { requis: true, max: 200, valeur: s.diagnostic })}${besoinDeLit(etat)}`,
});

export const formulaireSortie = (s) => ouvrir({
  titre: 'Décider la sortie', intro: 'Ces textes deviennent les documents remis au patient.', bouton: 'Valider la sortie', chemin: `sejours/${s.id}/sortie`, succes: 'Sortie décidée. Les documents sont prêts.',
  champs: `${radios('sortie_mode', 'Le patient', [['DOMICILE', 'rentre chez lui'], ['AUTRE_HOPITAL', 'va dans un autre hôpital'], ['CONTRE_AVIS', 'sort contre avis médical'], ['DECES', 'est décédé']], 'DOMICILE')}
    ${texte('diagnostic', 'Diagnostic de sortie', { requis: true, max: 200, valeur: s.diagnostic })}
    ${zoneTexte('sortie_compte_rendu', 'Compte rendu', { requis: true, max: 4000, lignes: 5, valeur: s.sortie?.compte_rendu })}
    ${zoneTexte('sortie_ordonnance', 'Ordonnance de sortie, une ligne par traitement', { valeur: s.sortie?.ordonnance ?? s.prescriptions.filter((p) => p.type === 'MEDICAMENT' && p.statut === 'EN_COURS').map((p) => `${p.libelle} : ${p.detail ?? ''}`).join('\n') })}
    ${zoneTexte('sortie_consignes', 'Consignes au patient', { valeur: s.sortie?.consignes })}
    ${texte('sortie_rendez_vous', 'Rendez-vous de contrôle', { type: 'datetime-local' })}`,
});

export const formulaireDepart = (s) => ouvrir({
  titre: 'Enregistrer le départ', bouton: 'Confirmer le départ', chemin: `sejours/${s.id}/depart`,
  intro: s.lits.some((l) => !l.sortie) ? "Le lit partira aussitôt au nettoyage et l'entretien sera prévenu." : 'Le dossier sera fermé.',
  succes: 'Départ enregistré.',
  champs: cases('À vérifier avant le départ', [['documents', 'Documents remis au patient ou à sa famille'], ['effets', 'Effets personnels rendus'], ['dispositifs', 'Perfusion et bracelet retirés']]),
  pret: (f) => f.querySelectorAll('input[type=checkbox]').forEach((c) => (c.required = true)),
});

// ---- Soins ----
export const formulairePrescription = (s) => ouvrir({
  titre: 'Prescrire', intro: s.patient.allergies ? `<span class="etat urgente">Allergie : ${h(s.patient.allergies)}</span>` : '', bouton: 'Prescrire', chemin: `sejours/${s.id}/prescriptions`, succes: "Prescription enregistrée. L'équipe est prévenue.",
  champs: `${radios('type', 'Type', [['MEDICAMENT', 'Médicament'], ['EXAMEN', 'Examen'], ['SOIN', 'Soin']], 'MEDICAMENT')}${texte('libelle', 'Nom et dose', { requis: true, max: 120 })}${texte('detail', 'Comment et quand', { max: 160 })}`,
});
export const formulaireResultat = (p) => ouvrir({ titre: h(p.libelle), bouton: 'Enregistrer le résultat', chemin: `prescriptions/${p.id}/realisation`, succes: 'Résultat enregistré. Le médecin est prévenu.', champs: zoneTexte('resultat', "Résultat de l'examen", { requis: true, max: 300 }) });
export const formulaireNote = (s) => ouvrir({ titre: 'Ajouter une observation', bouton: 'Ajouter', chemin: `sejours/${s.id}/notes`, succes: 'Observation ajoutée.', champs: zoneTexte('texte', "Ce que l'équipe doit savoir", { requis: true, max: 1000, lignes: 5 }) });

// ---- Lits, courses, afflux ----
export const formulaireInstallation = (litId, code) => ouvrir({
  titre: `Installer le patient en ${code}`, bouton: 'Installer', chemin: `lits/${litId}/installation`, succes: `Patient installé en ${code}.`,
  champs: liste('jours', 'Durée de séjour estimée', [['0.25', 'Quelques heures'], ['1', '1 jour'], ['3', '3 jours'], ['7', '7 jours'], ['', 'Inconnue']], '3', false),
  preparer: (c) => ({ sortie_prevue: c.jours ? new Date(Date.now() + Number(c.jours) * 864e5).toISOString() : null }),
});
export const formulaireTransfert = (litId, code, patient, etat, serviceId) => ouvrir({
  titre: `Transférer ${h(patient)}`, intro: `Le lit ${code} partira au nettoyage quand le patient sera installé ailleurs.`, bouton: 'Chercher un lit', chemin: `lits/${litId}/transfert`,
  succes: 'Transfert demandé. Des lits sont proposés.', champs: `${besoinDeLit(etat, serviceId)}${texte('motif', 'Motif', { max: 160 })}`,
});
export const formulaireTransport = (s) => ouvrir({
  titre: 'Demander un brancardier', bouton: 'Demander le transport', chemin: `sejours/${s.id}/transports`, succes: 'Transport demandé. Les brancardiers sont prévenus.',
  champs: `${texte('destination', 'Destination', { requis: true, max: 80, valeur: s.demande?.propositions.find((p) => p.statut === 'VALIDEE') ? `Lit ${s.demande.propositions.find((p) => p.statut === 'VALIDEE').lit}` : '', plus: 'list="lieux"' })}
    <datalist id="lieux"><option>Radiologie<option>Scanner<option>Échographie<option>Bloc opératoire<option>Sortie de l'hôpital</datalist>
    ${radios('moyen', 'Moyen', [['FAUTEUIL', 'Fauteuil'], ['LIT', 'Lit'], ['A_PIED', 'À pied, accompagné']], 'FAUTEUIL')}${cases('Priorité', [['urgent', 'Urgent']])}`,
});
export const formulairePanne = (lit) => ouvrir({ titre: `Signaler une panne sur ${lit.code}`, intro: 'Ce lit ne sera plus proposé tant qu\'il n\'est pas réparé.', bouton: 'Mettre hors service', chemin: `lits/${lit.id}/panne`, succes: `${lit.code} est hors service.`, champs: texte('motif', 'Que se passe-t-il ?', { requis: true, max: 160 }) });
export const formulaireAfflux = () => ouvrir({
  titre: "Déclencher le plan d'afflux massif", intro: "Douze lits supplémentaires s'ouvrent au rez-de-chaussée et toute l'équipe est prévenue.", bouton: 'Déclencher le plan', chemin: 'afflux', succes: "Plan d'afflux déclenché.",
  champs: texte('motif', "Raison de l'afflux", { requis: true, max: 160 }),
});
