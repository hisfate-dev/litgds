/*
 * QR code sans bibliothèque : octets, correction d'erreur M, versions 1 à 10 (jusqu'à 213 caractères).
 * Norme ISO/IEC 18004. Le masque retenu est celui dont la pénalité est la plus basse.
 */
const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];                 // octets de correction par bloc
const BLOCS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const REPERES = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const MASQUES = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2 === 0,
  (x, y) => (x * y) % 2 + (x * y) % 3 === 0, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0];

const modules = (v) => { let n = (16 * v + 128) * v + 64; if (v >= 2) { const a = (v / 7 | 0) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; } return n; };
const octets = (v) => modules(v) >> 3;
const utiles = (v) => octets(v) - ECC[v] * BLOCS[v];

function multiplier(a, b) { let r = 0; for (let i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >>> 7) * 0x11d); r ^= ((b >>> i) & 1) * a; } return r; }
function diviseur(n) {
  const r = Array(n).fill(0); r[n - 1] = 1;
  for (let i = 0, racine = 1; i < n; i++, racine = multiplier(racine, 2)) for (let j = 0; j < n; j++) { r[j] = multiplier(r[j], racine); if (j + 1 < n) r[j] ^= r[j + 1]; }
  return r;
}
function reste(donnees, div) {
  const r = div.map(() => 0);
  for (const b of donnees) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => (r[i] ^= multiplier(c, f))); }
  return r;
}

export function matriceQr(texte) {
  const d = [...new TextEncoder().encode(texte)];
  let v = 1;
  while (v <= 10 && 4 + (v < 10 ? 8 : 16) + d.length * 8 > utiles(v) * 8) v++;
  if (v > 10) throw new Error('Texte trop long pour un QR code.');

  // Données, remplissage, puis blocs et octets de correction entrelacés
  const bits = [];
  const ajouter = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  ajouter(4, 4); ajouter(d.length, v < 10 ? 8 : 16); d.forEach((b) => ajouter(b, 8));
  const capacite = utiles(v) * 8;
  ajouter(0, Math.min(4, capacite - bits.length)); ajouter(0, (8 - (bits.length % 8)) % 8);
  for (let p = 0xec; bits.length < capacite; p ^= 0xec ^ 0x11) ajouter(p, 8);
  const mots = []; for (let i = 0; i < bits.length; i += 8) mots.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  const nb = BLOCS[v], total = octets(v), courts = nb - (total % nb), taille = total / nb | 0, div = diviseur(ECC[v]), blocs = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = mots.slice(k, k += taille - ECC[v] + (i < courts ? 0 : 1)), ecc = reste(dat, div);
    if (i < courts) dat.push(null);
    blocs.push([...dat, ...ecc]);
  }
  const flux = []; for (let i = 0; i < blocs[0].length; i++) for (const b of blocs) if (b[i] !== null) flux.push(b[i]);

  // Dessin des repères
  const n = 17 + 4 * v, m = Array.from({ length: n }, () => Array(n).fill(false)), fixe = Array.from({ length: n }, () => Array(n).fill(false));
  const poser = (x, y, noir) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = !!noir; fixe[y][x] = true; } };
  for (let i = 0; i < n; i++) { poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const e = Math.max(Math.abs(x), Math.abs(y)); poser(cx + x, cy + y, e !== 2 && e !== 4); }
  const r = REPERES[v], fin = r.length - 1;
  r.forEach((cx, i) => r.forEach((cy, j) => { if ((!i && !j) || (!i && j === fin) || (i === fin && !j)) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) poser(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
  const format = (masque) => {
    let c = masque; for (let i = 0; i < 10; i++) c = (c << 1) ^ ((c >>> 9) * 0x537);          // niveau M : bits 00
    const b = ((masque << 10) | c) ^ 0x5412, bit = (i) => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) poser(8, i, bit(i));
    poser(8, 7, bit(6)); poser(8, 8, bit(7)); poser(7, 8, bit(8));
    for (let i = 9; i < 15; i++) poser(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) poser(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) poser(8, n - 15 + i, bit(i));
    poser(8, n - 8, true);
  };
  format(0);
  if (v >= 7) {
    let c = v; for (let i = 0; i < 12; i++) c = (c << 1) ^ ((c >>> 11) * 0x1f25);
    const b = (v << 12) | c;
    for (let i = 0; i < 18; i++) { const x = n - 11 + (i % 3), y = i / 3 | 0; poser(x, y, (b >>> i) & 1); poser(y, x, (b >>> i) & 1); }
  }
  let k = 0;
  for (let droite = n - 1; droite >= 1; droite -= 2) {
    if (droite === 6) droite = 5;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const x = droite - j, y = ((droite + 1) & 2) === 0 ? n - 1 - i : i;
      if (!fixe[y][x] && k < flux.length * 8) { m[y][x] = ((flux[k >>> 3] >>> (7 - (k & 7))) & 1) === 1; k++; }
    }
  }

  const masquer = (q) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixe[y][x] && MASQUES[q](x, y)) m[y][x] = !m[y][x]; };
  let mieux = [0, Infinity];
  for (let q = 0; q < 8; q++) { masquer(q); format(q); const p = penalite(m, n); if (p < mieux[1]) mieux = [q, p]; masquer(q); }
  masquer(mieux[0]); format(mieux[0]);
  return m;
}

function penalite(m, n) {
  let p = 0, noirs = 0;
  for (const sens of [0, 1]) for (let a = 0; a < n; a++) {
    const ligne = Array.from({ length: n }, (_, b) => (sens ? m[b][a] : m[a][b]) ? 1 : 0).join('');
    for (const s of ligne.match(/0+|1+/g)) if (s.length >= 5) p += s.length - 2;
    for (let i = 0; i <= n - 11; i++) { const t = ligne.slice(i, i + 11); if (t === '10111010000' || t === '00001011101') p += 40; }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (m[y][x]) noirs++; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3; }
  return p + Math.floor(Math.abs((noirs * 20) / (n * n) - 10)) * 10;
}

/** Le QR code en SVG, avec sa marge blanche obligatoire de quatre modules. */
export function dessinQr(texte, nom = 'QR code') {
  const m = matriceQr(texte), n = m.length + 8;
  const chemin = m.flatMap((l, y) => l.map((noir, x) => (noir ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('');
  return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="${nom}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${chemin}" fill="#000"/></svg>`;
}
