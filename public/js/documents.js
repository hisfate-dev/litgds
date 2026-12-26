/* Documents à imprimer : bracelet, étiquette de lit, code famille et papiers de sortie. */
import { adresse, h, laDate, leJour } from './outils.js';
import { SORTIES } from './parcours.js';
import { dessinQr } from './qr.js';

const fenetre = document.querySelector('#document');

/** Les documents que l'étape du séjour permet d'imprimer. */
export function documentsPrets(s) {
  const l = [];
  if (s.dates.decision) l.push(['admission', "Bulletin d'admission"]);
  if (s.sortie) { l.push(['compte-rendu', 'Compte rendu']); if (s.sortie.ordonnance) l.push(['ordonnance', 'Ordonnance']); }
  if (s.dates.sortie_decidee) l.push(['sortie', 'Bulletin de sortie']);
  return l;
}

const papier = (titre, s, corps, signature) => `<article class="papier">
  <header><div><b>Centre hospitalier LitGDS</b><br>${h(s.lits.at(-1)?.service ?? s.demande?.service ?? 'Urgences')}</div><div>Le ${laDate(new Date())}<br>Dossier <span class="num">${s.numero}</span></div></header>
  <h2>${titre}</h2>
  <p class="identite"><b>${h(s.patient.prenom)} ${h(s.patient.nom)}</b>${s.patient.date_naissance ? `, ${s.patient.sexe === 'F' ? 'née' : 'né'} le ${laDate(s.patient.date_naissance)}` : ''}. IPP <span class="num">${s.patient.ipp}</span></p>
  ${corps}<footer><p>${signature}</p><p class="signature">Signature et cachet</p></footer></article>`;
const partie = (titre, texte) => (texte ? `<h3>${titre}</h3><p>${h(texte).replace(/\n/g, '<br>')}</p>` : '');
const ligne = (nom, v) => (v ? `<div><dt>${nom}</dt><dd>${v}</dd></div>` : '');

const MODELES = {
  admission: (s) => papier("Bulletin d'admission", s, `<dl class="faits">${ligne('Arrivée', leJour(s.dates.arrivee))}${ligne('Motif', h(s.motif))}${ligne('Service', h(s.lits[0]?.service ?? s.demande?.service ?? ''))}
    ${ligne('Lit', s.lits[0]?.code)}${ligne('Installé le', s.dates.installation && leJour(s.dates.installation))}${ligne('CIN', h(s.patient.cin ?? ''))}${ligne('Couverture', h(s.patient.assurance ?? ''))}${ligne('À prévenir', h([s.patient.contact_nom, s.patient.contact_telephone].filter(Boolean).join(', ')))}</dl>`, 'Le bureau des admissions'),
  'compte-rendu': (s) => papier("Compte rendu d'hospitalisation", s, `${partie('Motif', s.motif)}${partie('Diagnostic', s.diagnostic)}${partie('Évolution', s.sortie.compte_rendu)}
    ${partie('Examens', s.prescriptions.filter((p) => p.type === 'EXAMEN' && p.soins[0]?.resultat).map((p) => `${p.libelle} : ${p.soins[0].resultat}`).join('\n'))}${partie('Consignes', s.sortie.consignes)}`, `Dr ${h(s.medecin)}`),
  ordonnance: (s) => papier('Ordonnance', s, `${s.patient.allergies ? `<p><b>Allergie : ${h(s.patient.allergies)}</b></p>` : ''}<ul class="lignes">${s.sortie.ordonnance.split('\n').filter((x) => x.trim()).map((x) => `<li>${h(x)}</li>`).join('')}</ul>`, `Dr ${h(s.medecin)}`),
  sortie: (s) => papier('Bulletin de sortie', s, `<dl class="faits">${ligne('Arrivée', leJour(s.dates.arrivee))}${ligne('Sortie', s.dates.sortie ? leJour(s.dates.sortie) : 'à confirmer au départ')}${ligne('Destination', SORTIES[s.sortie_mode])}
    ${ligne('Service', h(s.lits.at(-1)?.service ?? 'Urgences'))}${ligne('Rendez-vous', s.sortie?.rendez_vous && leJour(s.sortie.rendez_vous))}</dl>${partie('Consignes', s.sortie?.consignes)}`, "Le bureau des admissions"),
  bracelet: (s) => `<article class="bracelet">${dessinQr(adresse('application', `#/patient?n=${s.id}`), 'QR code du dossier')}<div><b>${h(s.patient.nom.toUpperCase())} ${h(s.patient.prenom)}</b>
    <p>${s.patient.sexe}${s.patient.date_naissance ? `, ${laDate(s.patient.date_naissance)}` : ''}</p><p class="num">IPP ${s.patient.ipp}<br>N° ${s.numero}</p>${s.patient.allergies ? `<p class="allergie">ALLERGIE : ${h(s.patient.allergies)}</p>` : ''}</div></article>
    <p class="aide">Scanné avec un téléphone, ce code ouvre le dossier. Il faut être connecté avec un compte de l'hôpital.</p>`,
  famille: (s) => `<article class="papier court"><h2>Des nouvelles de ${h(s.patient.prenom)}</h2><div class="code-famille">${dessinQr(adresse('famille', `#${s.code_famille}`), 'QR code de la page famille')}
    <div><p>Scannez ce code, ou ouvrez <b>${h(adresse('famille').replace(/^https?:\/\//, ''))}</b> et tapez :</p><p class="grand num">${s.code_famille.slice(0, 4)} ${s.code_famille.slice(4)}</p>
    <p>Vous verrez le service, la chambre et les heures de visite. Pour toute question médicale, adressez-vous à l'équipe du service.</p></div></div></article>`,
  lit: (l, etat) => `<article class="etiquette-lit">${dessinQr(adresse('application', `#/lit?n=${l.id}`), `QR code du lit ${l.code}`)}<div><b class="num">${l.code}</b><p>${h(etat.services.find((x) => x.id === l.service_id).nom)}<br>chambre ${String(l.chambre).padStart(3, '0')}</p></div></article>
    <p class="aide">À coller au pied du lit. Scanné, ce code ouvre la fiche du lit : installer, nettoyer, signaler une panne.</p>`,
};

export function ouvrirDocument(modele, objet, etat) {
  document.querySelector('#fiche').close();
  fenetre.innerHTML = `<div class="outils-document"><button class="btn fort" id="imprimer">Imprimer</button><button class="fermer" aria-label="Fermer">✕</button></div>${MODELES[modele](objet, etat)}`;
  fenetre.querySelector('#imprimer').addEventListener('click', () => print());
  fenetre.querySelector('.fermer').addEventListener('click', () => fenetre.close());
  fenetre.showModal();
}
