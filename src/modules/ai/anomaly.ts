// Phát hiện bất thường bằng thống kê (z-score / so với định mức) — chạy ngay trên trình duyệt.
import type { Scoped } from '../../core/store'
import { addDays, todayISO, num, vnd } from '../../core/format'

export interface Anomaly { id: string; vehicleId: string; plate: string; kind: 'fuel' | 'price' | 'cost'; level: 'danger' | 'warning'; title: string; detail: string; score: number }
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1)
const std = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))) || 1 }

export function anomalies(s: Scoped, windowDays = 21): Anomaly[] {
  const out: Anomaly[] = [], t = todayISO(), from = addDays(t, -windowDays)
  // 1) Tiêu hao nhiên liệu L/100km so với định mức và với cả đội
  const rows = s.vehicles.map((v) => {
    const trips = s.trips.filter((x) => x.vehicleId === v.id && x.date > from && x.date < t && x.status === 'delivered')
    const km = trips.reduce((a, x) => a + x.distanceKm * 2, 0)
    const liters = s.costs.filter((c) => c.vehicleId === v.id && c.type === 'fuel' && c.date > from && c.date < t && c.tripId).reduce((a, c) => a + (c.liters ?? 0), 0)
    return { v, km, liters, rate: km > 200 ? (liters / km) * 100 : NaN }
  })
  const ratios = rows.filter((r) => !isNaN(r.rate)).map((r) => r.rate / r.v.fuelNormL100)
  const m = mean(ratios), sd = std(ratios)
  for (const r of rows) {
    if (isNaN(r.rate)) continue
    const ratio = r.rate / r.v.fuelNormL100, z = (ratio - m) / sd
    if (ratio > 1.2 || z > 2.2) out.push({ id: `fuel-${r.v.id}`, vehicleId: r.v.id, plate: r.v.plate, kind: 'fuel', level: ratio > 1.3 ? 'danger' : 'warning', score: z, title: `Xe ${r.v.plate} tiêu hao nhiên liệu bất thường`, detail: `${num(r.rate, 1)} L/100km trong ${windowDays} ngày, cao hơn định mức ${num(r.v.fuelNormL100)} L/100km khoảng ${num((ratio - 1) * 100)}% (z=${num(z, 1)}). Nên kiểm tra kim phun, rò rỉ hoặc hút trộm dầu.` })
  }
  // 2) Đơn giá dầu lệch bất thường so với trung vị
  const fuel = s.costs.filter((c) => c.type === 'fuel' && c.unitPrice && c.date > from)
  const prices = fuel.map((c) => c.unitPrice!).sort((a, b) => a - b), med = prices[Math.floor(prices.length / 2)] ?? 0
  for (const c of fuel) if (med && c.unitPrice! > med * 1.15) {
    const v = s.vehicles.find((x) => x.id === c.vehicleId)!
    out.push({ id: `price-${c.id}`, vehicleId: v.id, plate: v.plate, kind: 'price', level: 'warning', score: c.unitPrice! / med, title: `Hoá đơn dầu xe ${v.plate} có đơn giá cao bất thường`, detail: `${vnd(c.unitPrice!)}/lít so với giá phổ biến ${vnd(med)}/lít (+${num((c.unitPrice! / med - 1) * 100)}%), ngày ${c.date.split('-').reverse().join('/')}.` })
  }
  // 3) Chi phí tháng này tăng vọt so với trung bình 30 ngày trước đó của chính xe đó
  const m0 = addDays(t, -30), m1 = addDays(t, -60)
  for (const v of s.vehicles) {
    const cur = s.costs.filter((c) => c.vehicleId === v.id && c.date > m0).reduce((a, c) => a + c.amount, 0)
    const prev = s.costs.filter((c) => c.vehicleId === v.id && c.date > m1 && c.date <= m0).reduce((a, c) => a + c.amount, 0)
    if (prev > 0 && cur > prev * 1.8 && cur - prev > 5e6) out.push({ id: `cost-${v.id}`, vehicleId: v.id, plate: v.plate, kind: 'cost', level: 'danger', score: cur / prev, title: `Chi phí xe ${v.plate} tăng vọt`, detail: `30 ngày qua: ${vnd(cur)}, gấp ${num(cur / prev, 1)} lần 30 ngày trước (${vnd(prev)}).` })
  }
  return out.sort((a, b) => (a.level === b.level ? b.score - a.score : a.level === 'danger' ? -1 : 1))
}
