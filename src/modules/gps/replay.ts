// Phân tích hành trình GPS: quãng đường, điểm dừng, màu theo tốc độ.
import { distM } from './tracker'
export type TP = { at: number; lat: number; lng: number; speed: number; trip_id?: string | null }
export type Stop = { i: number; lat: number; lng: number; from: number; to: number; min: number }
export const SPEED_BANDS = [
  { max: 40, color: '#22a447', label: '< 40 km/h' },
  { max: 60, color: '#d4a106', label: '40–60' },
  { max: 80, color: '#f08a1c', label: '60–80' },
  { max: 999, color: '#e0262d', label: '> 80 (quá tốc độ xe tải)' },
]
export const speedColor = (v: number) => (SPEED_BANDS.find((b) => v < b.max) ?? SPEED_BANDS[3]).color
/** Điểm dừng: xe ở trong bán kính 120 m từ 5 phút trở lên. */
export function findStops(p: TP[], minMin = 5, radius = 120): Stop[] {
  const out: Stop[] = []
  let i = 0
  while (i < p.length) {
    let j = i
    while (j + 1 < p.length && distM(p[i], p[j + 1]) <= radius) j++
    const min = (p[j].at - p[i].at) / 60e3
    if (j > i && min >= minMin) { out.push({ i, lat: p[i].lat, lng: p[i].lng, from: p[i].at, to: p[j].at, min: Math.round(min) }); i = j + 1 } else i++
  }
  return out
}
export function trackStats(p: TP[]) {
  const cum = [0]
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + distM(p[i - 1], p[i]) / 1000)
  const max = p.reduce((a, x) => Math.max(a, x.speed || 0), 0), moving = p.filter((x) => x.speed > 3)
  return { km: cum[cum.length - 1] ?? 0, cum, maxSpeed: Math.round(max), avgMoving: moving.length ? Math.round(moving.reduce((a, x) => a + x.speed, 0) / moving.length) : 0, over80: p.filter((x) => x.speed > 80).length }
}
/** GeoJSON: mỗi đoạn 2 điểm mang tốc độ để tô màu. */
export const segmentsGeo = (p: TP[]) => ({ type: 'FeatureCollection' as const, features: p.slice(1).map((b, i) => ({ type: 'Feature' as const, properties: { color: speedColor(Math.max(p[i].speed || 0, b.speed || 0)) }, geometry: { type: 'LineString' as const, coordinates: [[p[i].lng, p[i].lat], [b.lng, b.lat]] } })) })
export const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
/** Mốc 0 giờ của ngày (giờ Việt Nam). */
export const dayStart = (day: string) => Date.parse(day + 'T00:00:00+07:00')
