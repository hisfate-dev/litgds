/* Dans quelle salle se trouve un code famille ? Un proche tape seulement son code, sans connaître la salle. */
import { DurableObject } from 'cloudflare:workers';

const CONSERVATION = 30 * 864e5;

export class Annuaire extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS codes (code TEXT PRIMARY KEY, salle TEXT, jusqua INTEGER) WITHOUT ROWID');
  }
  inscrire(code, salle) {
    const { sql } = this.ctx.storage;
    sql.exec('DELETE FROM codes WHERE jusqua < ?', Date.now());
    sql.exec('INSERT OR REPLACE INTO codes VALUES (?, ?, ?)', code, salle, Date.now() + CONSERVATION);
  }
  salleDe(code) { return this.ctx.storage.sql.exec('SELECT salle FROM codes WHERE code = ?', code).toArray()[0]?.salle ?? null; }
}
