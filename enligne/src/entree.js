/* Entrée du site : la version Laravel + MySQL quand son tunnel est ouvert, sinon la version JavaScript (worker.js). */
import secours, { Annuaire, Salle } from './worker.js';
import { Relais, enregistrer, relayer, tunnel } from './relais.js';
export { Annuaire, Salle, Relais };

const json = (message, status) => Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), lecture = ['GET', 'HEAD'].includes(request.method);
    if (url.pathname === '/relais') return request.method === 'POST' ? json(...(await enregistrer(request, env)).reverse()) : json('Page introuvable.', 404);

    const adresse = await tunnel(env);
    if (!adresse) return secours.fetch(request, env, ctx);
    if (!lecture && request.headers.get('Origin') !== url.origin) return json('Origine refusée.', 403);
    const reponse = await relayer(request, adresse);
    if (reponse) return reponse;
    // Une action en cours ne change pas de base en silence : seules les pages passent à la version de secours.
    return lecture && !url.pathname.startsWith('/api/') ? secours.fetch(request, env, ctx) : json('La liaison est coupée. Réessayez dans un instant.', 503);
  },
};
