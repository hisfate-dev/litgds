/*
 * Reprend l'interface de la version Laravel pour le site en ligne : mêmes feuilles de style, mêmes scripts, mêmes pages.
 * Usage, avec Laravel lancé en local : node enligne/construire.mjs http://127.0.0.1:8000
 */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const base = process.argv[2] ?? 'http://127.0.0.1:8000';
const ici = fileURLToPath(new URL('.', import.meta.url));
rmSync(`${ici}public`, { recursive: true, force: true });
for (const d of ['css', 'js', 'polices', 'favicon.svg']) cpSync(`${ici}../public/${d}`, `${ici}public/${d}`, { recursive: true });
cpSync(`${ici}salle_client.js`, `${ici}public/js/salle.js`);
mkdirSync(`${ici}src/pages`, { recursive: true });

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
writeFileSync(`${ici}src/pages/connexion.html`, changer(connexion, [
  [/<input type="hidden" name="_token"[^>]*>/g, ''], [jeton, ''], ['href=""', 'href="/"'], ['<h1>Connexion</h1>', '<h1>Connexion</h1>%%erreur%%'], ['name="email" value=""', 'name="email" value="%%email%%"'],
  ["l'adresse et le mot de passe se remplissent.</p>", "l'adresse et le mot de passe se remplissent. Vous entrez dans votre propre salle de démonstration ; ce que vous y faites n'est visible que par ceux à qui vous donnez son lien.</p>"]]));

await lire('/connexion', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _token: jeton, email: 'admin@litgds.test', mot_de_passe: 'litgds-2026' }) });
const application = await lire('/application');
writeFileSync(`${ici}src/pages/application.html`, changer(application, [
  [/<input type="hidden" name="_token"[^>]*>/g, ''], [/name="csrf-token" content="[^"]*"/g, 'name="csrf-token" content="%%csrf%%"'],
  ['Leila Mansouri', '%%nom%%'], [/(<br>)Administrateur/g, '$1%%role%%'], ['>LM<', '>%%initiales%%<'],
  ['<a class="seul-mobile" href="#/equipe">Équipe</a>', '%%equipe%%'],
  [/(<script id="contexte" type="application\/json">)[^<]*/g, '$1%%contexte%%'],
  ['<button type="button" id="nuit">Mode nuit</button>', '<button type="button" id="nuit">Mode nuit</button>\n            <button type="button" id="partager" data-salle="%%salle%%">Copier le lien de la salle</button>\n            <form method="post" action="/recommencer" id="recommencer"><button>Remettre la salle à zéro</button></form>'],
  ['</body>', '<script type="module" src="/js/salle.js"></script>\n</body>']]));
console.log('Interface reprise dans enligne/public et enligne/src/pages.');
