// Thông báo có âm thanh + rung theo mức độ (khẩn / cao / thường). Âm thanh tạo bằng WebAudio (không tải file).
// Tôn trọng: tắt tiếng, giờ yên lặng, giảm chuyển động. iOS cần một lần chạm để mở khoá âm thanh (installAudioUnlock).
import type { Notice, NoticeLevel } from './types'
import { getPrefs } from './prefs'
import { getDB, update } from './store'
import { uid } from './format'

export const LEVEL: Record<NoticeLevel, { label: string; color: string; vib: number[] }> = {
  khan: { label: 'Khẩn', color: '#dc2626', vib: [220, 90, 220, 90, 420] },
  cao: { label: 'Cao', color: '#ea580c', vib: [130, 80, 130] },
  thuong: { label: 'Thường', color: '#1d6ff2', vib: [45] },
}
let ctx: AudioContext | null = null
function ac() { if (!ctx) { const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (C) ctx = new C() } return ctx }
/** Mở khoá âm thanh ở lần chạm đầu tiên (bắt buộc trên iPhone/Safari). */
export function installAudioUnlock() {
  const go = () => { const c = ac(); if (c && c.state !== 'running') { c.resume().catch(() => {}); const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0) } }
  addEventListener('pointerdown', go, { once: true, passive: true }); addEventListener('keydown', go, { once: true })
}
function tone(c: AudioContext, t0: number, f: number, dur: number, vol: number, type: OscillatorType = 'sine', f2?: number) {
  const o = c.createOscillator(), g = c.createGain()
  o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur)
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.02)
}
export function inQuiet(now = new Date()) {
  const p = getPrefs(); if (!p.quiet) return false
  const m = now.getHours() * 60 + now.getMinutes(), [a, b] = [p.quietFrom, p.quietTo].map((x) => { const [h, mm] = x.split(':').map(Number); return h * 60 + mm })
  return a <= b ? m >= a && m < b : m >= a || m < b
}
/** Chuông theo mức: khẩn = 3 hồi hai tông gấp, cao = hai nốt đi lên, thường = một tiếng chuông nhẹ. Khẩn vẫn kêu trong giờ yên lặng. */
export function chime(level: NoticeLevel, force = false) {
  const p = getPrefs()
  if (!force && (!p.sound || (inQuiet() && level !== 'khan'))) return
  const c = ac(); if (!c) return
  if (c.state !== 'running') c.resume().catch(() => {})
  const v = Math.max(0.02, (p.volume / 100) * 0.35), t = c.currentTime + 0.02
  if (level === 'khan') for (let i = 0; i < 3; i++) { tone(c, t + i * 0.36, 988, 0.16, v, 'triangle'); tone(c, t + i * 0.36 + 0.17, 740, 0.16, v, 'triangle') }
  else if (level === 'cao') { tone(c, t, 660, 0.18, v * 0.9); tone(c, t + 0.16, 990, 0.32, v * 0.9) }
  else { tone(c, t, 1318, 0.5, v * 0.55); tone(c, t, 2637, 0.25, v * 0.12) }
}
export function vibrate(level: NoticeLevel, force = false) {
  const p = getPrefs(); if (!p.haptics || (!force && inQuiet() && level !== 'khan')) return
  try { navigator.vibrate?.(LEVEL[level].vib) } catch { /* không hỗ trợ */ }
}
type Listener = (n: Notice) => void
const listeners = new Set<Listener>()
export const onNotice = (f: Listener) => { listeners.add(f); return () => { listeners.delete(f) } }
/** Tạo thông báo trong app (lưu lại), đổ chuông + rung, và hiện thông báo hệ thống nếu đã cho phép. */
export function notify(n: Omit<Notice, 'id' | 'updatedAt' | 'at'>, opts: { local?: boolean } = {}) {
  const full: Notice = { ...n, id: uid('nt'), updatedAt: Date.now(), at: Date.now() }
  update((d) => { d.notices.push(full) })
  if (opts.local !== false) { chime(n.level); vibrate(n.level); listeners.forEach((f) => f(full)); void systemNotify(full) }
  return full
}
export async function systemNotify(n: Pick<Notice, 'title' | 'body' | 'level' | 'to'>) {
  if (!getPrefs().push || typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  if (document.visibilityState === 'visible' && n.level === 'thuong') return
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined)
  const opt: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = { body: n.body, tag: n.title, icon: import.meta.env.BASE_URL + 'icon-192.png?v=5', badge: import.meta.env.BASE_URL + 'icon-192.png?v=5', vibrate: LEVEL[n.level].vib, requireInteraction: n.level === 'khan', data: { to: n.to }, silent: inQuiet() && n.level !== 'khan' }
  if (reg) await reg.showNotification(`${LEVEL[n.level].label}: ${n.title}`, opt).catch(() => {})
  else new Notification(n.title, opt)
}
/** Bật thông báo đẩy: xin quyền + đăng ký với service worker + gửi đăng ký lên máy chủ (khoá VAPID công khai lấy từ máy chủ). */
export async function enablePush(): Promise<{ ok: boolean; msg: string }> {
  if (typeof Notification === 'undefined') return { ok: false, msg: 'Trình duyệt này không hỗ trợ thông báo. Trên iPhone: thêm app ra màn hình chính (iOS 16.4+) rồi bật lại.' }
  const p = await Notification.requestPermission()
  if (p !== 'granted') return { ok: false, msg: 'Bạn chưa cho phép thông báo. Mở cài đặt trình duyệt → Thông báo → Cho phép.' }
  const r = await registerPush().catch((e) => ({ ok: false, msg: String((e as Error)?.message ?? e) }))
  return r.ok ? { ok: true, msg: 'Đã bật: máy này nhận thông báo cả khi đóng app.' } : { ok: true, msg: 'Đã bật thông báo khi app đang mở. Chưa đăng ký được nhận khi đóng app: ' + r.msg }
}
const toKey = (b64: string) => { const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4)); return Uint8Array.from(s, (c) => c.charCodeAt(0)) }
/** Đăng ký (hoặc làm mới) nhận thông báo đẩy cho người đang đăng nhập. Gọi lại an toàn mỗi lần mở app. */
export async function registerPush(): Promise<{ ok: boolean; msg: string }> {
  const reg = await navigator.serviceWorker?.ready.catch(() => undefined)
  if (!reg || !('pushManager' in reg)) return { ok: false, msg: 'trình duyệt không hỗ trợ' }
  const { call } = await import('./api')
  const { key } = await call<{ key: string }>('GET', '/push/key')
  if (!key) return { ok: false, msg: 'máy chủ chưa cấu hình' }
  let sub = await reg.pushManager.getSubscription()
  const want = toKey(key), cur = sub?.options?.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey as ArrayBuffer) : null
  if (sub && cur && (cur.length !== want.length || cur.some((x, i) => x !== want[i]))) { await sub.unsubscribe().catch(() => {}); sub = null }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want })
  await call('POST', '/push/subscribe', sub.toJSON())
  return { ok: true, msg: 'ok' }
}
/** Mở app: đã cho phép thông báo + đang bật → đăng ký lại lặng lẽ (đổi người dùng trên cùng máy, khoá mới…). */
export function autoRegisterPush() {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !getPrefs().push) return
  setTimeout(() => { void registerPush().catch(() => {}) }, 4000)
}
export const myNotices = (uidOrDriver: { userId?: string; role?: string; driverId?: string; tenantId: string }) =>
  getDB().notices.filter((n) => n.tenantId === uidOrDriver.tenantId && (n.userId === uidOrDriver.userId || (n.role && n.role === uidOrDriver.role) || (n.driverId && n.driverId === uidOrDriver.driverId)))
