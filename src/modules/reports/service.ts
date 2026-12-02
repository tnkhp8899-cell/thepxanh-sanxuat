import type { Scoped } from '../../core/store'
import { addDays, todayISO } from '../../core/format'

export type Range = 'today' | 'week' | 'month' | 'lastMonth' | 'year'
export const RANGE_LABEL: Record<Range, string> = { today: 'Hôm nay', week: '7 ngày qua', month: 'Tháng này', lastMonth: 'Tháng trước', year: 'Năm nay' }
export function inRange(date: string, r: Range) {
  const t = todayISO()
  if (r === 'today') return date === t
  if (r === 'week') return date > addDays(t, -7) && date <= t
  if (r === 'month') return date.slice(0, 7) === t.slice(0, 7)
  if (r === 'year') return date.slice(0, 4) === t.slice(0, 4)
  const d = new Date(t + 'T00:00:00'); d.setDate(0)
  return date.slice(0, 7) === `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
export interface VehiclePnL { vehicleId: string; plate: string; revenue: number; fuel: number; toll: number; repair: number; other: number; cost: number; profit: number; trips: number; km: number; liters: number }
export function pnlByVehicle(s: Scoped, r: Range): VehiclePnL[] {
  return s.vehicles.map((v) => {
    const trips = s.trips.filter((t) => t.vehicleId === v.id && t.status !== 'cancelled' && inRange(t.date, r))
    const costs = s.costs.filter((c) => c.vehicleId === v.id && inRange(c.date, r))
    const sum = (k: string) => costs.filter((c) => c.type === k).reduce((a, c) => a + c.amount, 0)
    const revenue = trips.reduce((a, t) => a + t.revenue, 0), cost = costs.reduce((a, c) => a + c.amount, 0)
    return { vehicleId: v.id, plate: v.plate, revenue, fuel: sum('fuel'), toll: sum('toll'), repair: sum('repair') + sum('parts'), other: sum('other') + sum('roadfee'), cost, profit: revenue - cost, trips: trips.length, km: trips.reduce((a, t) => a + t.distanceKm, 0), liters: costs.reduce((a, c) => a + (c.liters ?? 0), 0) }
  })
}
export function totals(s: Scoped, r: Range) {
  const rows = pnlByVehicle(s, r)
  const revenue = rows.reduce((a, x) => a + x.revenue, 0), cost = rows.reduce((a, x) => a + x.cost, 0)
  return { revenue, cost, profit: revenue - cost, rows }
}
export function dailySeries(s: Scoped, days = 14) {
  const t = todayISO()
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(t, i - days + 1)
    const revenue = s.trips.filter((x) => x.date === d && x.status !== 'cancelled').reduce((a, x) => a + x.revenue, 0)
    const cost = s.costs.filter((x) => x.date === d).reduce((a, x) => a + x.amount, 0)
    return { date: d, revenue, cost, profit: revenue - cost }
  })
}
export function exportCSV(rows: VehiclePnL[], filename: string) {
  const head = 'Biển số,Số chuyến,Km,Doanh thu,Nhiên liệu,Cầu đường,Sửa chữa,Khác,Tổng chi phí,Lãi/Lỗ\n'
  const body = rows.map((r) => [r.plate, r.trips, r.km, r.revenue, r.fuel, r.toll, r.repair, r.other, r.cost, r.profit].join(',')).join('\n')
  const blob = new Blob(['\ufeff' + head + body], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click()
}
