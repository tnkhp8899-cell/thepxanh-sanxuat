// GPS điện thoại lái xe: chỉ bật khi đang chạy chuyến hoặc đang lái (nhật ký giờ lái đang mở).
// Tiết kiệm pin: không dùng chế độ chính xác cao, lấy lại vị trí cũ ≤30 giây; chỉ lưu 1 điểm khi đi được ≥50 m
// và đã qua ≥60 giây (đứng yên: 5 phút/điểm), gửi gộp 2 phút/lần; mất sóng thì giữ hàng đợi trên máy, có sóng gửi bù.
import { useSyncExternalStore } from 'react'
import { call } from '../../core/api'

type Pt = { v: string; t?: string; at: number; lat: number; lng: number; speed: number; acc?: number }
export type GpsCfg = { vehicleId: string; tripId?: string; dest?: { lat: number; lng: number; r: number } }
export type GpsState = { on: boolean; denied: boolean; err?: string; lastFix?: number; lastSent?: number; queued: number; pos?: { lat: number; lng: number; at: number; speed: number } }
export const gpsNow = () => st
const QK = 'fp-gps-q', fast = () => localStorage.getItem('fp-gps-fast') === '1' // fast: chỉ để kiểm thử tự động
const gap = () => (fast() ? 2e3 : 60e3), beat = () => (fast() ? 6e3 : 300e3), flushGap = () => (fast() ? 3e3 : 120e3)
let watchId: number | null = null, cfg: GpsCfg | null = null, last: Pt | null = null, lastFlush = 0, timer: ReturnType<typeof setInterval> | null = null, busy = false
let arriveFn: ((tripId: string, d: number) => void) | null = null, arrivedFor = ''
/** Hàng rào địa lý: gọi khi xe vào bán kính điểm giao của chuyến đang chạy (mỗi chuyến 1 lần). */
export const onArrive = (f: typeof arriveFn) => { arriveFn = f }
let st: GpsState = { on: false, denied: false, queued: 0 }
const subs = new Set<() => void>()
const emit = (p: Partial<GpsState>) => { st = { ...st, ...p }; subs.forEach((f) => f()) }
const readQ = (): Pt[] => { try { return JSON.parse(localStorage.getItem(QK) || '[]') } catch { return [] } }
const writeQ = (q: Pt[]) => { localStorage.setItem(QK, JSON.stringify(q.slice(-500))); emit({ queued: Math.min(q.length, 500) }) }
export const distM = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const R = 6371e3, r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(x))
}
function onPos(p: GeolocationPosition) {
  if (!cfg) return
  const at = p.timestamp || Date.now(), lat = p.coords.latitude, lng = p.coords.longitude
  const d = last ? distM(last, { lat, lng }) : Infinity, dt = last ? at - last.at : Infinity
  const speed = p.coords.speed != null && p.coords.speed >= 0 ? p.coords.speed * 3.6 : last && dt > 0 && d < Infinity ? (d / (dt / 1000)) * 3.6 : 0
  emit({ lastFix: Date.now(), denied: false, err: undefined, pos: { lat, lng, at, speed: Math.round(speed) } })
  if (cfg.dest && cfg.tripId && arrivedFor !== cfg.tripId && (p.coords.accuracy || 0) <= Math.max(150, cfg.dest.r)) { const dd = distM(cfg.dest, { lat, lng }); if (dd <= cfg.dest.r) { arrivedFor = cfg.tripId; arriveFn?.(cfg.tripId, Math.round(dd)) } }
  if ((p.coords.accuracy || 0) > 300) return // điểm nhảy (sóng yếu, định vị qua trạm): bỏ
  if (!(dt >= beat() || (dt >= gap() && d >= 50) || (d >= 1000 && dt >= gap() / 3))) return
  last = { v: cfg.vehicleId, t: cfg.tripId, at, lat, lng, speed: Math.round(Math.min(speed, 130) * 10) / 10, acc: Math.round(p.coords.accuracy || 0) }
  const q = readQ(); q.push(last); writeQ(q)
  if (!lastFlush || Date.now() - lastFlush >= flushGap() || q.length >= 20) void flush()
}
function onErr(e: GeolocationPositionError) { emit(e.code === 1 ? { denied: true, err: 'Chưa cho phép vị trí' } : { err: e.code === 3 ? 'Chưa bắt được GPS' : 'Không lấy được vị trí' }) }
export async function flush() {
  if (busy || !navigator.onLine) return
  const q = readQ(); if (!q.length) return
  busy = true; lastFlush = Date.now()
  try {
    const groups = new Map<string, Pt[]>()
    for (const p of q) { const k = p.v + '|' + (p.t || ''); groups.set(k, [...(groups.get(k) || []), p]) }
    for (const [k, pts] of groups) {
      const [vehicleId, tripId] = k.split('|')
      await call('POST', '/gps/ping', { vehicleId, tripId: tripId || undefined, pts: pts.map(({ at, lat, lng, speed, acc }) => ({ at, lat, lng, speed, acc })) }).catch((e: Error) => { if (!/giao cho bạn|403/.test(String(e?.message))) throw e })
    }
    const sent = new Set(q.map((p) => p.at)); writeQ(readQ().filter((p) => !sent.has(p.at))); emit({ lastSent: Date.now() })
  } catch { /* giữ hàng đợi, gửi lại lần sau */ } finally { busy = false }
}
/** Bật/đổi xe-chuyến đang theo dõi. Gọi lại an toàn. */
export function startGps(c: GpsCfg) {
  cfg = c
  if (!('geolocation' in navigator)) { emit({ on: false, err: 'Máy không có GPS' }); return }
  if (watchId == null) {
    watchId = navigator.geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: false, maximumAge: 30000, timeout: 60000 })
    timer = setInterval(() => { void flush() }, flushGap())
    addEventListener('online', flush)
  }
  emit({ on: true })
}
export function stopGps() {
  if (watchId != null) navigator.geolocation.clearWatch(watchId)
  if (timer) clearInterval(timer)
  removeEventListener('online', flush)
  watchId = null; timer = null; cfg = null; last = null
  void flush(); emit({ on: false })
}
export function retryGps() { if (cfg) { const c = cfg; stopGps(); startGps(c) } }
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useGps = () => useSyncExternalStore(sub, () => st)
