import { getDB, update } from '../../core/store'
import type { Scoped } from '../../core/store'
import type { Driver } from '../../core/types'
import { todayISO } from '../../core/format'

export function driverStats(s: Scoped, d: Driver) {
  const month = todayISO().slice(0, 7)
  const trips = s.trips.filter((t) => t.driverId === d.id && t.date.startsWith(month))
  const delivered = trips.filter((t) => t.status === 'delivered')
  // Đúng giờ = % chuyến đã giao xong trước giờ dự kiến (+30 phút); chưa có chuyến giao → không tính
  const timed = delivered.map((t) => { const due = Date.parse(String(t.etaAt || '').includes('T') ? t.etaAt : `${t.date}T${t.etaAt || '23:59'}`); return t.completedAt && due ? t.completedAt <= due + 30 * 60e3 : null }).filter((x) => x !== null)
  const onTime: number | null = timed.length ? Math.round((timed.filter(Boolean).length / timed.length) * 100) : null
  return { tripsMonth: trips.length, delivered: delivered.length, km: delivered.reduce((a, t) => a + t.distanceKm, 0), revenue: delivered.reduce((a, t) => a + t.revenue, 0), onTime }
}
export const initials = (name: string) => name.split(' ').slice(-1)[0][0]
/** Xoá tài xế. Không xoá được khi tài xế còn tài khoản đăng nhập app hoặc đang chạy chuyến. */
export function removeDriver(id: string): string | null {
  const db = getDB()
  if (db.users.some((u) => u.driverId === id)) return 'Tài xế đang có tài khoản đăng nhập app tài xế – hãy thu hồi tài khoản trước.'
  if (db.trips.some((t) => t.driverId === id && t.status === 'running')) return 'Tài xế đang chạy chuyến – chờ giao xong hoặc huỷ chuyến trước.'
  update((d) => { d.drivers = d.drivers.filter((x) => x.id !== id); d.vehicles.forEach((v) => { if (v.driverId === id) v.driverId = undefined }) })
  return null
}
