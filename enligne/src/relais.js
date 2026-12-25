/*
 * Relais vers la version Laravel + MySQL.
 * partager.bat ouvre un tunnel Cloudflare sur l'ordinateur de démonstration et envoie son adresse ici toutes les 30 secondes.
 * Tant que ces signaux arrivent, les pages et l'API viennent de Laravel ; sinon le site utilise la version JavaScript.
 */
import { DurableObject } from 'cloudflare:workers';

const SILENCE = 90_000, MEMOIRE = 5_000;
const ADRESSE = /^https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com$/;
const PANNES = [502, 503, 504, 520, 521, 522, 523, 524, 525, 526, 530];

/** Garde la dernière adresse de tunnel reçue. */
export class Relais extends DurableObject {
  noter(adresse) { return this.ctx.storage.put('tunnel', { adresse, vu: Date.now() }); }
  async lire() {
    const t = await this.ctx.storage.get('tunnel');
    return t && Date.now() - t.vu < SILENCE ? t.adresse : null;
  }
}

const relais = (env) => env.RELAIS.get(env.RELAIS.idFromName('unique'));
let connu = { adresse: null, jusque: 0 };

/** Adresse du tunnel ouvert, ou null. Gardée quelques secondes pour ne pas la relire à chaque appel. */
export async function tunnel(env) {
  if (Date.now() > connu.jusque) connu = { adresse: await relais(env).lire(), jusque: Date.now() + MEMOIRE };
  return connu.adresse;
}

const empreinte = async (texte) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte)));

/** Signal envoyé par partager.bat. Renvoie [statut, message]. */
export async function enregistrer(request, env) {
  const cle = (request.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const attendue = Uint8Array.from(env.CLE_RELAIS_SHA256.match(/../g), (x) => parseInt(x, 16));
  if (!crypto.subtle.timingSafeEqual(await empreinte(cle), attendue)) return [403, 'Clé de partage refusée.'];
  const adresse = (await request.text()).slice(0, 200).trim();
  if (!ADRESSE.test(adresse) && !(env.ESSAI_LOCAL && adresse.startsWith('http://127.0.0.1:'))) return [422, 'Adresse de tunnel refusée.'];
  const r = await fetch(`${adresse}/up`, { redirect: 'manual', signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (r?.status !== 200) return [502, 'Le tunnel ne répond pas encore.'];
  await relais(env).noter(adresse);
  connu = { adresse, jusque: Date.now() + MEMOIRE };
  return [200, 'Site public relié.'];
}

/** Réponse de Laravel, avec l'adresse publique à la place de celle du tunnel. Null si le tunnel est tombé. */
export async function relayer(request, adresse) {
  const url = new URL(request.url), hote = new URL(adresse).host;
  const entetes = new Headers(request.headers);
  for (const nom of ['Host', 'X-Forwarded-Host', 'X-Forwarded-For', 'Accept-Encoding']) entetes.delete(nom);
  const ecrit = !['GET', 'HEAD'].includes(request.method);
  const r = await fetch(adresse + url.pathname + url.search, {
    method: request.method, headers: entetes, body: ecrit ? await request.arrayBuffer() : undefined, redirect: 'manual', signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!r || PANNES.includes(r.status)) return null;

  const publique = (t) => t.replaceAll(`https://${hote}`, url.origin).replaceAll(`http://${hote}`, url.origin)
    .replaceAll(`https:\\/\\/${hote}`, url.origin.replaceAll('/', '\\/')).replaceAll(`http:\\/\\/${hote}`, url.origin.replaceAll('/', '\\/'));
  const reponse = new Response(/html|json/.test(r.headers.get('Content-Type') ?? '') ? publique(await r.text()) : r.body, r);
  if (r.headers.has('Location')) reponse.headers.set('Location', publique(r.headers.get('Location')));
  for (const nom of ['Content-Length', 'Content-Encoding']) reponse.headers.delete(nom);
  reponse.headers.set('Cache-Control', 'no-store');
  reponse.headers.set('X-LitGDS', 'laravel-mysql');
  return reponse;
}
