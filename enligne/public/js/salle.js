/* Seulement en ligne : partager sa salle de démonstration, ou la remettre à zéro. */
const lien = document.querySelector('#partager');
lien.addEventListener('click', async () => {
  const adresse = `${location.origin}/connexion?salle=${lien.dataset.salle}`;
  try { await navigator.clipboard.writeText(adresse); lien.textContent = 'Lien copié'; } catch { lien.textContent = adresse; }
  setTimeout(() => (lien.textContent = 'Copier le lien de la salle'), 4000);
});
document.querySelector('#recommencer').addEventListener('submit', (e) => {
  const b = e.target.querySelector('button');
  if (b.dataset.sur) return;
  e.preventDefault();
  b.dataset.sur = '1';
  b.textContent = 'Effacer et recommencer ?';
});
