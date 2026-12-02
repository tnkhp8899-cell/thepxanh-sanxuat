// Đồng bộ thật với máy chủ: IndexedDB là bộ nhớ đệm ngoại tuyến; mọi thay đổi được dò bằng dấu vân tay (hash)
// so với bản đã gửi, đẩy lên theo lô và kéo bản mới theo con trỏ. Bản ghi mới nhất thắng; xoá = xoá mềm.
import type { DB, Tenant, User } from './types'
import { COLLECTIONS, flushPersist, getDB, notify, subscribe, update } from './store'
import { ApiError, call, getToken } from './api'
import { idbGet, idbSet } from './idb'

export type ServerUser = Omit<User, 'password' | 'email'> & { tenantId: string }
type Change = { c: string; id: string; u: number; d: Record<string, unknown> | null }
type Row = { c: string; id: string; u: number; d: Record<string, unknown> | null }
type SyncRes = { applied: [string, string][]; rejected: [string, string, string][]; rows: Row[]; stale: Row[]; cursor: number; more: boolean; users: ServerUser[]; me: ServerUser }
type Meta = { tenantId: string; userId: string; cursor: number; h: Record<string, number> }

const MKEY = 'sync-meta', QKEY = 'ph-queue'
let meta: Meta | null = null
let busy = false, again = false, timer: number | undefined
let quiet = false
let touched = false // có thay đổi trên máy trong lúc đang đồng bộ → đồng bộ lại ngay khi xong (trước đây phải chờ tới 30 s)
const ping = () => { quiet = true; try { notify() } finally { quiet = false } }
let pending = 0, lastOk = 0, lastErr = '', hint = false
let onAuthLost: (() => void) | null = null

const fnv = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) } return h >>> 0 }
const strip = (k: string, v: unknown) => (k === 'updatedAt' || k === 'synced' ? undefined : v)
const hashOf = (r: object) => fnv(JSON.stringify(r, strip))
const rowsOf = (d: DB, c: string, T: string) => (c === 'tenants' ? d.tenants.filter((t) => t.id === T) : ((d as unknown as Record<string, { tenantId: string }[]>)[c] ?? []).filter((r) => r.tenantId === T)) as unknown as Record<string, unknown>[]

export const syncState = () => ({ pending, lastOk, lastErr, hint, on: !!meta && !!getToken() })
export const pendingCount = () => pending
export const syncMeta = () => meta
export function setAuthLostHandler(f: () => void) { onAuthLost = f }

export async function loadMeta() { try { meta = (await idbGet<Meta>(MKEY)) ?? null } catch { meta = null } }
async function saveMeta() { if (meta) try { await idbSet(MKEY, meta) } catch { /* bỏ qua */ } }
export async function resetMeta(tenantId: string, userId: string) { meta = { tenantId, userId, cursor: 0, h: {} }; await saveMeta() }
export async function clearMeta() { meta = null; try { await idbSet(MKEY, null) } catch { /* */ } }

/** Liệt kê thay đổi chưa gửi (thêm/sửa/xoá) của doanh nghiệp đang đăng nhập. */
function diff(): (Change & { k: string; hh: number })[] {
  if (!meta) return []
  const d = getDB(), T = meta.tenantId, seen = new Set<string>(), out: (Change & { k: string; hh: number })[] = []
  for (const c of ['tenants', ...COLLECTIONS]) for (const r of rowsOf(d, c, T)) {
    const id = String(r.id), k = c + '/' + id, hh = hashOf(r); seen.add(k)
    if (meta.h[k] !== hh) out.push({ c, id, u: Math.max(Number(r.updatedAt) || 0, Date.now()), d: r, k, hh })
  }
  const H = meta.h, gone = Object.keys(H).filter((k) => !seen.has(k) && H[k] !== 0)
  // An toàn: nếu "mất" quá nhiều bản ghi cùng lúc (bộ nhớ trình duyệt bị xoá / hỏng) → KHÔNG gửi lệnh xoá, kéo lại toàn bộ từ máy chủ.
  if (gone.length > 20 && gone.length > Object.keys(meta.h).length / 3) { for (const k of gone) delete meta.h[k]; meta.cursor = 0; return out }
  for (const k of gone) { const i = k.indexOf('/'); out.push({ c: k.slice(0, i), id: k.slice(i + 1), u: Date.now(), d: null, k, hh: 0 }) }
  return out
}
function countPending() { const n = diff().length, was = hint; hint = false; if (n !== pending || was) { pending = n; ping() } }

function applyRows(rows: Row[], dirty: Set<string>, force = false) {
  if (!meta || !rows.length) return
  const T = meta.tenantId
  update((d) => {
    for (const r of rows) {
      const k = r.c + '/' + r.id
      if (dirty.has(k)) continue // máy này đang có bản sửa mới hơn chưa gửi
      if (r.c === 'tenants') {
        if (r.id !== T || !r.d) continue
        const i = d.tenants.findIndex((t) => t.id === T), t = r.d as unknown as Tenant
        if (i >= 0) d.tenants[i] = t; else d.tenants.push(t)
        meta!.h[k] = hashOf(t); continue
      }
      const arr = (d as unknown as Record<string, Record<string, unknown>[]>)[r.c]; if (!arr) continue
      const i = arr.findIndex((x) => x.id === r.id && x.tenantId === T)
      // Máy này sửa bản ghi trong lúc đang chờ máy chủ trả lời (vd. vừa ký xác nhận) → giữ bản trên máy, lần đồng bộ sau gửi lên. Bản bị máy chủ từ chối (force) thì lấy bản máy chủ.
      if (!force && i >= 0 && meta!.h[k] !== undefined && meta!.h[k] !== 0 && hashOf(arr[i]) !== meta!.h[k]) { touched = true; continue }
      if (!r.d) { if (i >= 0) arr.splice(i, 1); meta!.h[k] = 0; continue }
      const rec = { ...r.d, synced: true }
      if (i >= 0) arr[i] = rec; else arr.push(rec)
      meta!.h[k] = hashOf(rec)
    }
  })
}
function applyUsers(list: ServerUser[]) {
  if (!meta || !list?.length) return
  const T = meta.tenantId
  update((d) => {
    const keep = d.users.filter((u) => u.tenantId !== T)
    d.users = [...keep, ...list.map((u) => ({ ...u, email: '', password: '' }) as User)]
  })
}

/** Đẩy + kéo cho tới khi hết thay đổi. Trả về false nếu không tới được máy chủ. */
export async function syncNow(opts: { lazy?: boolean } = {}): Promise<boolean> {
  if (!meta || !getToken() || getToken() === 'demo-local-only') return false
  // do chỉnh sửa trên máy kích hoạt: không có gì để gửi và vừa kéo xong → bỏ qua (tiết kiệm lượt gọi máy chủ)
  if (opts.lazy && !busy && Date.now() - lastOk < 10000 && !diff().length && !(await hasPhotoQueue())) { countPending(); return true }
  if (busy) { again = true; return true }
  if (typeof navigator !== 'undefined' && !navigator.onLine) { countPending(); return false }
  busy = true; touched = false
  try {
    await uploadPhotos()
    for (let round = 0; round < 30; round++) {
      const all = diff(), batch = all.slice(0, 250)
      const res = await call<SyncRes>('POST', '/sync', { since: meta.cursor, changes: batch.map(({ c, id, u, d }) => ({ c, id, u, d })) }, { timeout: 30000 })
      const byK = new Map(batch.map((x) => [x.k, x]))
      const done = new Set<string>()
      for (const [c, id] of res.applied) done.add(c + '/' + id)
      for (const [c, id, why] of res.rejected) if (why !== 'stale') done.add(c + '/' + id) // không có quyền → không gửi lại
      for (const k of done) { const x = byK.get(k)!; if (x) meta.h[k] = x.hh }
      const sent = res.applied.map(([c, id]) => c + '/' + id)
      if (sent.length) update((d) => { for (const k of sent) { const i = k.indexOf('/'), c = k.slice(0, i), id = k.slice(i + 1); const r = ((d as unknown as Record<string, { id: string; synced?: boolean; updatedAt?: number }[]>)[c] ?? []).find((x) => x.id === id); if (r && c !== 'tenants') { r.synced = true; r.updatedAt = byK.get(k)!.u } } })
      const stillDirty = new Set(all.map((x) => x.k).filter((k) => !done.has(k) && !res.stale.some((s) => s.c + '/' + s.id === k)))
      applyRows(res.stale, new Set(), true)
      applyRows(res.rows, stillDirty)
      applyUsers(res.users)
      meta.cursor = Math.max(meta.cursor, res.cursor)
      await flushPersist() // ghi dữ liệu trước, con trỏ đồng bộ sau → không bao giờ lệch (tránh gửi nhầm lệnh xoá)
      await saveMeta()
      if (!res.more && all.length <= batch.length) break
    }
    lastOk = Date.now(); lastErr = ''
    return true
  } catch (e) {
    lastErr = (e as Error).message
    if (e instanceof ApiError && e.status === 401) onAuthLost?.()
    return false
  } finally {
    countPending(); ping(); busy = false
    if (again) { again = false; touched = false; schedule(800) }
    else if (touched) { touched = false; if (diff().length) schedule(800) }
  }
}
export function schedule(ms = 1500, lazy = false) { clearTimeout(timer); timer = window.setTimeout(() => { void syncNow({ lazy }) }, ms) }

let started = false
export function startSync() {
  if (started) return; started = true
  subscribe(() => { if (quiet) return; if (busy) { touched = true; return } hint = true; schedule(1500, true) })
  window.addEventListener('online', () => schedule(300))
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(300) })
  setInterval(() => { if (document.visibilityState === 'visible') void syncNow() }, 30000)
  schedule(300)
}

// ---------- Ảnh: hàng đợi tải lên ----------
export async function queuePhoto(id: string) { const q = (await idbGet<string[]>(QKEY).catch(() => [])) ?? []; if (!q.includes(id)) q.push(id); await idbSet(QKEY, q).catch(() => {}); schedule(500) }
async function hasPhotoQueue() { return !!((await idbGet<string[]>(QKEY).catch(() => [])) ?? []).length }
async function uploadPhotos() {
  const q = (await idbGet<string[]>(QKEY).catch(() => [])) ?? []
  if (!q.length) return
  const left: string[] = []
  for (const id of q) {
    const b = await idbGet<Blob>(`ph:${id}`).catch(() => undefined)
    if (!b) continue
    try { await call('PUT', '/media/' + id, undefined, { raw: b, type: b.type || 'image/webp', timeout: 60000 }) } catch (e) { if (e instanceof ApiError && e.status === 401) throw e; left.push(id) }
  }
  await idbSet(QKEY, left).catch(() => {})
}
