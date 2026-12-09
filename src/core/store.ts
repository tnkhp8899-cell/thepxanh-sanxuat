import { useSyncExternalStore } from 'react'
import type { DB, User } from './types'
import { DB_VERSION, DEFAULT_PARAMS, emptyDB } from './empty'
import type { Tenant } from './types'
import { clientKey } from './auth'
import { call, getToken, setToken } from './api'
import { loadMeta, resetMeta, setAuthLostHandler, startSync, syncMeta, syncNow, type ServerUser } from './sync'
import { idbGet, idbSet } from './idb'
import { todayISO } from './format'
import { sk } from '../project'

const KEY = 'db-v4'
let db: DB = null as unknown as DB
let rev = 0
const subs = new Set<() => void>()
let saveTimer: number | undefined

/** Mọi bảng dữ liệu theo doanh nghiệp (đều có tenantId). */
export const COLLECTIONS = ['notices'] as const

export async function initStore() {
  let saved: DB | undefined
  try { saved = await idbGet<DB>(KEY) } catch { /* private mode */ }
  const v0 = saved?.version
  db = saved && saved.version >= 4 ? await migrate(saved) : emptyDB()
  if (!saved || v0 !== db.version) await persist()
  window.addEventListener('pagehide', () => { void flushPersist() })
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void flushPersist() })
  await loadMeta()
  setAuthLostHandler(() => { dropSession(); const b = import.meta.env.BASE_URL || '/'; if (!location.pathname.endsWith('/login')) location.replace(b + 'login') })
  if (getToken() && syncMeta()) startSync()
}

async function persist() { try { await idbSet(KEY, db) } catch (e) { console.warn('persist failed', e) } }
/** Ghi IndexedDB ngay (bỏ debounce) — gọi trước khi áp dụng bản cập nhật service worker. */
export async function flushPersist() {
  clearTimeout(saveTimer)
  saveTimer = undefined
  await persist()
}
function emit() { rev++; subs.forEach((f) => f()); clearTimeout(saveTimer); saveTimer = window.setTimeout(persist, 250) }

/** Mã doanh nghiệp & người dùng của bản demo cũ (đã gỡ). Bản ghi mẫu có id dạng `<mã DN>-…`. */
const OLD_DEMO_TENANTS = ['t1', 't2', 't3']
const OLD_DEMO_USERS = new Set(['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8'])
/** v6: gỡ toàn bộ dữ liệu mẫu cũ. Giữ lại bản ghi người dùng tự nhập (id ngẫu nhiên) và lưu một bản sao đầy đủ trước khi xoá. */
async function migrate(d: DB): Promise<DB> {
  for (const k of COLLECTIONS) if (!d[k]) (d as unknown as Record<string, unknown[]>)[k] = []
  if (d.version < DB_VERSION) {
    try { await idbSet('db-backup-before-v6', d) } catch { /* bỏ qua */ }
    const isSeed = (r: { id: string; tenantId: string }) => OLD_DEMO_TENANTS.includes(r.tenantId) && r.id.startsWith(r.tenantId + '-')
    for (const k of COLLECTIONS) (d as unknown as Record<string, { id: string; tenantId: string }[]>)[k] = (d[k] as unknown as { id: string; tenantId: string }[]).filter((r) => !isSeed(r))
    d.users = d.users.filter((u) => !OLD_DEMO_USERS.has(u.id))
    // DN mẫu chỉ còn giữ nếu người dùng đã tự nhập dữ liệu vào đó (không có tài khoản đăng nhập – chờ chuyển lên máy chủ)
    d.tenants = d.tenants.filter((t) => !OLD_DEMO_TENANTS.includes(t.id) || COLLECTIONS.some((k) => (d[k] as unknown as { tenantId: string }[]).some((r) => r.tenantId === t.id)))
    d.version = DB_VERSION
  }
  return d
}
export const getDB = () => db
export const getRev = () => rev
export function update(fn: (d: DB) => void) { fn(db); emit() }
export function subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f) } }
export function useDB<T>(sel: (d: DB) => T): T {
  useSyncExternalStore(subscribe, () => rev)
  return sel(db)
}

/** Lọc theo doanh nghiệp (tenant) — mọi truy vấn đều đi qua đây. */
export type Coll = (typeof COLLECTIONS)[number]
export type Scoped = { tenant: DB['tenants'][number] } & { [K in Coll]: DB[K] }
let scCache: { rev: number; tenantId: string; v: Scoped } | null = null
export function scoped(tenantId: string): Scoped {
  if (scCache && scCache.rev === rev && scCache.tenantId === tenantId) return scCache.v
  const v = { tenant: db.tenants.find((t) => t.id === tenantId)! } as Scoped
  for (const k of COLLECTIONS) (v as unknown as Record<string, unknown[]>)[k] = ((db[k] ?? []) as { tenantId: string }[]).filter((x) => x.tenantId === tenantId)
  scCache = { rev, tenantId, v }
  return v
}

// ---------- Đồng bộ (xem sync.ts) ----------
export { pendingCount, syncState, syncNow } from './sync'
/** Báo cho giao diện vẽ lại mà không đánh dấu dữ liệu đổi (dùng cho trạng thái đồng bộ). */
export function notify() { rev++; subs.forEach((f) => f()) }

// ---------- Phiên đăng nhập (máy chủ) ----------
const SKEY = sk('session')
/** Chuẩn hoá SĐT: bỏ ký tự thừa, +84/84 → 0. */
export const normPhone = (v: string) => { const d = String(v || '').replace(/\D/g, ''); return d.startsWith('84') && d.length >= 11 ? '0' + d.slice(2) : d }
export const phoneOk = (v: string) => /^0\d{9}$/.test(normPhone(v))
type AuthRes = { token: string; user: ServerUser; tenant: Tenant }

/** Nhận phiên từ máy chủ: nạp công ty + người dùng vào bộ nhớ đệm, chuyển dữ liệu cũ chỉ-trên-máy (nếu có) lên công ty trên máy chủ. */
async function adopt(res: AuthRes, phone: string): Promise<{ user: User; moved: number }> {
  const m = syncMeta(), T = res.tenant.id
  if (m && (m.userId !== res.user.id || m.tenantId !== T)) {
    // máy này trước đó đăng nhập người khác → xoá bộ nhớ đệm của công ty cũ (dữ liệu đã nằm trên máy chủ)
    const old = m.tenantId
    update((d) => { for (const k of COLLECTIONS) (d as unknown as Record<string, { tenantId: string }[]>)[k] = (d[k] as unknown as { tenantId: string }[]).filter((r) => r.tenantId !== old); d.tenants = d.tenants.filter((t) => t.id !== old); d.users = d.users.filter((u) => u.tenantId !== old) })
  }
  setToken(res.token)
  let moved = 0
  update((d) => {
    const i = d.tenants.findIndex((t) => t.id === T)
    if (i >= 0) d.tenants[i] = { ...d.tenants[i], ...res.tenant }; else d.tenants.push(res.tenant)
    // Dữ liệu nhập trước khi có máy chủ (công ty chỉ-trên-máy do chính chủ này đăng ký) → chuyển sang công ty trên máy chủ
    if (res.user.role === 'owner') {
      const local = d.tenants.filter((t) => t.id !== T && d.users.some((u) => u.tenantId === t.id && u.role === 'owner' && normPhone(u.phone || '') === phone && String(u.password).startsWith('pbkdf2$')))
      for (const lt of local) {
        for (const k of COLLECTIONS) for (const r of d[k] as unknown as { tenantId: string; updatedAt?: number; synced?: boolean }[]) if (r.tenantId === lt.id) { r.tenantId = T; r.updatedAt = Date.now(); r.synced = false; moved++ }
        const st = d.tenants.find((t) => t.id === T)!
        if (lt.profile) st.profile = { ...lt.profile, ...Object.fromEntries(Object.entries(st.profile ?? {}).filter(([, v]) => v !== '' && v != null && !(Array.isArray(v) && !v.length))) } as typeof lt.profile
        if (lt.params) st.params = { ...lt.params }
        if (lt.perms) st.perms = lt.perms
        d.users = d.users.filter((u) => u.tenantId !== lt.id)
        d.tenants = d.tenants.filter((t) => t.id !== lt.id)
      }
    }
    d.users = d.users.filter((u) => u.id !== res.user.id)
    d.users.push({ ...res.user, email: '', password: '' } as User)
  })
  if (!m || m.userId !== res.user.id || m.tenantId !== T) await resetMeta(T, res.user.id)
  localStorage.setItem(SKEY, res.user.id)
  await flushPersist()
  startSync()
  // lần đầu: chờ kéo dữ liệu (tối đa ~8 giây) để màn hình mở ra đã có số liệu
  await Promise.race([syncNow(), new Promise((r) => setTimeout(r, 8000))])
  return { user: currentUser()!, moved }
}
/** Đăng nhập bằng số điện thoại + mật khẩu (máy chủ kiểm tra). Lỗi → ném Error có thông báo tiếng Việt. */
/** Tên đăng nhập (vd tài khoản quản trị "admin") – dùng thay cho số điện thoại. */
export const isUsername = (v: string) => /^[a-z][a-z0-9_.-]{2,31}$/i.test(String(v || '').trim())
export const loginOk = (v: string) => isUsername(v) || phoneOk(v)
/** Đa công ty: nhận phiên mới của công ty vừa chọn (server/cong-ty.js) – bộ nhớ đệm công ty cũ được dọn như khi đổi tài khoản. */
export async function adoptSession(res: AuthRes): Promise<User> {
  const u = currentUser(), ph = u?.phone ? (isUsername(u.phone) ? u.phone : normPhone(u.phone)) : ''
  return (await adopt(res, ph)).user
}
export async function login(phone: string, password: string, as?: 'owner' | 'staff'): Promise<User> {
  const ph = isUsername(phone) ? phone.trim().toLowerCase() : normPhone(phone)
  const res = await call<AuthRes>('POST', '/login', { phone: ph, key: await clientKey(ph, password), as })
  return (await adopt(res, ph)).user
}
export const phoneTaken = (phone: string) => getDB().users.some((u) => !!u.phone && normPhone(u.phone) === normPhone(phone) && u.tenantId === syncMeta()?.tenantId)
export const hasAccounts = () => !!localStorage.getItem(SKEY) || !!localStorage.getItem(sk('login-kind')) || db.users.length > 0
/** Đăng ký công ty trên máy chủ: tạo doanh nghiệp + tài khoản chủ đầu tiên, rồi đăng nhập luôn. */
export async function registerCompany(p: { company: string; owner: string; phone: string; password: string }): Promise<User | { choDuyet: true; thongBao: string }> {
  const phone = normPhone(p.phone), name = p.company.trim()
  const tenant = { params: DEFAULT_PARAMS(), profile: { legalName: name, shortName: name.toUpperCase(), taxCode: '', address: '', phone, email: '', bankAccount: '', bankName: '', director: p.owner.trim(), chiefAccountant: '', cashier: '', branches: [] } }
  const res = await call<AuthRes & { cho_duyet?: boolean; thong_bao?: string }>('POST', '/register', { company: name, owner: p.owner.trim(), phone, key: await clientKey(phone, p.password), tenant })
  if (res.cho_duyet || !res.token) return { choDuyet: true, thongBao: res.thong_bao || 'Đã gửi đăng ký. Quản trị viên duyệt xong thì anh/chị đăng nhập được.' }
  const { user } = await adopt(res, phone)
  return user
}
/** Chủ / quản lý thêm nhân viên / lái xe (SĐT + mật khẩu ban đầu) trên máy chủ. Lái xe được tạo kèm hồ sơ lái xe. */
export async function addStaff(_tenantId: string, p: { name: string; phone: string; password: string; role: User['role']; driverId?: string; vehicleId?: string; branch?: string }) {
  const phone = normPhone(p.phone)
  const r = await call<{ user: ServerUser }>('POST', '/users', { name: p.name.trim(), phone, key: await clientKey(phone, p.password), role: p.role, branch: p.branch })
  update((d) => { d.users.push({ ...r.user, email: '', password: '' } as User) })
  await flushPersist()
  void syncNow()
  return { userId: r.user.id }
}
type UserPatch = { role?: User['role']; active?: boolean; branch?: string; name?: string; driverId?: string }
/** Sửa vai trò / khoá / chi nhánh tài khoản (máy chủ kiểm quyền). */
export async function patchUser(userId: string, p: UserPatch) {
  const r = await call<{ user: ServerUser }>('PATCH', '/users/' + userId, p)
  update((d) => { const i = d.users.findIndex((x) => x.id === userId); if (i >= 0) d.users[i] = { ...r.user, email: '', password: '' } as User })
}
export async function setUserPassword(userId: string, pw: string) {
  const u = db.users.find((x) => x.id === userId); if (!u?.phone) throw new Error('Tài khoản chưa có số điện thoại')
  await call('PATCH', '/users/' + userId, { key: await clientKey(normPhone(u.phone), pw) })
}
/** Đăng xuất: gửi nốt dữ liệu chờ (tối đa 4 giây), huỷ phiên trên máy chủ. Bộ nhớ đệm giữ lại cho lần đăng nhập sau cùng người. */
/** BẢN DEMO (chưa có máy chủ): mở giao diện với dữ liệu mẫu chỉ nằm trên máy này. Không kiểm tra mật khẩu nào ở trình duyệt,
 *  không gọi máy chủ, không đồng bộ. Đăng nhập thật (vd tài khoản quản trị) luôn do máy chủ kiểm tra. Tắt bằng VITE_DEMO=0. */
export const DEMO_TOKEN = 'demo-local-only'
export const demoEnabled = __DEMO__
export const isDemo = () => getToken() === DEMO_TOKEN
export async function enterDemo(): Promise<User> {
  const T = 'demo-sx', now = Date.now()
  update((d) => {
    if (!d.tenants.some((t) => t.id === T)) d.tenants.push({ id: T, name: 'Bản demo – dữ liệu mẫu', plan: 'pro', createdAt: todayISO(), params: DEFAULT_PARAMS(), profile: { legalName: 'Bản demo – dữ liệu mẫu', shortName: 'DEMO', taxCode: '', address: '', phone: '', email: '', bankAccount: '', bankName: '', director: '', chiefAccountant: '', cashier: '', branches: [] } } as Tenant)
    if (!d.users.some((u) => u.id === 'demo-owner')) d.users.push({ id: 'demo-owner', tenantId: T, updatedAt: now, name: 'Người xem demo', role: 'owner', email: '', password: '', active: true } as User)
  })
  setToken(DEMO_TOKEN)
  localStorage.setItem(SKEY, 'demo-owner')
  await flushPersist()
  return currentUser()!
}
export async function logout() {
  if (isDemo()) return dropSession()
  await Promise.race([syncNow(), new Promise((r) => setTimeout(r, 4000))]).catch(() => {})
  call('POST', '/logout', {}, { timeout: 4000 }).catch(() => {})
  dropSession()
}
function dropSession() { setToken(null); localStorage.removeItem(SKEY); notify() }
export function currentUser(): User | null { if (!getToken()) return null; const id = localStorage.getItem(SKEY); return db.users.find((u) => u.id === id) ?? null }
