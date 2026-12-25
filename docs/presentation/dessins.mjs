/* Illustrations de la présentation, dessinées avec les lits de l'application. Usage : node dessins.mjs dossier */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dessinLit, ORDRE } from '../../public/js/lit.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const sortie = process.argv[2];
const css = readFileSync(new URL('../../public/css/base.css', import.meta.url), 'utf8').replace(/@font-face[^}]*}/g, '').match(/:root \{[^}]*}|\.lit[^{]*\{[^}]*}/g).join('\n');
const E = '#043a38', F = '#e6efec', K = '#d3e2dd', V = '#11a084', B = '#4a86e8', C = '#ee6c5f', A = '#e0a93b', W = '#fbfdfc';
const lit = (etat, x, y, w, plus = '') => dessinLit(etat).replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${w * 1.7}" style="width:${w}px;height:${w * 1.7}px" ${plus} `);
const page = (corps) => `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" style="display:block">${corps}</svg>`;
const pt = (cx, cy, r, deg) => { const a = (deg * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
const arc = (cx, cy, r, a, b) => { const [x, y] = pt(cx, cy, r, a), [u, v] = pt(cx, cy, r, b); return `M${x} ${y}A${r} ${r} 0 0 1 ${u} ${v}`; };
const fleche = (x, y, deg, c, t = 20) => `<path d="M0 0L${-t * 1.4} ${-t}V${t}z" fill="${c}" transform="translate(${x} ${y}) rotate(${deg})"/>`;
const rangee = (y, l, etats, n = 13) => Array.from({ length: n }, (_, i) => lit(etats[i % etats.length], 35 + i * 145, y, l)).join('');
const D = { ORDRE, MIX: ['OCCUPE', 'DISPONIBLE', 'OCCUPE', 'RESERVE', 'A_NETTOYER', 'OCCUPE', 'DISPONIBLE', 'EN_NETTOYAGE', 'OCCUPE', 'OCCUPE', 'RESERVE', 'DISPONIBLE', 'A_NETTOYER'] };

const dessins = {
  couverture: page(rangee(892, 110, D.MIX)),
  merci: page(rangee(790, 110, D.MIX)),
  cycle: (() => {
    const cx = 1290, cy = 560, r = 370, coul = [B, C, A, A, V];
    return page(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${K}" stroke-width="86"/>`
      + [0, 1, 2, 3, 4].map((i) => { const a = -90 + 72 * i + 21, b = a + 29, [x, y] = pt(cx, cy, r, b + 4); return `<path d="${arc(cx, cy, r, a, b)}" fill="none" stroke="${coul[i]}" stroke-width="16" stroke-linecap="round"/>${fleche(x, y, b + 92, coul[i], 24)}`; }).join('')
      + ORDRE.map((e, i) => { const [x, y] = pt(cx, cy, r, -90 + 72 * i); return `<rect x="${x - 72}" y="${y - 104}" width="144" height="208" rx="26" fill="${F}"/>` + lit(e, x - 53, y - 90, 106); }).join(''));
  })(),
  service: (() => {
    const L = 425, x0 = 110, mur = `stroke="${E}" stroke-width="10" fill="none" stroke-linecap="square"`;
    let s = `<rect x="110" y="300" width="1700" height="400" fill="${W}"/><rect x="110" y="700" width="1700" height="170" fill="${K}"/><path d="M110 700V300H1810V700M110 870H1810" ${mur}/>`;
    for (let i = 0; i < 4; i++) { const x = x0 + i * L; s += `${i ? `<path d="M${x} 300V700" ${mur}/>` : ''}<path d="M${x} 700H${x + 150}M${x + 275} 700H${x + L}" ${mur}/>`; }
    const porte = (i) => x0 + i * L + 212;
    s += `<path d="M60 790H${porte(0) - 40}Q${porte(0)} 790 ${porte(0)} 750V690` + [1, 2, 3].map((i) => `M${porte(i - 1) + 34} 690V750Q${porte(i - 1) + 34} 790 ${porte(i - 1) + 74} 790H${porte(i) - 40}Q${porte(i)} 790 ${porte(i)} 750V690`).join('') + `M${porte(3) + 34} 690V750Q${porte(3) + 34} 790 ${porte(3) + 74} 790H1850" fill="none" stroke="${C}" stroke-width="9" stroke-dasharray="4 20" stroke-linecap="round"/>`;
    for (let i = 0; i < 4; i++) s += fleche(porte(i), 672, -90, C, 17);
    s += fleche(1875, 790, 0, C, 17);
    s += `<g transform="translate(395 330)"><rect width="110" height="140" rx="12" fill="#fff" stroke="${E}" stroke-width="5"/><rect x="33" y="-14" width="44" height="28" rx="8" fill="${E}"/><path d="M22 44H88M22 70H88M22 96H64" stroke="${B}" stroke-width="7" stroke-linecap="round"/></g>`;
    s += lit('RESERVE', 838, 322, 92) + lit('OCCUPE', 1263, 322, 92) + lit('EN_NETTOYAGE', 1688, 322, 92);
    return page(s);
  })(),
  points: (() => {
    const x = 820, w = 420, y = [430, 710, 822, 906, 990], coul = [V, B, C, A];
    let s = `<rect x="${x - 26}" y="196" width="${w + 52}" height="34" rx="14" fill="${E}"/><rect x="${x}" y="215" width="${w}" height="785" rx="42" fill="#f3f6f4"/><clipPath id="m"><rect x="${x}" y="215" width="${w}" height="785" rx="42"/></clipPath><g clip-path="url(#m)">`;
    coul.forEach((c, i) => { s += `<path d="M${x} ${y[i]}h${w}V${y[i + 1] + 14}H${x}z" fill="${c}"/>`; });
    for (let i = 1; i < 4; i++) s += `<path d="M${x} ${y[i]}h${w}" stroke="#fff" stroke-width="7"/>`;
    s += `<path d="M${x} 385h${w}v45H${x}z" fill="#fff"/></g><rect x="${x + 70}" y="258" width="280" height="104" rx="34" fill="#fff" stroke="${E}" stroke-width="7"/><rect x="${x}" y="215" width="${w}" height="785" rx="42" fill="none" stroke="${E}" stroke-width="11"/>`;
    coul.forEach((c, i) => { const m = (y[i] + y[i + 1]) / 2; s += `<path d="M${x + w + 14} ${m}H1310" stroke="${E}" stroke-width="4"/><circle cx="1310" cy="${m}" r="9" fill="${c}" stroke="${E}" stroke-width="4"/>`; });
    return page(s);
  })(),
  horloge: (() => {
    const cx = 700, cy = 600, r = 270;
    const part = (a, b, c) => { const [x, y] = pt(cx, cy, r, a - 90), [u, v] = pt(cx, cy, r, b - 90); return `<path d="M${cx} ${cy}L${x} ${y}A${r} ${r} 0 0 1 ${u} ${v}z" fill="${c}"/>`; };
    let s = part(0, 60, V) + part(60, 180, B) + part(180, 270, A) + part(270, 359.99, C) + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${W}" stroke-width="12"/>`;
    for (let i = 0; i < 12; i++) { const [x, y] = pt(cx, cy, r - 14, i * 30 - 90), [u, v] = pt(cx, cy, r - (i % 3 ? 32 : 50), i * 30 - 90); s += `<path d="M${x} ${y}L${u} ${v}" stroke="${W}" stroke-width="7" stroke-linecap="round"/>`; }
    for (const [d, l] of [[60, 44], [180, 24], [270, 40], [0, 24]]) { const [x, y] = pt(cx, cy, r + 8, d - 90), [u, v] = pt(cx, cy, r + 8 + l, d - 90); s += `<path d="M${x} ${y}L${u} ${v}" stroke="${W}" stroke-width="5"/>`; }
    s += lit('A_NETTOYER', cx - 62, cy - 106, 124);
    return page(s);
  })(),
  course: page(`<path d="M430 385H700C800 385 800 560 900 560" fill="none" stroke="${V}" stroke-width="14"/><path d="M430 775H700C800 775 800 640 880 640" fill="none" stroke="${C}" stroke-width="14"/>
    <path d="M1010 600H1250" fill="none" stroke="${V}" stroke-width="14"/>${fleche(1292, 600, 0, V, 26)}<path d="M890 705C930 850 1010 880 1240 880" fill="none" stroke="${C}" stroke-width="14" stroke-dasharray="6 26" stroke-linecap="round"/>${fleche(1290, 880, 0, C, 26)}
    <rect x="885" y="440" width="140" height="320" rx="14" fill="${E}"/><rect x="903" y="458" width="104" height="284" rx="8" fill="${W}"/><path d="M930 580v-26a25 25 0 0 1 50 0v26" fill="none" stroke="${E}" stroke-width="11"/><rect x="917" y="578" width="76" height="64" rx="12" fill="${A}" stroke="${E}" stroke-width="7"/><circle cx="955" cy="606" r="8" fill="${E}"/>${lit('RESERVE', 1330, 448, 180)}`),
  immeuble: (() => {
    let s = `<path d="M600 250L640 190H1790L1830 250z" fill="${E}"/><rect x="620" y="250" width="1190" height="714" fill="${W}" stroke="${E}" stroke-width="12"/><rect x="560" y="958" width="1310" height="16" rx="8" fill="${E}"/>`;
    s += `<rect x="1590" y="256" width="214" height="702" fill="${K}"/><path d="M620 488H1590M620 726H1590M1590 250V958" stroke="${E}" stroke-width="10"/><path d="M1650 262V952M1744 262V952" stroke="${E}" stroke-width="4" stroke-dasharray="2 14" stroke-linecap="round"/>`;
    for (const y of [488, 726]) s += `<rect x="1628" y="${y - 50}" width="138" height="100" rx="16" fill="${E}"/>${fleche(1697, y - 76, -90, V, 16)}${fleche(1697, y + 76, 90, B, 16)}`;
    return page(s);
  })(),
  probleme: page(`<path d="M560 420L820 500M1360 420L1100 500M560 790L820 730M1360 790L1100 730" stroke="${E}" stroke-width="5" stroke-dasharray="2 16" stroke-linecap="round"/><ellipse cx="960" cy="615" rx="225" ry="330" fill="${K}"/>${lit('A_NETTOYER', 810, 360, 300)}`),
  demo: page(`${lit('DISPONIBLE', 1230, 96, 540).replace(/<path class="pli"[^>]*>/, '')}<rect x="1335" y="530" width="330" height="330" rx="26" fill="#fff" stroke="${E}" stroke-width="10"/><g transform="translate(1367 562)">${readFileSync(new URL('./qr.svg', import.meta.url), 'utf8').replace(/<svg /, '<svg viewBox="0 0 290 290" ').replace(/width="290" height="290"/, 'width="266" height="266"')}</g>`),
  fiche: page(`<rect x="800" y="200" width="1010" height="800" rx="26" fill="${E}"/><rect x="826" y="240" width="958" height="734" rx="10" fill="#fff"/><rect x="1195" y="168" width="220" height="84" rx="22" fill="${A}" stroke="${E}" stroke-width="8"/><circle cx="1305" cy="196" r="12" fill="${E}"/>
    ${Array.from({ length: 12 }, (_, i) => { const x = 880 + (i % 2) * 450, y = 352 + Math.floor(i / 2) * 100; return `<rect x="${x}" y="${y}" width="44" height="44" rx="9" fill="#d2f0e7" stroke="${V}" stroke-width="4"/><path d="M${x + 10} ${y + 23}l9 10 17-21" fill="none" stroke="${V}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`; }).join('')}`),
};
const nav = await chromium.launch(), ctx = await nav.newContext({ deviceScaleFactor: 2, viewport: { width: 1920, height: 1080 } }), p = await ctx.newPage();
const prendre = async (nom, svg, w, h, sombre = '') => { await p.setContent(`<style>${css}.lit{overflow:visible}body{margin:0}${sombre}</style><div id="x" style="width:${w}px;height:${h}px;position:relative">${svg}</div>`); await p.locator('#x').screenshot({ path: `${sortie}/${nom}.png`, omitBackground: true }); };
const SOMBRE = '.lit .tete-de-lit{fill:#fbfdfc}.lit .cadre{stroke:#fbfdfc}';
for (const [n, s] of Object.entries(dessins)) await prendre(n, s, 1920, 1080, ['merci', 'horloge'].includes(n) ? SOMBRE : '');
for (const e of ORDRE) for (const [suf, c] of [['', ''], ['_sombre', SOMBRE]]) await prendre(e + suf, `<div style="padding:4px">${dessinLit(e)}</div>`, 300, 510, c);
await nav.close();
