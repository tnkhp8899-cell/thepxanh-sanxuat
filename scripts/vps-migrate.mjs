// Áp migration (idempotent) vào $DATA_DIR/db.sqlite — chạy trước mỗi lần khởi động dịch vụ.
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
const root = path.resolve(import.meta.dirname, '..')
const data = process.env.DATA_DIR; if (!data) { console.error('Thiếu DATA_DIR (đặt trong file env của dịch vụ)'); process.exit(2) }
fs.mkdirSync(data, { recursive: true })
const db = new DatabaseSync(path.join(data, 'db.sqlite'))
db.exec('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, at INTEGER NOT NULL)')
const dir = path.join(root, 'server', 'migrations')
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
  if (db.prepare('SELECT 1 FROM _migrations WHERE name=?').get(f)) continue
  db.exec('BEGIN')
  try { db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); db.prepare('INSERT INTO _migrations VALUES(?,?)').run(f, Date.now()); db.exec('COMMIT'); console.log('migration', f) }
  catch (e) { db.exec('ROLLBACK'); throw e }
}
db.close()
