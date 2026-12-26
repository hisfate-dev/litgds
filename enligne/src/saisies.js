/* Vérification des saisies : mêmes règles que les validate() des contrôleurs Laravel. */
import { Refus } from './regles.js';

const vide = (v) => v == null || (typeof v === 'string' && !v.trim());
const facultatif = (regle) => (v, tout) => (vide(v) ? null : regle(v, tout));
const erreur = (message) => { throw message; };

const texte = (max) => (v) => (typeof v === 'string' && v.length <= max ? v.trim() : erreur(`est limité à ${max} caractères`));
const parmi = (...choix) => (v) => (choix.includes(v) ? v : erreur("n'est pas valable"));
const nombre = (min, max, entier = true) => (v) => { const n = Number(v); return (typeof v === 'number' || typeof v === 'string') && n >= min && n <= max && (!entier || Number.isInteger(n)) ? n : erreur(`doit être entre ${min} et ${max}`); };
const ouiNon = (v) => ([true, 1, '1'].includes(v) ? true : [false, 0, '0'].includes(v) ? false : erreur("n'est pas valable"));
ouiNon.defaut = false;
const futur = (v) => (Date.parse(v) > Date.now() ? new Date(v).toISOString() : erreur('doit être dans le futur'));
const naissance = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) && Date.parse(v) <= Date.now() && v > '1900-01-01' ? v : erreur("n'est pas valable"));
const coche = (v) => ([true, 1, '1', 'on', 'yes'].includes(v) ? true : erreur('doit être vérifié'));

const NOMS = { nom: 'nom', prenom: 'prénom', sexe: 'sexe', date_naissance: 'date de naissance', motif: 'motif', service_id: 'service', priorite: 'priorité', tri_niveau: 'niveau de tri', diagnostic: 'diagnostic', tension_dia: 'tension basse', tension_sys: 'tension haute',
  temperature: 'température', spo2: 'saturation', frequence_resp: 'respiration', sortie_compte_rendu: 'compte rendu', sortie_rendez_vous: 'rendez-vous', sortie_prevue: 'sortie prévue', libelle: 'nom et dose', resultat: 'résultat', texte: 'texte', destination: 'destination' };

/** Garde seulement les champs attendus. Lève un refus 422 qui liste toutes les erreurs. */
export function saisir(corps, regles) {
  const erreurs = {}, propre = {};
  for (const [champ, regle] of Object.entries(regles)) {
    try {
      const v = corps[champ] ?? regle.defaut;
      if (vide(v) && !regle.libre) erreur('est obligatoire');
      propre[champ] = regle(v, corps);
    } catch (e) {
      if (typeof e !== 'string') throw e;
      erreurs[champ] = [`Le champ « ${NOMS[champ] ?? champ.replaceAll('_', ' ')} » ${e}.`];
    }
  }
  if (Object.keys(erreurs).length) throw new Refus('Saisie incomplète.', 422, erreurs);
  return propre;
}
const libre = (regle) => Object.assign(facultatif(regle), { libre: true });

export const IDENTITE = { nom: texte(60), prenom: texte(60), sexe: parmi('F', 'M'), date_naissance: libre(naissance), cin: libre(texte(12)), telephone: libre(texte(20)), assurance: libre(texte(30)), contact_nom: libre(texte(80)), contact_telephone: libre(texte(20)), allergies: libre(texte(160)) };
export const CONSTANTES = { temperature: nombre(30, 44, false), pouls: nombre(20, 250), tension_sys: nombre(40, 280), spo2: nombre(50, 100), frequence_resp: nombre(4, 60), oxygene: ouiNon, conscience_alteree: ouiNon, douleur: nombre(0, 10),
  tension_dia: (v, c) => (nombre(20, 180)(v) < Number(c.tension_sys) ? Number(v) : erreur('doit être plus petite que la tension haute')) };
export const ARRIVEE = { voie: parmi('URGENCES', 'PROGRAMMEE'), arrivee_par: parmi('MOYENS_PERSONNELS', 'AMBULANCE', 'AUTRE_HOPITAL'), motif: texte(160) };
export const TRI = { tri_niveau: nombre(1, 5), ...CONSTANTES };
export const SORTIE = { sortie_mode: parmi('DOMICILE', 'AUTRE_HOPITAL', 'CONTRE_AVIS', 'DECES'), diagnostic: texte(200), sortie_compte_rendu: texte(4000), sortie_ordonnance: libre(texte(2000)), sortie_consignes: libre(texte(2000)), sortie_rendez_vous: libre(futur) };
export const DEPART = { documents: coche, effets: coche, dispositifs: coche };
export const PRESCRIPTION = { type: parmi('MEDICAMENT', 'EXAMEN', 'SOIN'), libelle: texte(120), detail: libre(texte(160)) };
export const TRANSPORT = { destination: texte(80), moyen: parmi('FAUTEUIL', 'LIT', 'A_PIED'), urgent: ouiNon };
export const INSTALLATION = { sortie_prevue: libre(futur) };
export const MOTIF = { motif: texte(160) }, NOTE = { texte: texte(1000) }, DIAGNOSTIC = { diagnostic: texte(200) };
export const resultat = (examen) => ({ resultat: examen ? texte(300) : libre(texte(300)) });
/** Une demande de lit. Les services viennent de la salle. */
export const demande = (services) => ({ service_id: (v) => (services.has(Number(v)) ? Number(v) : erreur("n'est pas valable")), priorite: parmi('URGENTE', 'HAUTE', 'NORMALE'), besoin_isolement: ouiNon, besoin_moniteur: ouiNon });
export const TRANSFERT = { motif: libre(texte(160)) };
