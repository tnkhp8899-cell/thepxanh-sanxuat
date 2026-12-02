import type { Scoped } from '../../core/store'
import { getDB, update } from '../../core/store'
import { startDrive, stopDrive } from '../drive/hours'
import type { Trip, TripStatus } from '../../core/types'
import { hhmm, todayISO, uid } from '../../core/format'
import { distance } from '../../core/geo'

export const TRIP_STATUS: Record<TripStatus, { label: string; cls: string }> = {
  pending: { label: 'Chờ nhận', cls: 'bg-[#c2410c] text-white' },
  running: { label: 'Đang chạy', cls: 'bg-[#1d5fe0] text-white' },
  delivered: { label: 'Đã giao', cls: 'bg-[#15803d] text-white' },
  cancelled: { label: 'Đã huỷ', cls: 'bg-gray-400 text-white' },
}
export const CHECKLIST = ['Hàng hóa nguyên vẹn', 'Đúng chủng loại', 'Đúng số lượng', 'Đúng thời gian', 'Khách hàng ký nhận']

export const tripsToday = (s: Scoped) => s.trips.filter((t) => t.date === todayISO())
export const tripCosts = (s: Scoped, t: Trip) => s.costs.filter((c) => c.tripId === t.id).reduce((a, c) => a + c.amount, 0)
export const tripPnL = (s: Scoped, t: Trip) => { const cost = tripCosts(s, t); return { revenue: t.revenue, cost, profit: t.revenue - cost } }

export function acceptTrip(id: string) {
  update((d) => { const t = d.trips.find((x) => x.id === id); if (t) { t.status = 'running'; t.acceptedAt = Date.now(); t.lastUpdate = hhmm(); t.updatedAt = Date.now(); t.synced = false } })
  const t = getDB().trips.find((x) => x.id === id)
  if (t) startDrive({ tenantId: t.tenantId, driverId: t.driverId, vehicleId: t.vehicleId, tripId: t.id, source: 'trip' })
}
export function saveTripProgress(id: string, patch: Partial<Trip>) {
  update((d) => { const t = d.trips.find((x) => x.id === id); if (t) Object.assign(t, patch, { updatedAt: Date.now(), lastUpdate: hhmm(), synced: false }) })
}
export function completeTrip(id: string, patch: Partial<Trip>) {
  saveTripProgress(id, { ...patch, status: 'delivered', completedAt: Date.now() })
  const t = getDB().trips.find((x) => x.id === id)
  if (t && !getDB().trips.some((x) => x.driverId === t.driverId && x.status === 'running')) stopDrive(t.driverId)
}
export function createTrip(tenantId: string, p: { from: string; to: string; customer: string; vehicleId: string; driverId: string; departAt: string; weightTons: number; revenue: number }) {
  const km = distance(p.from, p.to)
  const [h, m] = p.departAt.split(':').map(Number), eta = h * 60 + m + Math.round(km * 2.4 + 60)
  update((d) => {
    const n = d.trips.filter((t) => t.tenantId === tenantId).length + 200
    d.trips.push({ id: uid('trip'), tenantId, updatedAt: Date.now(), synced: true, code: `DH-${todayISO().slice(0, 4)}-${String(n).padStart(5, '0')}`, ...p, date: todayISO(), etaAt: `${String(Math.floor(eta / 60) % 24).padStart(2, '0')}:${String(eta % 60).padStart(2, '0')}`, status: 'pending', distanceKm: km, checklist: [false, false, false, false, false], photos: [] })
  })
}
/** Huỷ chuyến (chỉ chuyến chưa giao). Trả về lý do nếu không huỷ được. */
export function cancelTrip(id: string): string | null {
  let err: string | null = null
  update((d) => { const t = d.trips.find((x) => x.id === id); if (!t) err = 'Không tìm thấy chuyến.'; else if (t.status === 'delivered') err = 'Chuyến đã giao xong, không huỷ được.'; else { t.status = 'cancelled'; t.updatedAt = Date.now(); t.synced = false } })
  return err
}
