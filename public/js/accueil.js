import { dessinLit } from './lit.js';

const legende = document.querySelector('#legende');
const postes = [...document.querySelectorAll('.poste')];

postes.forEach((poste) => {
  poste.querySelector('.dessin').innerHTML = dessinLit(poste.dataset.etat);
  const choisir = () => {
    postes.forEach((p) => p.setAttribute('aria-pressed', String(p === poste)));
    legende.textContent = poste.dataset.texte;
    legende.style.setProperty('--i', postes.indexOf(poste));
  };
  poste.addEventListener('click', choisir);
  poste.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && choisir());
});
