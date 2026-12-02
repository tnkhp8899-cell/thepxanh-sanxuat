// Nạp bản xuất D1 (.sql) + thư mục object R2 vào thư mục dữ liệu MỚI (không ghi đè bản đang chạy).
// node import.mjs --sql dump.sql --out /var/lib/thepxanh-sx/staging [--r2 r2dir --manifest r2-manifest-cloudflare.json]
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
const a = process.argv, arg = (k) => { const i = a.indexOf(k); return i > 0 ? a[i + 1] : undefined }
const sql = arg('--sql'), out = arg('--out'), r2 = arg('--r2'), man = arg('--manifest')
if (!sql || !out) { console.error('thiếu --sql/--out'); process.exit(2) }
if (fs.existsSync(path.join(out, 'db.sqlite'))) { console.error('ĐÃ có db.sqlite ở ' + out + ' – chọn thư mục mới'); process.exit(2) }
fs.mkdirSync(out, { recursive: true, mode: 0o750 })
const db = new DatabaseSync(path.join(out, 'db.sqlite'))
db.exec('PRAGMA journal_mode=WAL;')
const text = fs.readFileSync(sql, 'utf8').split('\n').filter((l) => !/^PRAGMA /.test(l)).join('\n')
db.exec('BEGIN'); db.exec(text); db.exec('COMMIT')
const counts = {}; for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()) counts[name] = db.prepare(`SELECT count(*) c FROM "${name}"`).get().c
db.close()
let media = 0
if (r2) {
  const meta = {}; if (man) for (const m of JSON.parse(fs.readFileSync(man, 'utf8'))) { const [k, , , ct] = Array.isArray(m) ? m : [m.key, m.size, m.etag, m.ct]; meta[k] = ct }
  const walk = (dir, rel) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) walk(path.join(dir, e.name), r); else {
    const dst = path.join(out, 'media', 'objects', r), md = path.join(out, 'media', 'meta', r + '.json'); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.mkdirSync(path.dirname(md), { recursive: true })
    fs.copyFileSync(path.join(dir, e.name), dst); fs.writeFileSync(md, JSON.stringify({ contentType: meta[r] || 'application/octet-stream', uploaded: Date.now(), size: fs.statSync(dst).size })); media++ } } }
  walk(r2, '')
}
console.log(JSON.stringify({ out, counts, media }))
