/*
 * La base d'une salle. Un Durable Object traite une seule action à la fois : c'est l'équivalent,
 * chez Cloudflare, du verrou SELECT ... FOR UPDATE de la version MySQL.
 * Les données de départ sont dans public/depart.json (php artisan litgds:exporter) ; la base SQLite ne garde que ce qui a changé depuis.
 */
import { DurableObject } from 'cloudflare:workers';
import { Refus, maintenant } from './regles.js';

const MODELE = '2';                      // à changer quand la forme des données change : les anciennes salles repartent de zéro
let depart;                              // lu une fois, partagé par les salles du même serveur
const VIEUX = 12 * 36e5;                 // une salle jamais modifiée est recalée sur l'heure actuelle

/** Recopie les données de départ, dates recalées sur t0. */
function monde(tables, t0) {
  const lire = (v) => (typeof v === 'string' && v[0] === '@' ? new Date(t0 + Number(v.slice(1)) * 1000).toISOString() : v);
  return Object.fromEntries(Object.entries(tables).map(([nom, { colonnes, lignes }]) => [nom, new Map(lignes.map((l) => {
    const o = Object.fromEntries(colonnes.map((c, i) => [c, lire(l[i])]));
    return [o.id, o];
  }))]));
}

export class Memoire extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.ouverte = this.sql.exec("SELECT name FROM sqlite_master WHERE name = 'sessions'").toArray().length > 0;
    if (this.ouverte && this.reglage('modele') !== MODELE) this.vider();
    ctx.blockConcurrencyWhile(async () => { depart ??= await (await env.ASSETS.fetch('https://litgds/depart.json')).json(); });
  }

  /** Une adresse de salle inventée ne coûte rien : la base n'est créée qu'à la première connexion. */
  ouvrir() {
    if (!this.ouverte) {
      this.sql.exec('CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT) WITHOUT ROWID');
      this.sql.exec('CREATE TABLE IF NOT EXISTS objets (type TEXT, id INTEGER, json TEXT, PRIMARY KEY (type, id)) WITHOUT ROWID');
      this.sql.exec('CREATE TABLE IF NOT EXISTS sessions (jeton TEXT PRIMARY KEY, utilisateur_id INTEGER, csrf TEXT) WITHOUT ROWID');
      this.ouverte = true;
    }
    const intacte = !this.sql.exec('SELECT 1 FROM objets LIMIT 1').toArray().length;
    if (intacte && Date.now() - Number(this.reglage('t0') ?? 0) > VIEUX) {
      this.regler('modele', MODELE);
      this.regler('t0', String(Date.now()));
      this.donnees = null;
    }
  }
  reglage(cle) { return this.sql.exec('SELECT valeur FROM reglages WHERE cle = ?', cle).toArray()[0]?.valeur; }
  regler(cle, valeur) { this.sql.exec('INSERT OR REPLACE INTO reglages VALUES (?, ?)', cle, valeur); }
  vider() {
    this.ctx.storage.transactionSync(() => { for (const t of ['objets', 'sessions', 'reglages']) this.sql.exec(`DELETE FROM ${t}`); });
    this.donnees = null;
  }

  get m() {
    if (!this.donnees) {
      this.donnees = monde(depart, Number(this.reglage('t0')));
      for (const l of this.sql.exec('SELECT type, id, json FROM objets')) this.donnees[l.type].set(l.id, JSON.parse(l.json));
    }
    return this.donnees;
  }
  tous(type) { return [...this.m[type].values()]; }
  trouver(type, id) {
    const o = this.m[type].get(Number(id));
    if (!o) throw new Refus('Élément introuvable.', 404);
    return o;
  }
  ecrire(type, objet, plus = {}) {
    Object.assign(objet, plus);
    objet.id ??= Math.max(0, ...this.m[type].keys()) + 1;
    this.m[type].set(objet.id, objet);
    this.sql.exec('INSERT OR REPLACE INTO objets VALUES (?, ?, ?)', type, objet.id, JSON.stringify(objet));
    return objet;
  }
  /** Tout ou rien : en cas de refus, la base revient en arrière et la mémoire est relue. */
  atomique(action) {
    try { return this.ctx.storage.transactionSync(action); } catch (e) { this.donnees = null; throw e; }
  }
  noter(type, entite, cible, description, u, sejour = entite === 'Sejour' ? cible.id : null) {
    this.ecrire('journal', { horodatage: maintenant(), type_action: type, entite, entite_id: cible.id, sejour_id: sejour ?? null, description: description.slice(0, 200), utilisateur_id: u?.id ?? null, role: u?.role ?? null });
  }
}
