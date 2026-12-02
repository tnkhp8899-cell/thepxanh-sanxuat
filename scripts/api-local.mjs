// Chạy API ở máy dev: áp migration vào SQLite cục bộ (server-node/data/db.sqlite) rồi chạy server-node với PREFIX = basePath trong project.config.json.
// Không đụng Cloudflare. Dữ liệu cục bộ nằm trong server-node/data (đã chặn trong .gitignore).
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { spawn } from 'node:child_process'
import { DU_AN, prefix } from './du-an.mjs'
const root = path.resolve(import.meta.dirname, '..'), data = path.join(root, 'server-node', 'data')
fs.mkdirSync(data, { recursive: true })
const db = new DatabaseSync(path.join(data, 'db.sqlite'))
db.exec('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, at INTEGER NOT NULL)')
const dir = path.join(root, 'server', 'migrations')
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
  if (db.prepare('SELECT 1 FROM _migrations WHERE name=?').get(f)) continue
  db.exec('BEGIN'); try { db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); db.prepare('INSERT INTO _migrations VALUES(?,?)').run(f, Date.now()); db.exec('COMMIT'); console.log('migration', f) } catch (e) { db.exec('ROLLBACK'); throw e }
}
db.close()
const env = { ...process.env, APP_MODE: 'app', WORKER_MODULE: path.join(root, 'server', 'api.js'), PREFIX: prefix(), PORT: process.env.PORT || String(DU_AN.cong.apiDev), APP_SLUG: DU_AN.slug, HOST: '127.0.0.1', DATA_DIR: data }
spawn(process.execPath, [path.join(root, 'server-node', 'server.mjs')], { env, stdio: 'inherit', cwd: path.join(root, 'server-node') }).on('exit', (c) => process.exit(c ?? 0))
