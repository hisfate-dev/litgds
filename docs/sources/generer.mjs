/* Produit les PDF des trois livrables. Usage : node docs/sources/generer.mjs "https://figma…" */
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dessinLit as brut, ORDRE } from '../../public/js/lit.js';
import { mcd, cycle, architecture, parcours } from './schemas.mjs';
import * as contenus from './contenus.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const ici = fileURLToPath(new URL('.', import.meta.url));
const manque = (t) => `<span class="manque">${t}</span>`;
const lien = (u, t) => (u ? `<a href="${u}">${u}</a>` : manque(t));
const [figma] = process.argv.slice(2);
const css = readFileSync(`${ici}../../public/css/base.css`, 'utf8').replace(/@font-face[^}]*}/g, '').match(/:root \{[^}]*}|\.lit[^{]*\{[^}]*}/g).join('\n');
const outils = {
  filiere: 'Génie digital en santé', figma: lien(figma || 'https://www.figma.com/design/hI1OFMKwnqv7ieOedKrt0Y'), github: lien('https://github.com/hisfate-dev/litgds'), site: lien('https://litgds.hisfate.workers.dev'),
  lit: brut, mcd, parcours, architecture, cycle: () => cycle(brut),
  image: (n, l) => `<figure class="seule"><img src="../captures/${n}.png"><figcaption>${l}</figcaption></figure>`,
  duo: (n, l) => `<figure><div class="duo"><img src="../captures/${n}.png"><img src="../captures/${n}-mobile.png"></div><figcaption>${l}</figcaption></figure>`,
};
const couverture = (titre, sous) => `<section class="couv"><div class="logos"><img src="um6ss.png"><img src="esmise.png"></div>
  <h1>LitGDS</h1><p class="sous">Plateforme de gestion dynamique des lits hospitaliers</p><p class="quoi">${titre}</p><p>${sous}</p>
  <div class="rang-lits">${ORDRE.map((e) => brut(e)).join('')}</div>
  <div class="ident"><div><b>Binôme</b>SENHAJI Anas<br>BAYAD Abdalalim</div><div><b>Encadrante</b>Pr. MAHDAOUI Mariam</div><div><b>Filière</b>${outils.filiere}</div><div><b>Module</b>Projet Développement Web – GDS, 2026–2027</div><div><b>Établissement</b>UM6SS, Université Mohammed VI des Sciences et de la Santé</div></div></section>`;

const nav = await chromium.launch();
await Promise.all(Object.entries(contenus).map(async ([nom, f]) => {
  const { titre, sous, corps } = f(outils);
  const html = `${ici}.${nom}.html`;
  writeFileSync(html, `<!doctype html><html lang="fr"><meta charset="utf-8"><title>LitGDS – ${titre}</title><link rel="stylesheet" href="style.css"><style>${css}</style>${couverture(titre, sous)}${corps}</html>`);
  const page = await nav.newPage();
  await page.goto(`file://${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: `${ici}../livrables/${nom}.pdf`, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: `<div style="width:100%;padding:0 18mm;font:8px sans-serif;color:#45625f;display:flex;justify-content:space-between"><span>LitGDS, ${titre}</span><span class="pageNumber"></span></div>` });
  rmSync(html);
}));
await nav.close();
