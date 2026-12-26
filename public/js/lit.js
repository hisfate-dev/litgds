/*
 * Le lit vu du dessus. Chaque état se reconnaît à la forme de la literie,
 * et pas seulement à la couleur : c'est l'alphabet visuel de toute l'application.
 */
export const ETATS = {
  DISPONIBLE: { nom: 'Disponible', pluriel: 'Disponibles', cle: 'dispo', signe: 'lit fait, drap rabattu' },
  RESERVE: { nom: 'Réservé', pluriel: 'Réservés', cle: 'reserve', signe: 'lit fait, étiquette posée' },
  OCCUPE: { nom: 'Occupé', pluriel: 'Occupés', cle: 'occupe', signe: 'patient couché' },
  A_NETTOYER: { nom: 'À nettoyer', pluriel: 'À nettoyer', cle: 'sale', signe: 'lit défait' },
  EN_NETTOYAGE: { nom: 'En nettoyage', pluriel: 'En nettoyage', cle: 'menage', signe: 'matelas nu' },
  HORS_SERVICE: { nom: 'Hors service', pluriel: 'Hors service', cle: 'panne', signe: 'lit barré par un ruban' },
};
export const ORDRE = Object.keys(ETATS);

const LITERIE = {
  DISPONIBLE: `
    <rect class="oreiller" x="13" y="13" width="34" height="17" rx="6"/>
    <path class="couverture" d="M5 42h50v48a6 6 0 0 1-6 6H11a6 6 0 0 1-6-6z"/>
    <path class="revers" d="M5 36h50v9L38 45 26 57 5 45z"/>
    <path class="pli" d="M26 57 38 45"/>`,
  RESERVE: `
    <rect class="oreiller" x="13" y="13" width="34" height="17" rx="6"/>
    <path class="couverture" d="M5 42h50v48a6 6 0 0 1-6 6H11a6 6 0 0 1-6-6z"/>
    <path class="revers" d="M5 36h50v9H5z"/>
    <g transform="rotate(-9 30 67)"><rect class="etiquette" x="17" y="58" width="26" height="17" rx="2.5"/>
    <path class="ecrit" d="M22 64h16M22 69.500h10"/></g>`,
  OCCUPE: `
    <rect class="oreiller" x="10" y="12" width="40" height="20" rx="7"/>
    <circle class="tete" cx="30" cy="23" r="8.500"/>
    <path class="couverture" d="M5 41c7 0 8-6 25-6s18 6 25 6v49a6 6 0 0 1-6 6H11a6 6 0 0 1-6-6z"/>
    <path class="revers" d="M5 41c7 0 8-6 25-6s18 6 25 6v6c-7 0-8-5-25-5s-18 5-25 5z"/>
    <path class="corps" d="M19 55c-2 11-1 22 2 34M41 55c2 11 1 22-2 34M30 68v20"/>`,
  A_NETTOYER: `
    <rect class="oreiller" x="8" y="14" width="33" height="16" rx="6" transform="rotate(-17 24 22)"/>
    <path class="couverture" d="M55 49c-6 5-11-3-18 2s-4 11-12 13-8 9-13 11 2 9-3 13c2 5 6 8 10 8h30a6 6 0 0 0 6-6z"/>
    <path class="pli" d="M48 57c-7 5-6 12-15 16M51 71c-8 2-10 10-19 12M27 73c1 5-3 7-6 13"/>`,
  EN_NETTOYAGE: `
    <path class="rayures" d="M5 24 22 7M5 41 39 7M5 58 55 8M5 75 55 25M5 91 55 42M17 96 55 59M34 96 55 76"/>
    <g class="mousse"><circle cx="24" cy="44" r="9"/><circle cx="37" cy="52" r="6.500"/><circle cx="27" cy="60" r="5"/></g>
    <path class="reflet" d="M19.500 42a5 5 0 0 1 4-3.500"/>`,
  HORS_SERVICE: `
    <rect class="oreiller" x="13" y="13" width="34" height="17" rx="6"/>
    <g class="ruban"><path d="M5 40 55 72v12L5 52z"/><path d="M55 40 5 72v12l50-32z"/></g>
    <path class="ecrit" d="M12 48l5 3M24 56l5 3M36 63l5 3M48 48l-5 3M36 56l-5 3M24 63l-5 3"/>`,
};

export function dessinLit(etat, options = {}) {
  const titre = options.titre ? `<title>${options.titre}</title>` : '';
  return `<svg class="lit lit-${ETATS[etat].cle}" viewBox="0 0 60 102" ${options.titre ? 'role="img"' : 'aria-hidden="true"'}>${titre}
    <rect class="tete-de-lit" x="1.500" y="1" width="57" height="6" rx="2.500"/>
    <rect class="matelas" x="4" y="5" width="52" height="92" rx="7"/>${LITERIE[etat]}
    <rect class="cadre" x="4" y="5" width="52" height="92" rx="7"/></svg>`;
}
