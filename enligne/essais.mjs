/*
 * Essais du site en ligne : les mêmes règles que tests/Feature/ParcoursTest.php.
 * Usage : node enligne/essais.mjs http://localhost:8787
 */
import assert from 'node:assert/strict';

const base = (process.argv[2] ?? 'http://localhost:8787').replace(/\/$/, '');
const origine = new URL(base).origin;
let salle = null, n = 0;
const essai = async (nom, f) => { await f(); n++; console.log(`ok  ${nom}`); };

async function entrer(role, mdp = 'litgds-2026', email = `${role}@litgds.test`) {
  const r = await fetch(`${base}/connexion`, { method: 'POST', redirect: 'manual', headers: { Origin: origine, 'Content-Type': 'application/x-www-form-urlencoded', ...(salle && { Cookie: `salle=${salle}` }) }, body: new URLSearchParams({ email, mot_de_passe: mdp }) });
  if (r.status !== 303) return { statut: r.status };
  const c = Object.fromEntries(r.headers.getSetCookie().map((x) => x.split(';')[0].split('=')));
  salle = c.salle;
  const cookie = `salle=${c.salle}; session=${c.session}`;
  const page = await (await fetch(`${base}/application`, { headers: { Cookie: cookie } })).text();
  const csrf = page.match(/csrf-token" content="(\w+)"/)[1];
  const appel = async (methode, chemin, corps, plus = {}) => {
    const q = await fetch(`${base}/api/${chemin}`, { method: methode, headers: { Cookie: cookie, Origin: origine, 'X-CSRF-TOKEN': csrf, 'Content-Type': 'application/json', ...plus }, body: corps && JSON.stringify(corps) });
    return { s: q.status, j: q.status === 204 ? null : await q.json() };
  };
  return { statut: 303, page, appel };
}
const demande = (plus) => ({ nom: 'A. Essai', sexe: 'F', date_naissance: '1980-05-02', priorite: 'NORMALE', service_id: 5, ...plus });

const adm = await entrer('admission');
const [med, inf, ent, chef] = await Promise.all(['medecin', 'infirmier', 'entretien', 'admin'].map((r) => entrer(r)));
const attendu = async (p, s) => { const r = await p; assert.equal(r.s, s, JSON.stringify(r.j)); return r.j; };

await essai('la salle de départ contient 88 lits et 56 patients', async () => {
  const e = await attendu(adm.appel('GET', 'etat'), 200);
  assert.equal(e.lits.length, 88);
  assert.deepEqual(e.comptes, { DISPONIBLE: 22, RESERVE: 2, OCCUPE: 56, A_NETTOYER: 5, EN_NETTOYAGE: 3 });
  assert.equal((await adm.appel('GET', `etat?depuis=${e.version}`)).s, 204);
});
let lit;
await essai('un lit parcourt tout son cycle', async () => {
  const a = await attendu(adm.appel('POST', 'admissions', demande()), 201);
  assert.equal(a.propositions.length, 3);
  await attendu(adm.appel('POST', `propositions/${a.propositions[0].id}/validation`), 403);
  await attendu(med.appel('POST', `propositions/${a.propositions[0].id}/validation`), 200);
  await attendu(med.appel('POST', `propositions/${a.propositions[1].id}/validation`), 409);
  lit = a.propositions[0].lit_id;
  assert.equal((await attendu(inf.appel('POST', `lits/${lit}/installation`, {}), 200)).etat, 'OCCUPE');
  await attendu(ent.appel('POST', `lits/${lit}/nettoyage/debut`), 409);
  await attendu(inf.appel('POST', `lits/${lit}/sortie`), 200);
  await attendu(inf.appel('POST', `lits/${lit}/nettoyage/debut`), 403);
  await attendu(ent.appel('POST', `lits/${lit}/nettoyage/debut`), 200);
  const f = await attendu(ent.appel('POST', `lits/${lit}/nettoyage/fin`), 200);
  assert.equal(f.etat, 'DISPONIBLE');
  assert.match(f.historique[0].description, /propre et disponible/);
});
await essai('deux validations simultanées du même lit : un seul gagnant', async () => {
  for (let i = 0; i < 5; i++) {
    const a = await attendu(adm.appel('POST', 'admissions', demande()), 201), b = await attendu(adm.appel('POST', 'admissions', demande()), 201);
    const p = a.propositions[0], q = b.propositions.find((x) => x.lit_id === p.lit_id);
    const r = await Promise.all([med.appel('POST', `propositions/${p.id}/validation`), inf.appel('POST', `propositions/${q.id}/validation`)]);
    assert.deepEqual(r.map((x) => x.s).sort(), [200, 409]);
    await attendu(adm.appel('DELETE', `lits/${p.lit_id}/reservation`), 200);
    for (const x of [a, b]) await attendu(adm.appel('POST', `admissions/${x.id}/annulation`), 200);
  }
});
await essai("l'agent respecte les besoins ; un refus fait proposer un autre lit", async () => {
  const a = await attendu(adm.appel('POST', 'admissions', demande({ service_id: 3, besoin_isolement: true })), 201);
  const { lits } = await attendu(adm.appel('GET', 'etat'), 200);
  assert.ok(a.propositions.length && a.propositions.every((p) => lits.find((l) => l.id === p.lit_id).isolement));
  const b = await attendu(med.appel('POST', `propositions/${a.propositions[0].id}/refus`), 200);
  assert.ok(b.propositions.every((p) => p.lit_id !== a.propositions[0].lit_id));
  await attendu(adm.appel('POST', `admissions/${a.id}/annulation`), 200);
});
await essai("un transfert libère l'ancien lit", async () => {
  const e = await attendu(inf.appel('GET', 'etat'), 200), vieux = e.lits.find((l) => l.etat === 'OCCUPE' && l.service_id === 3);
  const { admission_id } = await attendu(inf.appel('POST', `lits/${vieux.id}/transfert`, { service_id: 6, priorite: 'HAUTE' }), 201);
  const a = (await attendu(inf.appel('GET', 'admissions'), 200)).find((x) => x.id === admission_id), p = a.propositions[0];
  await attendu(med.appel('POST', `propositions/${p.id}/validation`), 200);
  await attendu(inf.appel('POST', `lits/${vieux.id}/sortie`), 409);
  await attendu(inf.appel('POST', `lits/${p.lit_id}/installation`, {}), 200);
  assert.equal((await attendu(inf.appel('GET', `lits/${vieux.id}`), 200)).etat, 'A_NETTOYER');
});
await essai('saisies, sessions et origines invalides sont refusées', async () => {
  const r = await attendu(adm.appel('POST', 'admissions', { nom: '', service_id: 99 }), 422);
  assert.deepEqual(Object.keys(r.errors).sort(), ['date_naissance', 'nom', 'priorite', 'service_id', 'sexe']);
  await attendu(adm.appel('POST', 'admissions', demande(), { 'X-CSRF-TOKEN': 'faux' }), 419);
  await attendu(adm.appel('POST', 'admissions', demande(), { Origin: 'https://ailleurs.example' }), 403);
  await attendu(adm.appel('GET', 'lits/9999'), 404);
  assert.equal((await fetch(`${base}/api/etat`)).status, 401);
  assert.equal((await entrer('admission', 'mauvais')).statut, 422);
});
await essai("l'administrateur crée un compte, puis le désactive", async () => {
  await attendu(inf.appel('GET', 'equipe'), 403);
  const email = 'nouveau@litgds.test', c = await attendu(chef.appel('POST', 'equipe', { prenom: 'Ines', nom: 'Essai', email, mot_de_passe: 'motdepasse9', role: 'ENTRETIEN' }), 201);
  const lui = await entrer('nouveau', 'motdepasse9');
  assert.equal(lui.statut, 303);
  await attendu(chef.appel('POST', `equipe/${c.id}/bascule`), 200);
  await attendu(lui.appel('GET', 'etat'), 401);
  assert.equal((await entrer('nouveau', 'motdepasse9')).statut, 422);
});
await essai('les lits sont publiés au format FHIR', async () => {
  const f = await attendu(adm.appel('GET', 'fhir/Location'), 200);
  assert.equal(f.total, 88);
  assert.equal(f.entry[0].resource.resourceType, 'Location');
});
await essai('rapports et journal répondent', async () => {
  const r = await attendu(adm.appel('GET', 'rapports'), 200);
  assert.equal(r.jours.length, 7);
  assert.ok(r.jours.every((j) => j.taux > 40 && j.taux < 90), JSON.stringify(r.jours));
  assert.equal((await attendu(adm.appel('GET', 'journal'), 200)).length, 50);
});
await essai('une autre salle ne voit rien de celle-ci', async () => {
  const ici = salle; salle = null;
  const autre = await entrer('admission');
  assert.notEqual(salle, ici);
  assert.equal((await attendu(autre.appel('GET', 'etat'), 200)).comptes.OCCUPE, 56);
});
console.log(`${n} essais réussis`);
