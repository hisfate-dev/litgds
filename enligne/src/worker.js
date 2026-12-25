/* Entrée du site : pages, connexion, et passage des appels de l'API à la salle du visiteur. */
import { ROLES, droits } from './regles.js';
import pageConnexion from './pages/connexion.html';
import pageApplication from './pages/application.html';
export { Salle } from './salle.js';

const ID = /^[a-f0-9]{24}$/;
const h = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const remplir = (page, valeurs) => page.replace(/%%(\w+)%%/g, (_, c) => valeurs[c] ?? '');
const ENTETES = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY', 'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};
const html = (corps, statut = 200, plus = {}) => new Response(corps, { status: statut, headers: { ...ENTETES, 'Content-Type': 'text/html; charset=utf-8', ...plus } });
const json = (corps, statut = 200, type = 'application/json') => new Response(statut === 204 ? null : JSON.stringify(corps), { status: statut, headers: { ...ENTETES, 'Content-Type': type } });
const aller = (ou, cookies = []) => { const r = new Response(null, { status: 303, headers: { ...ENTETES, Location: ou } }); cookies.forEach((c) => r.headers.append('Set-Cookie', c)); return r; };
const cookie = (nom, valeur, url, age) => `${nom}=${valeur}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${url.protocol === 'https:' ? '; Secure' : ''}`;
const MOIS = 30 * 86400;

export default {
  async fetch(request, env) {
    const url = new URL(request.url), methode = request.method;
    const biscuits = Object.fromEntries((request.headers.get('Cookie') ?? '').split(/;\s*/).map((c) => c.split('=')));
    const salleId = ID.test(biscuits.salle) ? biscuits.salle : null, jeton = biscuits.session;
    const salle = (id) => env.SALLES.get(env.SALLES.idFromName(id));

    if (methode !== 'GET' && methode !== 'HEAD' && request.headers.get('Origin') !== url.origin) return json({ message: 'Origine refusée.' }, 403);

    if (url.pathname.startsWith('/api/')) {
      if (!salleId || !jeton) return json({ message: 'Connectez-vous.' }, 401);
      const texte = methode === 'GET' ? '' : await request.text();
      if (texte.length > 5000) return json({ message: 'Demande trop longue.' }, 413);
      let corps = null;
      try { corps = texte ? JSON.parse(texte) : null; } catch { return json({ message: 'JSON invalide.' }, 400); }
      const [statut, r, type] = await salle(salleId).api(jeton, request.headers.get('X-CSRF-TOKEN'), methode, url.pathname.slice(5), url.search, corps);
      return json(r, statut, type);
    }

    if (url.pathname === '/connexion' && methode === 'GET') {
      // Un lien partagé fait entrer dans la salle d'un collègue.
      const partagee = url.searchParams.get('salle');
      if (ID.test(partagee)) return aller('/connexion', [cookie('salle', partagee, url, MOIS), cookie('session', '', url, 0)]);
      if (salleId && jeton && (await salle(salleId).qui(jeton))) return aller('/application');
      return html(remplir(pageConnexion, {}));
    }
    if (url.pathname === '/connexion' && methode === 'POST') {
      const f = await request.formData();
      const { success } = await env.LIMITE.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'local' });
      if (!success) return html(remplir(pageConnexion, { erreur: '<p class="erreur" role="alert">Trop de connexions en même temps. Réessayez dans une minute.</p>' }), 429);
      const id = salleId ?? [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('');
      const r = await salle(id).connecter(String(f.get('email') ?? ''), String(f.get('mot_de_passe') ?? ''));
      if (r.erreur) return html(remplir(pageConnexion, { erreur: `<p class="erreur" role="alert">${h(r.erreur)}</p>`, email: h(f.get('email')) }), 422);
      return aller('/application', [cookie('salle', id, url, MOIS), cookie('session', r.jeton, url, 8 * 3600)]);
    }
    if (url.pathname === '/application' && methode === 'GET') {
      const u = salleId && jeton && (await salle(salleId).qui(jeton));
      if (!u) return aller('/connexion');
      const admin = u.role === 'ADMIN';
      return html(remplir(pageApplication, { csrf: u.csrf, nom: h(`${u.prenom} ${u.nom}`), role: h(ROLES[u.role]), initiales: h(u.prenom[0] + u.nom[0]), salle: salleId,
        equipe: admin ? '<a class="seul-mobile" href="#/equipe">Équipe</a>' : '', contexte: JSON.stringify({ droits: droits(u.role), role: u.role }) }));
    }
    if (url.pathname === '/deconnexion' && methode === 'POST') {
      if (salleId) await salle(salleId).deconnecter(jeton);
      return aller('/', [cookie('session', '', url, 0)]);
    }
    if (url.pathname === '/recommencer' && methode === 'POST') {
      if (salleId) await salle(salleId).recommencer(jeton);
      return aller('/connexion', [cookie('session', '', url, 0)]);
    }
    return env.ASSETS.fetch(request);
  },
};
