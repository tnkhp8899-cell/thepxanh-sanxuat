// Lớp tương thích R2 (Cloudflare) lưu trên đĩa: objects/<key> + meta/<key>.json (contentType, uploaded).
import fs from 'node:fs'
import path from 'node:path'

const safeKey = (k) => { const s = String(k); if (!s || s.includes('\0') || s.split('/').some((p) => p === '..' || p === '.' || p === '') || s.startsWith('/')) throw new Error('khoá không hợp lệ: ' + s); return s }

export class R2 {
  constructor(root) { this.root = root; this.obj = path.join(root, 'objects'); this.meta = path.join(root, 'meta'); fs.mkdirSync(this.obj, { recursive: true }); fs.mkdirSync(this.meta, { recursive: true }) }
  _p(k) { return path.join(this.obj, safeKey(k)) }
  _m(k) { return path.join(this.meta, safeKey(k) + '.json') }
  async put(key, value, opts = {}) {
    let buf
    if (value == null) buf = Buffer.alloc(0)
    else if (typeof value === 'string') buf = Buffer.from(value)
    else if (value instanceof ArrayBuffer) buf = Buffer.from(value)
    else if (ArrayBuffer.isView(value)) buf = Buffer.from(value.buffer, value.byteOffset, value.byteLength)
    else if (typeof value.arrayBuffer === 'function') buf = Buffer.from(await value.arrayBuffer())
    else buf = Buffer.from(await new Response(value).arrayBuffer())
    const p = this._p(key), m = this._m(key)
    fs.mkdirSync(path.dirname(p), { recursive: true }); fs.mkdirSync(path.dirname(m), { recursive: true })
    const tmp = p + '.tmp-' + process.pid + '-' + Date.now(); fs.writeFileSync(tmp, buf); fs.renameSync(tmp, p)
    const meta = { contentType: opts.httpMetadata?.contentType || 'application/octet-stream', uploaded: Date.now(), size: buf.length }
    fs.writeFileSync(m, JSON.stringify(meta))
    return { key, size: buf.length, httpMetadata: { contentType: meta.contentType }, uploaded: new Date(meta.uploaded) }
  }
  _metaOf(key, st) { try { return JSON.parse(fs.readFileSync(this._m(key), 'utf8')) } catch { return { contentType: 'application/octet-stream', uploaded: st.mtimeMs } } }
  async head(key) { const p = this._p(key); if (!fs.existsSync(p)) return null; const st = fs.statSync(p); const m = this._metaOf(key, st); return { key, size: st.size, httpMetadata: { contentType: m.contentType }, uploaded: new Date(m.uploaded) } }
  async get(key) {
    const p = this._p(key); let buf
    try { buf = fs.readFileSync(p) } catch { return null }
    const m = this._metaOf(key, fs.statSync(p)), u8 = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
    return { key, size: buf.length, body: u8, httpMetadata: { contentType: m.contentType }, uploaded: new Date(m.uploaded), arrayBuffer: async () => u8.slice().buffer, text: async () => buf.toString('utf8') }
  }
  async delete(keys) { for (const k of Array.isArray(keys) ? keys : [keys]) { try { fs.unlinkSync(this._p(k)) } catch { /* không có */ } try { fs.unlinkSync(this._m(k)) } catch { /* không có */ } } }
  async list(opts = {}) {
    const prefix = opts.prefix || '', limit = Math.min(Number(opts.limit) || 1000, 1000), out = []
    const walk = (dir, rel) => { let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }) } catch { return } for (const e of ents) { const r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) walk(path.join(dir, e.name), r); else if (!/\.tmp-\d+-\d+$/.test(e.name) && r.startsWith(prefix)) out.push(r) } }
    walk(this.obj, '')
    out.sort()
    const start = opts.cursor ? out.findIndex((k) => k > opts.cursor) : 0
    const page = start < 0 ? [] : out.slice(start, start + limit)
    const objects = page.map((k) => { const st = fs.statSync(this._p(k)); const m = this._metaOf(k, st); return { key: k, size: st.size, uploaded: new Date(m.uploaded), httpMetadata: { contentType: m.contentType } } })
    const truncated = start >= 0 && start + limit < out.length
    return { objects, truncated, cursor: truncated ? page[page.length - 1] : undefined, delimitedPrefixes: [] }
  }
}
