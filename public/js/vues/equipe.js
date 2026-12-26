/* Comptes et rôles, réservé à l'administrateur. */
import { api, dire, h } from '../outils.js';

export const titre = 'Équipe';
const ROLES = { ADMISSION: 'Agent des admissions', MEDECIN: 'Médecin', INFIRMIER: 'Infirmier / cadre de santé', ENTRETIEN: "Agent d'entretien", BRANCARDIER: 'Brancardier', ADMIN: 'Administrateur' };

export async function monter(zone, etat) {
  zone.innerHTML = `<div class="entete-vue"><div><h1>Équipe</h1><p>Un compte désactivé ne peut plus se connecter ; ses actions passées restent au journal.</p></div></div>
    <div class="deux-colonnes"><table class="table"><thead><tr><th>Nom</th><th>Rôle</th><th>Service</th><th><span class="sr">Action</span></th></tr></thead><tbody></tbody></table>
    <form class="panneau" id="compte"><h2>Ajouter un compte</h2>
      <label class="champ">Prénom<input name="prenom" required maxlength="60"></label><label class="champ">Nom<input name="nom" required maxlength="60"></label>
      <label class="champ">Adresse e-mail<input type="email" name="email" required maxlength="120"></label>
      <label class="champ">Mot de passe (8 caractères ou plus)<input type="password" name="mot_de_passe" required minlength="8" autocomplete="new-password"></label>
      <label class="champ">Rôle<select name="role">${Object.entries(ROLES).map(([c, n]) => `<option value="${c}">${n}</option>`).join('')}</select></label>
      <label class="champ">Service (facultatif)<select name="service_id"><option value="">Tous</option>${etat.services.map((s) => `<option value="${s.id}">${h(s.nom)}</option>`).join('')}</select></label>
      <button class="btn fort">Créer le compte</button></form></div>`;
  const lister = async () => {
    zone.querySelector('tbody').innerHTML = (await api('equipe')).map((u) => `<tr class="${u.actif ? '' : 'inactif'}"><td><b>${h(u.nom)}</b><small>${h(u.email)}</small></td><td>${h(u.role)}</td><td>${h(u.service ?? 'Tous')}</td>
      <td><button class="btn petit" data-compte="${u.id}">${u.actif ? 'Désactiver' : 'Réactiver'}</button></td></tr>`).join('');
  };
  zone.querySelector('tbody').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-compte]');
    if (!b) return;
    try { await api(`equipe/${b.dataset.compte}/bascule`, { methode: 'POST' }); await lister(); } catch (x) { dire(x.message, 'erreur'); }
  });
  zone.querySelector('#compte').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('equipe', { methode: 'POST', corps: Object.fromEntries([...new FormData(e.target)].filter(([, v]) => v !== '')) });
      e.target.reset(); dire('Compte créé.'); await lister();
    } catch (x) { dire(x.message, 'erreur'); }
  });
  await lister();
}
