/*
 * Essais du site en ligne : les mêmes règles que tests/Feature/ParcoursTest.php.
 * Usage : node enligne/essais.mjs http://localhost:8787
 */
import assert from 'node:assert/strict';

const base = (process.argv[2] ?? 'http://localhost:8787').replace(/\/$/, '');
const origine = new URL(base).origin;
let salle = null, n = 0;
const essai = async (nom, f) => { await f(); n++; console.log(`ok  ${nom}`); };

async function entrer(role, mdp = 'litgds-2026', email = `${role}@litgds.local`) {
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
const identite = (plus) => ({ nom: 'Essai', prenom: 'Amina', sexe: 'F', date_naissance: '1980-05-02', ...plus });
const venue = (plus) => ({ ...identite(), voie: 'URGENCES', arrivee_par: 'AMBULANCE', motif: 'Fièvre et toux', ...plus });
const programmee = (plus) => venue({ voie: 'PROGRAMMEE', arrivee_par: 'MOYENS_PERSONNELS', service_id: 5, priorite: 'NORMALE', ...plus });
const mesures = (plus) => ({ temperature: 37.2, pouls: 80, tension_sys: 125, tension_dia: 75, spo2: 97, frequence_resp: 16, douleur: 2, ...plus });
const sortie = { sortie_mode: 'DOMICILE', diagnostic: 'Pneumonie', sortie_compte_rendu: 'Fièvre tombée.', sortie_consignes: 'Repos.' };
const verifie = { documents: true, effets: true, dispositifs: true };

const adm = await entrer('admission');
const [med, inf, ent, bra, chef] = await Promise.all(['medecin', 'infirmier', 'entretien', 'brancardier', 'admin'].map((r) => entrer(r)));
const attendu = async (p, s) => { const r = await p; assert.equal(r.s, s, JSON.stringify(r.j)); return r.j; };
const alerte = async (qui, type) => (await attendu(qui.appel('GET', 'etat'), 200)).notifications.find((x) => x.type === type);

await essai('la salle de départ contient 88 lits et 56 patients installés', async () => {
  const e = await attendu(adm.appel('GET', 'etat'), 200);
  assert.equal(e.lits.length, 88);
  assert.deepEqual(e.comptes, { DISPONIBLE: 21, RESERVE: 2, OCCUPE: 56, A_NETTOYER: 5, EN_NETTOYAGE: 3, HORS_SERVICE: 1 });
  assert.equal((await adm.appel('GET', `etat?depuis=${e.version}`)).s, 204);
});
let s, code;
await essai("un patient va de l'arrivée au départ", async () => {
  s = await attendu(adm.appel('POST', 'sejours', venue({ allergies: 'Pénicilline' })), 201);
  assert.equal(s.etape, 'ARRIVE');
  assert.match((await alerte(inf, 'ARRIVEE')).description, new RegExp(s.numero));
  await attendu(adm.appel('POST', `sejours/${s.id}/tri`, { tri_niveau: 2, ...mesures() }), 403);
  await attendu(med.appel('POST', `sejours/${s.id}/hospitalisation`, { diagnostic: 'x', service_id: 3, priorite: 'HAUTE' }), 409);
  s = await attendu(inf.appel('POST', `sejours/${s.id}/tri`, { tri_niveau: 2, ...mesures({ temperature: 39.2, pouls: 118, frequence_resp: 24, spo2: 93 }) }), 200);
  assert.deepEqual([s.etape, s.constantes[0].score], ['TRIE', 8]);
  s = await attendu(med.appel('POST', `sejours/${s.id}/hospitalisation`, { diagnostic: 'Pneumonie', service_id: 3, priorite: 'HAUTE' }), 200);
  const p = s.demande.propositions[0];
  await attendu(med.appel('POST', `propositions/${p.id}/validation`), 200);
  assert.equal((await attendu(inf.appel('POST', `lits/${p.lit_id}/installation`, {}), 200)).etat, 'OCCUPE');
  await attendu(med.appel('POST', `sejours/${s.id}/prescriptions`, { type: 'MEDICAMENT', libelle: 'Amoxicilline 1 g' }), 422);
  s = await attendu(med.appel('POST', `sejours/${s.id}/prescriptions`, { type: 'MEDICAMENT', libelle: 'Ceftriaxone 1 g' }), 200);
  s = await attendu(inf.appel('POST', `prescriptions/${s.prescriptions[0].id}/realisation`, {}), 200);
  assert.equal(s.prescriptions[0].soins.length, 1);
  await attendu(inf.appel('POST', `sejours/${s.id}/depart`, verifie), 409);
  await attendu(med.appel('POST', `sejours/${s.id}/sortie`, sortie), 200);
  await attendu(inf.appel('POST', `sejours/${s.id}/depart`, { documents: true }), 422);
  s = await attendu(inf.appel('POST', `sejours/${s.id}/depart`, verifie), 200);
  assert.equal(s.etape, 'SORTI');
  assert.equal((await attendu(inf.appel('GET', `lits/${p.lit_id}`), 200)).etat, 'A_NETTOYER');
  assert.ok(await alerte(ent, 'SORTIE'));
  await attendu(inf.appel('POST', `lits/${p.lit_id}/nettoyage/debut`), 403);
  await attendu(ent.appel('POST', `lits/${p.lit_id}/nettoyage/debut`), 200);
  await attendu(ent.appel('POST', `lits/${p.lit_id}/nettoyage/fin`), 200);
  assert.match((await alerte(adm, 'NETTOYAGE_FIN')).description, /propre et disponible/);
});
await essai('chacun ne lit que ce qui concerne son métier', async () => {
  const d = await attendu(adm.appel('GET', `sejours/${s.id}`), 200);
  assert.ok(!('constantes' in d) && !('diagnostic' in d) && !('allergies' in d.patient));
  await attendu(ent.appel('GET', `sejours/${s.id}`), 403);
  const e = await attendu(ent.appel('GET', 'etat'), 200);
  assert.ok(e.sejours.length === 0 && e.lits.every((l) => l.patient === null));
  await attendu(adm.appel('GET', 'journal'), 403);
});
await essai("un patient qui s'aggrave : le médecin est prévenu", async () => {
  s = await attendu(adm.appel('POST', 'sejours', venue()), 201);
  await attendu(inf.appel('POST', `sejours/${s.id}/tri`, { tri_niveau: 3, ...mesures() }), 200);
  await attendu(inf.appel('POST', `sejours/${s.id}/constantes`, mesures({ temperature: 39.5, pouls: 135, spo2: 90, oxygene: true })), 200);
  assert.match((await alerte(med, 'AGGRAVATION')).description, new RegExp(s.numero));
});
await essai('un transport est demandé, pris puis terminé', async () => {
  const t = await attendu(inf.appel('POST', `sejours/${s.id}/transports`, { destination: 'Radiologie', moyen: 'FAUTEUIL' }), 201);
  assert.match((await alerte(bra, 'TRANSPORT_DEMANDE')).description, /Radiologie/);
  await attendu(inf.appel('POST', `transports/${t.id}/prise`), 403);
  await attendu(bra.appel('POST', `transports/${t.id}/prise`), 200);
  await attendu(bra.appel('POST', `transports/${t.id}/prise`), 409);
  assert.equal((await attendu(bra.appel('POST', `transports/${t.id}/arrivee`), 200)).statut, 'TERMINE');
});
await essai('la famille voit où est son proche, sans rien de médical', async () => {
  code = (await attendu(inf.appel('POST', `sejours/${s.id}/famille`), 200)).code_famille;
  const lire = async (c) => { const r = await fetch(`${base}/famille/infos?code=${c}`); return { s: r.status, j: await r.json() }; };
  const f = await attendu(lire(code.toLowerCase()), 200);
  assert.deepEqual(Object.keys(f).sort(), ['chambre', 'etage', 'prenom', 'service', 'situation', 'visites']);
  await attendu(lire('AAAAAAAA'), 404);
  await attendu(inf.appel('DELETE', `sejours/${s.id}/famille`), 200);
  await attendu(lire(code), 404);
});
await essai('deux validations simultanées du même lit : un seul gagnant', async () => {
  for (let i = 0; i < 3; i++) {
    const [a, b] = [await attendu(adm.appel('POST', 'sejours', programmee()), 201), await attendu(adm.appel('POST', 'sejours', programmee()), 201)].map((x) => x.demande);
    const p = a.propositions[0], q = b.propositions.find((x) => x.lit_id === p.lit_id);
    const r = await Promise.all([med.appel('POST', `propositions/${p.id}/validation`), inf.appel('POST', `propositions/${q.id}/validation`)]);
    assert.deepEqual(r.map((x) => x.s).sort(), [200, 409]);
    await attendu(adm.appel('DELETE', `lits/${p.lit_id}/reservation`), 200);
    for (const x of [a, b]) await attendu(adm.appel('POST', `admissions/${x.id}/annulation`), 200);
  }
});
await essai("l'agent respecte les besoins ; un refus fait proposer un autre lit", async () => {
  const a = (await attendu(adm.appel('POST', 'sejours', programmee({ service_id: 3, besoin_isolement: true })), 201)).demande;
  const { lits } = await attendu(adm.appel('GET', 'etat'), 200);
  assert.ok(a.propositions.length && a.propositions.every((p) => lits.find((l) => l.id === p.lit_id).isolement));
  const b = await attendu(med.appel('POST', `propositions/${a.propositions[0].id}/refus`), 200);
  assert.ok(b.propositions.every((p) => p.lit_id !== a.propositions[0].lit_id));
  await attendu(adm.appel('POST', `admissions/${a.id}/annulation`), 200);
});
await essai("un transfert libère l'ancien lit", async () => {
  const e = await attendu(inf.appel('GET', 'etat'), 200), x = e.sejours.find((y) => y.etape === 'HOSPITALISE' && y.service === 'Médecine' && !y.demande), vieux = x.lit_id;
  const { admission_id } = await attendu(inf.appel('POST', `lits/${vieux}/transfert`, { service_id: 6, priorite: 'HAUTE' }), 201);
  await attendu(med.appel('POST', `sejours/${x.id}/sortie`, sortie), 409);
  const p = (await attendu(inf.appel('GET', 'admissions'), 200)).find((y) => y.id === admission_id).propositions[0];
  await attendu(med.appel('POST', `propositions/${p.id}/validation`), 200);
  await attendu(inf.appel('POST', `lits/${p.lit_id}/installation`, {}), 200);
  assert.equal((await attendu(inf.appel('GET', `lits/${vieux}`), 200)).etat, 'A_NETTOYER');
});
await essai("un lit en panne n'est plus proposé, puis passe par le nettoyage", async () => {
  const a = (await attendu(adm.appel('POST', 'sejours', programmee()), 201)).demande, lit = a.propositions[0].lit_id;
  await attendu(ent.appel('POST', `lits/${lit}/panne`, { motif: 'Roue cassée' }), 200);
  assert.ok((await attendu(adm.appel('GET', 'admissions'), 200)).find((x) => x.id === a.id).propositions.every((p) => p.lit_id !== lit));
  assert.equal((await attendu(ent.appel('POST', `lits/${lit}/panne/fin`), 200)).etat, 'A_NETTOYER');
});
await essai("le plan d'afflux ouvre puis ferme douze lits", async () => {
  await attendu(med.appel('POST', 'afflux', { motif: 'Accident de car' }), 403);
  await attendu(chef.appel('POST', 'afflux', { motif: 'Accident de car' }), 200);
  await attendu(chef.appel('POST', 'afflux', { motif: 'Accident de car' }), 409);
  const e = await attendu(ent.appel('GET', 'etat'), 200);
  assert.deepEqual([e.lits.length, e.afflux.motif], [100, 'Accident de car']);
  await attendu(chef.appel('POST', 'afflux/fin'), 200);
  assert.equal((await attendu(ent.appel('GET', 'etat'), 200)).lits.length, 88);
});
await essai('saisies, sessions et origines invalides sont refusées', async () => {
  const r = await attendu(adm.appel('POST', 'sejours', { voie: 'PROGRAMMEE', nom: '', service_id: 99 }), 422);
  assert.deepEqual(Object.keys(r.errors).sort(), ['arrivee_par', 'motif', 'nom', 'prenom', 'priorite', 'service_id', 'sexe']);
  await attendu(inf.appel('POST', `sejours/${s.id}/constantes`, mesures({ tension_dia: 180 })), 422);
  await attendu(adm.appel('POST', 'sejours', venue(), { 'X-CSRF-TOKEN': 'faux' }), 419);
  await attendu(adm.appel('POST', 'sejours', venue(), { Origin: 'https://ailleurs.example' }), 403);
  await attendu(adm.appel('GET', 'lits/9999'), 404);
  assert.equal((await fetch(`${base}/api/etat`)).status, 401);
  assert.equal((await entrer('admission', 'mauvais')).statut, 422);
});
await essai("l'administrateur crée un compte, puis le désactive", async () => {
  await attendu(inf.appel('GET', 'equipe'), 403);
  const email = 'nouveau@litgds.local', c = await attendu(chef.appel('POST', 'equipe', { prenom: 'Ines', nom: 'Essai', email, mot_de_passe: 'motdepasse9', role: 'ENTRETIEN' }), 201);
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
  const r = await attendu(med.appel('GET', 'rapports'), 200);
  assert.equal(r.jours.length, 7);
  assert.ok(r.jours.every((j) => j.taux > 40 && j.taux < 90), JSON.stringify(r.jours));
  assert.equal((await attendu(chef.appel('GET', 'journal'), 200)).length, 50);
});
await essai('une autre salle ne voit rien de celle-ci', async () => {
  const ici = salle; salle = null;
  const autre = await entrer('admission');
  assert.notEqual(salle, ici);
  assert.equal((await attendu(autre.appel('GET', 'etat'), 200)).comptes.OCCUPE, 56);
});
console.log(`${n} essais réussis`);
