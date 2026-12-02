// Lớp tương thích D1 (Cloudflare) trên SQLite cục bộ (node:sqlite) – để chạy nguyên server/api.js trên VPS.
import { DatabaseSync } from 'node:sqlite'

const norm = (v) => (v === undefined ? null : v === true ? 1 : v === false ? 0 : v instanceof ArrayBuffer ? new Uint8Array(v) : v)
const isReader = (sql) => /^\s*(select|with|pragma|explain)\b/i.test(sql) || /\breturning\b/i.test(sql)

class Stmt {
  constructor(db, sql, args = []) { this.db = db; this.sql = sql; this.args = args }
  bind(...a) { return new Stmt(this.db, this.sql, a.map(norm)) }
  _st() { return this.db.prepare(this.sql) }
  _exec() {
    const st = this._st()
    if (isReader(this.sql)) { const rows = st.all(...this.args); return { success: true, results: rows, meta: { changes: rows.length && !/^\s*select/i.test(this.sql) ? rows.length : 0, rows_read: rows.length } } }
    const r = st.run(...this.args)
    return { success: true, results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }
  }
  async first(col) { const r = this._exec().results[0]; if (!r) return null; return col ? r[col] ?? null : r }
  async all() { return this._exec() }
  async run() { return this._exec() }
  async raw() { return this._exec().results.map((r) => Object.values(r)) }
}

export class D1 {
  constructor(file) {
    this.db = new DatabaseSync(file)
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=OFF;')
  }
  prepare(sql) { return new Stmt(this.db, sql) }
  async batch(list) {
    this.db.exec('BEGIN IMMEDIATE')
    try { const out = list.map((s) => s._exec()); this.db.exec('COMMIT'); return out } catch (e) { try { this.db.exec('ROLLBACK') } catch { /* đã huỷ */ } throw e }
  }
  async exec(sql) { this.db.exec(sql); return { count: 1 } }
  close() { this.db.close() }
}
