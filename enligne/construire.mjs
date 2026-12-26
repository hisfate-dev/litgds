/*
 * Reprend l'interface de la version Laravel pour le site en ligne : mêmes feuilles de style, mêmes scripts, mêmes pages.
 * Avant : php artisan litgds:exporter, pour les données de départ.
 * Usage, avec Laravel lancé en local : node enligne/construire.mjs http://127.0.0.1:8000
 */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const base = process.argv[2] ?? 'http://127.0.0.1:8000';
const ici = fileURLToPath(new URL('.', import.meta.url));
for (const d of ['css', 'js', 'polices', 'favicon.svg']) {
  rmSync(`${ici}public/${d}`, { recursive: true, force: true });
  cpSync(`${ici}../public/${d}`, `${ici}public/${d}`, { recursive: true });
}
cpSync(`${ici}salle_client.js`, `${ici}public/js/salle.js`);
mkdirSync(`${ici}public/pages`, { recursive: true });

let biscuits = '';
const lire = async (chemin, options = {}) => {
  const r = await fetch(base + chemin, { redirect: 'manual', ...options, headers: { Cookie: biscuits, ...options.headers } });
  const neufs = r.headers.getSetCookie().map((c) => c.split(';')[0]);
  if (neufs.length) biscuits = [...new Map([...biscuits.split('; ').filter(Boolean), ...neufs].map((c) => [c.split('=')[0], c])).values()].join('; ');
  return r.text();
};
const changer = (page, regles) => regles.reduce((p, [avant, apres]) => {
  if (avant instanceof RegExp ? !avant.test(p) : !p.includes(avant)) throw new Error(`Introuvable dans la page : ${avant}`);
  return p.replaceAll(avant, apres);
}, page.replaceAll(base, ''));

const accueil = await lire('/');
writeFileSync(`${ici}public/index.html`, changer(accueil, [
  [/content="[A-Za-z0-9]{40}"/g, 'content=""'], ['href=""', 'href="/"'],
  ['Patients et données fictifs.</p>', 'Patients et données fictifs. <a href="https://github.com/hisfate-dev/litgds">Code source</a></p>']]));

const connexion = await lire('/connexion');
const jeton = connexion.match(/name="_token" value="([^"]+)"/)[1];
writeFileSync(`${ici}public/pages/connexion.html`, changer(connexion, [
  [/<input type="hidden" name="_token"[^>]*>/g, ''], [jeton, ''], ['href=""', 'href="/"'], ['<h1>Connexion</h1>', '<h1>Connexion</h1>%%erreur%%'], ['name="email" value=""', 'name="email" value="%%email%%"']]));

const famille = await lire('/famille');
writeFileSync(`${ici}public/pages/famille.html`, changer(famille, [[/content="[A-Za-z0-9]{40}"/g, 'content=""'], ['href=""', 'href="/"']]));

await lire('/connexion', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _token: jeton, email: 'admin@litgds.local', mot_de_passe: 'litgds-2026' }) });
const application = await lire('/application');
writeFileSync(`${ici}public/pages/application.html`, changer(application, [
  [/<input type="hidden" name="_token"[^>]*>/g, ''], [/name="csrf-token" content="[^"]*"/g, 'name="csrf-token" content="%%csrf%%"'],
  ['Leila Mansouri', '%%nom%%'], [/(<br>)Administrateur/g, '$1%%role%%'], ['>LM<', '>%%initiales%%<'],
  [/(<script id="contexte" type="application\/json">)[^<]*/g, '$1%%contexte%%'],
  ['<button type="button" id="nuit">Mode nuit</button>', '<button type="button" id="nuit">Mode nuit</button>\n            <button type="button" id="partager" %%admin%%>Copier le lien de la salle</button>\n            <form method="post" action="/recommencer" id="recommencer" %%admin%%><button>Remettre la salle à zéro</button></form>'],
  ['</body>', '<script type="module" src="/js/salle.js"></script>\n</body>']]));
console.log('Interface reprise dans enligne/public et enligne/public/pages.');
