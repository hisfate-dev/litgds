/* Les étapes du parcours, dans l'ordre, et qui fait avancer le patient à chacune. */
import { peut } from './outils.js';

export const ETAPES = {
  ARRIVE: { nom: 'À trier', attente: 'Attend le tri', droit: 'sejour.trier', action: 'Trier', qui: "l'infirmier d'accueil" },
  TRIE: { nom: 'À voir par le médecin', attente: 'Attend le médecin', droit: 'sejour.decider', action: 'Décider', qui: 'le médecin' },
  LIT_DEMANDE: { nom: "En attente d'un lit", attente: 'Attend un lit', droit: 'proposition.valider', action: 'Choisir un lit', qui: 'un soignant' },
  HOSPITALISE: { nom: 'Hospitalisé', attente: 'Hospitalisé', droit: 'sejour.decider', action: 'Décider la sortie', qui: 'le médecin' },
  SORTIE_DECIDEE: { nom: 'Sur le départ', attente: 'Prépare son départ', droit: 'sejour.depart', action: 'Départ', qui: "l'infirmier ou les admissions" },
  SORTI: { nom: 'Sorti', attente: 'Séjour terminé' },
};
export const SORTIES = { DOMICILE: 'Retour à domicile', AUTRE_HOPITAL: 'Transfert vers un autre hôpital', CONTRE_AVIS: 'Sortie contre avis médical', DECES: 'Décès' };

/** Le patient attend-il quelque chose de moi ? */
export function aMoi(s) {
  if (s.etape === 'HOSPITALISE' || s.etape === 'SORTI') return false;
  if (s.etape === 'LIT_DEMANDE' && s.demande_statut === 'VALIDEE') return peut('lit.installer');
  return peut(ETAPES[s.etape].droit);
}
