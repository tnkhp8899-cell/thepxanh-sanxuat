// Vị trí trực tiếp cho văn phòng: hỏi máy chủ 20 giây/lần khi đang mở bản đồ (điểm mới nhất của mỗi xe trong 24 giờ).
import { useEffect, useState } from 'react'
import { call } from '../../core/api'
import { setLivePos } from '../vehicles/service'
import type { Vehicle } from '../../core/types'
export type Live = { vehicle_id: string; driver_id?: string; trip_id?: string; at: number; lat: number; lng: number; speed: number; acc?: number; src: string; avg30?: number | null }
export const LIVE_FRESH = 15 * 60e3
/** Bộ nhớ vị trí trực tiếp gần nhất (dùng cho trợ lý AI). */
export const liveCache: { at: number; live: Record<string, Live> } = { at: 0, live: {} }
export async function fetchLive(maxAgeMs = 20000) {
  if (Date.now() - liveCache.at < maxAgeMs) return liveCache.live
  try { const r = await call<{ live: Live[] }>('GET', '/gps/live'); liveCache.live = Object.fromEntries(r.live.map((x) => [x.vehicle_id, x])); liveCache.at = Date.now() } catch { /* giữ bản cũ */ }
  return liveCache.live
}
export function useLiveGps(on = true) {
  const [live, setLive] = useState<Record<string, Live>>({})
  useEffect(() => {
    if (!on) return
    let dead = false
    const pull = async () => {
      if (document.hidden || !navigator.onLine) return
      try {
        const r = await call<{ live: Live[] }>('GET', '/gps/live'); if (dead) return
        const m: Record<string, Live> = {}; for (const x of r.live) { m[x.vehicle_id] = x; setLivePos(x.vehicle_id, x) }
        liveCache.live = m; liveCache.at = Date.now(); setLive(m)
      } catch { /* mất mạng: giữ vị trí cũ */ }
    }
    void pull(); const t = setInterval(pull, 20000)
    return () => { dead = true; clearInterval(t) }
  }, [on])
  return live
}
/** Xe kèm vị trí trực tiếp (nếu điểm GPS còn mới): ghi đè toạ độ, tốc độ, trạng thái chạy/dừng. */
export const withLive = (vs: Vehicle[], live: Record<string, Live>, now = Date.now()): Vehicle[] => vs.map((v) => {
  const l = live[v.id]; if (!l || now - l.at > LIVE_FRESH) return v
  return { ...v, lat: l.lat, lng: l.lng, speed: Math.round(l.speed), status: v.status === 'warning' ? 'warning' : l.speed > 3 ? 'running' : 'stopped' }
})
export const agoText = (at: number, now = Date.now()) => { const m = Math.round((now - at) / 60e3); return m < 1 ? 'vừa xong' : m < 60 ? `${m} phút trước` : `${Math.round(m / 60)} giờ trước` }
/** Giờ đến dự kiến (giống máy chủ): đường chim bay × 1,3 ÷ tốc độ TB 30 phút (25–60 km/h, mặc định 40). */
export function etaOf(pos: { lat: number; lng: number; at: number }, dest: { lat: number; lng: number }, avg?: number | null) {
  const R = 6371, r = Math.PI / 180, x = Math.sin(((dest.lat - pos.lat) * r) / 2) ** 2 + Math.cos(pos.lat * r) * Math.cos(dest.lat * r) * Math.sin(((dest.lng - pos.lng) * r) / 2) ** 2
  const km = 2 * R * Math.asin(Math.sqrt(x)) * 1.3, v = Math.max(25, Math.min(60, Number(avg) || 40))
  return { km: Math.round(km * 10) / 10, at: pos.at + (km / v) * 3600e3 }
}
