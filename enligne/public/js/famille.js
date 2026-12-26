/* Espace famille : un code donne le service, la chambre et les heures de visite. */
const formulaire = document.querySelector('#famille'), reponse = document.querySelector('#reponse'), champ = formulaire.elements.code;
const h = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ETAGES = ['Rez-de-chaussée', '1er étage', '2e étage'];

async function chercher() {
  const q = new URLSearchParams({ code: champ.value });
  try {
    const r = await fetch(`${formulaire.dataset.infos}?${q}`, { headers: { Accept: 'application/json' } }), d = await r.json();
    reponse.innerHTML = r.ok ? `<h2>${h(d.prenom)}</h2><p>${h(d.situation)}</p><dl class="faits"><div><dt>Service</dt><dd>${h(d.service)}</dd></div><div><dt>Où</dt><dd>${ETAGES[d.etage]}${d.chambre ? `, chambre ${String(d.chambre).padStart(3, '0')}` : ''}</dd></div>
      <div><dt>Visites</dt><dd>${h(d.visites)}</dd></div></dl><p>Pour des nouvelles de sa santé, adressez-vous à l'équipe du service.</p>` : `<p class="erreur">${h(r.status === 429 ? 'Trop d\'essais. Réessayez dans une minute.' : d.message)}</p>`;
  } catch { reponse.innerHTML = '<p class="erreur">La page ne répond pas. Réessayez dans un instant.</p>'; }
  reponse.hidden = false;
}
formulaire.addEventListener('submit', (e) => { e.preventDefault(); chercher(); });
if (/^#[A-Za-z0-9]{8}$/.test(location.hash)) { champ.value = location.hash.slice(1); chercher(); }
