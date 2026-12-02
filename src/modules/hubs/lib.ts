// Số liệu dùng chung cho các trang tổng quan mục lớn (Điều khiển, Quản lý xe, Lái xe, Khách hàng, Báo cáo).
import type { Scoped } from '../../core/store'
import type { CostType, Trip } from '../../core/types'
import { pnl, tripCost } from '../finance/calc'
import { COST_GROUP } from '../costs/service'
import type { Span } from '../../ui/period'

export interface F { vehicleId?: string; driverId?: string; customerId?: string }
const okT = (t: Trip, f: F) => (!f.vehicleId || t.vehicleId === f.vehicleId || t.trailerId === f.vehicleId) && (!f.driverId || t.driverId === f.driverId) && (!f.customerId || t.customerId === f.customerId)
export const tripsIn = (s: Scoped, sp: Span, f: F = {}, st: Trip['status'] | 'any' = 'delivered') => s.trips.filter((t) => (st === 'any' ? t.status !== 'cancelled' : t.status === st) && t.date >= sp.from && t.date <= sp.to && okT(t, f))
export const revenue = (s: Scoped, sp: Span, f: F = {}) => tripsIn(s, sp, f).reduce((a, t) => a + t.revenue + (t.otherIncome ?? 0), 0)
export const km = (s: Scoped, sp: Span, f: F = {}) => tripsIn(s, sp, f).reduce((a, t) => a + (t.distanceKm || 0), 0)
/** Lãi gộp theo giá vốn thực tế (dầu, phí cầu đường, lương chuyến, sửa chữa/phụ tùng, phí định kỳ, khấu hao). */
export function gross(s: Scoped, sp: Span, f: F = {}) {
  if (f.driverId) return tripsIn(s, sp, f).reduce((a, t) => a + tripCost(s, t).gross, 0)
  return pnl(s, sp.from, sp.to, 'actual', { vehicleId: f.vehicleId, customerId: f.customerId }).gross
}
const inS = (d: string, sp: Span) => d >= sp.from && d <= sp.to
/** Chi phí xe theo nhóm (sổ chi phí + bảo dưỡng + giao dịch ETC). */
export function costGroups(s: Scoped, sp: Span, f: F = {}) {
  const m = new Map<string, number>(), put = (k: string, v: number) => v && m.set(k, (m.get(k) ?? 0) + v)
  for (const c of s.costs) if (inS(c.date, sp) && (!f.vehicleId || c.vehicleId === f.vehicleId) && (!f.driverId || c.driverId === f.driverId)) put(COST_GROUP[c.type as CostType] ?? 'Khác', c.amount)
  if (!f.driverId) {
    for (const x of s.maintenance) if (inS(x.date, sp) && (!f.vehicleId || x.vehicleId === f.vehicleId || x.trailerId === f.vehicleId)) put('Sửa chữa & bảo dưỡng', x.cost)
    for (const e of s.etcTxns) if (inS(e.date, sp) && (!f.vehicleId || e.vehicleId === f.vehicleId) && !s.costs.some((c) => c.tripId && c.tripId === e.tripId && c.type === 'toll')) put('Phí cầu đường', e.amount)
  }
  return [...m].map(([label, value]) => ({ label, value }))
}
export const costTotal = (s: Scoped, sp: Span, f: F = {}) => costGroups(s, sp, f).reduce((a, x) => a + x.value, 0)
export function liters(s: Scoped, sp: Span, f: F = {}) { return s.costs.filter((c) => c.type === 'fuel' && inS(c.date, sp) && (!f.vehicleId || c.vehicleId === f.vehicleId) && (!f.driverId || c.driverId === f.driverId)).reduce((a, c) => a + (c.liters ?? 0), 0) }
export const l100 = (s: Scoped, sp: Span, f: F = {}) => { const k = km(s, sp, f), l = liters(s, sp, f); return k > 0 && l > 0 ? (l / k) * 100 : 0 }
/** Thu tiền khách trong kỳ (phiếu thu gắn khách hàng). */
export const collected = (s: Scoped, sp: Span, customerId?: string) => s.vouchers.filter((v) => v.kind === 'thu' && v.partyType === 'customer' && (!customerId || v.partyId === customerId) && inS(v.date, sp)).reduce((a, v) => a + v.amount, 0)
/** Giờ lái (ms) theo nhật ký giờ lái trong kỳ. */
export function driveMs(s: Scoped, sp: Span, driverId?: string) {
  const a = new Date(sp.from + 'T00:00:00').getTime(), b = new Date(sp.to + 'T23:59:59').getTime(), now = Date.now()
  return s.driveLogs.filter((l) => !driverId || l.driverId === driverId).reduce((x, l) => x + Math.max(0, Math.min(b, l.end ?? now) - Math.max(a, l.start)), 0)
}
export function onTimePct(s: Scoped, sp: Span, f: F = {}) {
  const t = tripsIn(s, sp, f).filter((x) => x.completedAt && x.etaAt); if (!t.length) return 0
  return (t.filter((x) => x.completedAt! <= new Date(`${x.date}T${x.etaAt.length === 5 ? x.etaAt : '23:59'}:00`).getTime() + 30 * 60_000).length / t.length) * 100
}
export function by<T>(rows: T[], key: (r: T) => string, val: (r: T) => number) { const m = new Map<string, number>(); for (const r of rows) { const k = key(r); m.set(k, (m.get(k) ?? 0) + val(r)) } return [...m].map(([label, value]) => ({ label, value })) }
export const plateOf = (s: Scoped, id?: string) => s.vehicles.find((v) => v.id === id)?.plate ?? s.trailers.find((r) => r.id === id)?.plate ?? '—'
export const driverOf = (s: Scoped, id?: string) => s.drivers.find((d) => d.id === id)?.name ?? '—'
export const customerOf = (s: Scoped, t: Trip) => s.customers.find((c) => c.id === t.customerId)?.name ?? (t.customer || '—')
