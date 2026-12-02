// Máy chủ Node chạy NGUYÊN mã Worker (server/api.js) trên VPS:
// D1 → SQLite (node:sqlite), R2 → thư mục trên đĩa, cron Cloudflare → bộ hẹn giờ trong tiến trình.
// Cấu hình qua biến môi trường (file env quyền 600, ngoài git):
//   APP_MODE=app|default  WORKER_MODULE=/đường/dẫn/api.js  PREFIX=/<slug>  PORT=<cong>  HOST=127.0.0.1
//   DATA_DIR=/var/lib/<app>   BACKUP_DIR=/var/backups/<app>   BACKUP_KEEP=14   MEDIA_FALLBACK_ORIGIN (tuỳ chọn)
//   + bí mật của Worker (VAPID_PUBLIC, VAPID_PRIVATE_JWK, VAPID_SUBJECT, ...)
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { D1 } from './d1.mjs'
import { R2 } from './r2.mjs'

const E = process.env
const MODE = E.APP_MODE || 'app', PREFIX = (E.PREFIX || '').replace(/\/$/, ''), PORT = +(E.PORT || 3810), HOST = E.HOST || '127.0.0.1'
const DATA = E.DATA_DIR || path.resolve('data'), BACKUPS = E.BACKUP_DIR || path.join(DATA, '..', 'backups'), KEEP = +(E.BACKUP_KEEP || 14)
fs.mkdirSync(DATA, { recursive: true }); fs.mkdirSync(BACKUPS, { recursive: true })
const DB_FILE = path.join(DATA, 'db.sqlite'), MEDIA_DIR = path.join(DATA, 'media')
const mod = await import(pathToFileURL(path.resolve(E.WORKER_MODULE || '../server/api.js')).href)
const db = new D1(DB_FILE)
const env = { DB: db }
if (MODE === 'app') env.MEDIA = new R2(MEDIA_DIR)
for (const [k, v] of Object.entries(E)) if (/^(VAPID_|TTS_|NAVICOM_)/.test(k)) env[k] = v
// Trợ lý AI/nhận giọng (tuỳ chọn): Workers AI qua REST nếu có CF_AI_ACCOUNT_ID + CF_AI_TOKEN (token chỉ quyền Workers AI). Không có → app dùng bộ hiểu câu cục bộ.
if (MODE === 'app' && E.CF_AI_ACCOUNT_ID && E.CF_AI_TOKEN) env.AI = { run: async (model, input) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${E.CF_AI_ACCOUNT_ID}/ai/run/${model}`, { method: 'POST', headers: { authorization: 'Bearer ' + E.CF_AI_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(input), signal: AbortSignal.timeout(30000) })
  const j = await r.json(); if (!r.ok || !j.success) throw new Error('Workers AI ' + r.status); return j.result } }
const log = (...a) => console.log(new Date().toISOString(), ...a)
if (process.argv.includes('--backup-now')) { log('backup', diskBackup()); process.exit(0) }

async function handle(request, url) {
  if (MODE === 'app') {
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      let res = await mod.api(request, env, url)
      // Link công khai (theo dõi xe, biên nhận) do api.js tạo theo origin – chèn tiền tố PREFIX để link chạy sau reverse proxy.
      if (PREFIX && /^\/api\/(theo-doi-link|bien-nhan-link)$/.test(url.pathname) && res.ok) {
        const j = await res.json(); if (typeof j.url === 'string') j.url = j.url.replace(url.origin + '/api/', url.origin + PREFIX + '/api/')
        const hh = new Headers(res.headers); hh.delete('content-length'); res = new Response(JSON.stringify(j), { status: res.status, headers: hh })
      }
      // Trang công khai (biên nhận) dùng đường dẫn tuyệt đối /api/... → thêm tiền tố PREFIX
      if (PREFIX && /text\/html/.test(res.headers.get('content-type') || '')) {
        const html = (await res.text()).replace(/(src|href)="\/api\//g, `$1="${PREFIX}/api/`)
        const hh = new Headers(res.headers); hh.delete('content-length'); res = new Response(html, { status: res.status, headers: hh })
      }
      // Sau khi chuyển: ảnh còn nằm trên R2 cũ thì lấy một lần qua Worker cũ (cùng phiên người dùng) rồi lưu lại trên VPS.
      const mm = /^\/api\/media\/([A-Za-z0-9_-]{4,80})$/.exec(url.pathname)
      if (mm && request.method === 'GET' && res.status === 404 && E.MEDIA_FALLBACK_ORIGIN) res = (await mediaFallback(request, mm[1])) || res
      return res
    }
    return new Response('Không tìm thấy', { status: 404 })
  }
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return mod.default.fetch(request, env, { waitUntil() {} })
  return new Response('Không tìm thấy', { status: 404 })
}

async function mediaFallback(request, id) {
  try {
    const m = /^Bearer\s+([A-Za-z0-9_-]{20,})$/.exec(request.headers.get('authorization') || ''); if (!m) return null
    const s = await db.prepare('SELECT tenant_id FROM sessions WHERE token=? AND expires>?').bind(createHash('sha256').update(m[1]).digest('hex'), Date.now()).first(); if (!s) return null
    const r = await fetch(E.MEDIA_FALLBACK_ORIGIN.replace(/\/$/, '') + '/api/media/' + id, { headers: { authorization: request.headers.get('authorization') }, signal: AbortSignal.timeout(15000) })
    if (!r.ok) return null
    const type = r.headers.get('content-type') || 'image/webp', buf = await r.arrayBuffer()
    await env.MEDIA.put(`${s.tenant_id}/${id}`, buf, { httpMetadata: { contentType: type } })
    log('media fallback', s.tenant_id + '/' + id, buf.byteLength)
    return new Response(buf, { headers: { 'content-type': type, 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } })
  } catch (e) { log('media fallback lỗi', e.message); return null }
}

const server = http.createServer(async (req, res) => {
  try {
    const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim()
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost'
    let p = req.url || '/'
    if (PREFIX && (p === PREFIX || p.startsWith(PREFIX + '/'))) p = p.slice(PREFIX.length) || '/'
    const url = new URL(p, `${proto}://${host}`)
    const h = new Headers()
    for (const [k, v] of Object.entries(req.headers)) if (v != null && !/^(connection|keep-alive|transfer-encoding|upgrade|http2-settings)$/i.test(k)) h.set(k, Array.isArray(v) ? v.join(', ') : v)
    // IP thật của người dùng: đi qua Cloudflare Tunnel (cloudflared ở 127.0.0.1) thì tin CF-Connecting-IP; truy cập thẳng nginx thì dùng X-Real-IP (không cho giả mạo).
    const peer = String(req.headers['x-real-ip'] || req.socket.remoteAddress || '?')
    const viaTunnel = /^(127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/.test(peer)
    h.set('cf-connecting-ip', viaTunnel && req.headers['cf-connecting-ip'] ? String(req.headers['cf-connecting-ip']).split(',')[0].trim() : peer)
    let body
    if (!['GET', 'HEAD'].includes(req.method)) { const chunks = []; let n = 0; for await (const c of req) { n += c.length; if (n > 8 * 1024 * 1024) { res.writeHead(413, { 'content-type': 'application/json' }); res.end('{"error":"Dữ liệu quá lớn"}'); return } chunks.push(c) } body = Buffer.concat(chunks) }
    const request = new Request(url, { method: req.method, headers: h, body })
    const r = await handle(request, url)
    const out = {}; r.headers.forEach((v, k) => { out[k] = v })
    if (!out['x-robots-tag']) out['x-robots-tag'] = 'noindex, nofollow'
    const buf = req.method === 'HEAD' || r.body == null ? null : Buffer.from(await r.arrayBuffer())
    res.writeHead(r.status, out); res.end(buf)
  } catch (e) {
    log('lỗi', e && e.stack || e)
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' })
    res.end('{"error":"Lỗi máy chủ, vui lòng thử lại"}')
  }
})
server.listen(PORT, HOST, () => log(`${MODE} API nghe ${HOST}:${PORT} prefix=${PREFIX || '/'} data=${DATA}`))

// ---- Sao lưu đĩa lúc 02:00 giờ Việt Nam: SQLite (VACUUM INTO) + thư mục media → BACKUP_DIR, giữ KEEP bản ----
export function diskBackup() {
  const stamp = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-')
  const dir = path.join(BACKUPS, stamp); fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  db.db.exec(`VACUUM INTO '${path.join(dir, 'db.sqlite').replace(/'/g, "''")}'`)
  if (fs.existsSync(MEDIA_DIR)) execFileSync('tar', ['-czf', path.join(dir, 'media.tgz'), '-C', DATA, 'media'])
  const all = fs.readdirSync(BACKUPS).filter((d) => /^\d{8}-\d{4}$/.test(d)).sort()
  for (const d of all.slice(0, Math.max(0, all.length - KEEP))) fs.rmSync(path.join(BACKUPS, d), { recursive: true, force: true })
  return dir
}
const STATE = path.join(DATA, 'cron-state.json')
const state = (() => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')) } catch { return {} } })()
const JOBS = [
  { name: 'backup', hh: 2, run: async () => { const d = diskBackup(); if (MODE === 'app') { await db.prepare('DELETE FROM sessions WHERE expires < ?').bind(Date.now()).run(); await db.prepare('DELETE FROM attempts WHERE since < ?').bind(Date.now() - 864e5).run() } return d } },
  // Báo cáo tháng từng nhân viên: 07:00 giờ VN, hàm tự kiểm ngày 1–3 và chỉ gửi 1 lần/tháng/công ty (server/nv-ho-so.js)
  { name: 'bao-cao-thang', hh: 7, run: async () => (mod.cronBaoCaoThang ? await mod.cronBaoCaoThang(env) : 'không có') },
  
]
setInterval(async () => {
  const vn = new Date(Date.now() + 7 * 3600e3), day = vn.toISOString().slice(0, 10)
  for (const j of JOBS) {
    if (vn.getUTCHours() !== j.hh || state[j.name] === day) continue
    state[j.name] = day; fs.writeFileSync(STATE, JSON.stringify(state))
    try { log('cron', j.name, await j.run()) } catch (e) { log('cron lỗi', j.name, e && e.stack || e) }
  }
}, 30000).unref()
