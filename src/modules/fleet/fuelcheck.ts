// Kiểm tra gian lận dầu cho từng lần đổ: (1) nơi đổ cách vị trí xe theo GPS cùng thời điểm, (2) số lít vượt dung tích bình, (3) L/100km bất thường.
import type { Scoped } from '../../core/store'
import type { Cost } from '../../core/types'
import { params } from '../finance/calc'

export const FUEL_GPS_KM = 2
export const kmBetween = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
export interface FuelFlag { kind: 'vi-tri' | 'qua-binh' | 'hao'; level: 'urgent' | 'high'; text: string }
export interface FuelCheck { c: Cost; flags: FuelFlag[]; distKm?: number; l100?: number; norm?: number; tank?: number }
const n1 = (x: number) => x.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
export function checkFuel(s: Scoped, c: Cost): FuelCheck {
  const v = s.vehicles.find((x) => x.id === c.vehicleId), flags: FuelFlag[] = [], out: FuelCheck = { c, flags, tank: v?.tankL, norm: v?.fuelNormL100 }
  if (c.fillLat != null && c.fillLng != null && c.gpsLat != null && c.gpsLng != null) {
    const d = kmBetween([c.fillLat, c.fillLng], [c.gpsLat, c.gpsLng]); out.distKm = d
    if (d > FUEL_GPS_KM) flags.push({ kind: 'vi-tri', level: 'urgent', text: `Nơi đổ cách vị trí xe (GPS) ${n1(d)} km` })
  }
  if (v?.tankL && (c.liters ?? 0) > v.tankL) flags.push({ kind: 'qua-binh', level: 'urgent', text: `${n1(c.liters!)} lít > dung tích bình ${v.tankL} lít` })
  const trip = c.tripId ? s.trips.find((t) => t.id === c.tripId) : undefined
  const km = trip?.distanceKm || ((c.odoAfter ?? 0) - (c.odoBefore ?? 0))
  if (v && km >= 100 && c.liters) {
    const l100 = (c.liters / km) * 100; out.l100 = l100
    const tol = params(s).fuelTolerancePct / 100
    if (l100 > v.fuelNormL100 * (1 + Math.max(tol, 0.2))) flags.push({ kind: 'hao', level: 'high', text: `${n1(l100)} L/100km, định mức ${n1(v.fuelNormL100)}` })
  }
  return out
}
export const fuelChecks = (s: Scoped, from: string, to: string) => s.costs.filter((c) => c.type === 'fuel' && c.date >= from && c.date <= to).map((c) => checkFuel(s, c))
export const FLAG_LABEL: Record<FuelFlag['kind'], string> = { 'vi-tri': 'Sai vị trí', 'qua-binh': 'Quá bình', hao: 'Hao bất thường' }
