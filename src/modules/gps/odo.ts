// Odo ước tính = odo nhập tay gần nhất + km GPS (điện thoại lái xe) các ngày sau lần nhập. Dùng để nhắc bảo dưỡng / lốp theo km.
import { useEffect, useSyncExternalStore } from 'react'
import { call } from '../../core/api'
import type { MaintItem, Vehicle } from '../../core/types'
type Day = { vehicle_id: string; day: string; km: number }
let days: Day[] = [], ver = 0, last = 0
const subs = new Set<() => void>()
const vnDay = (ms: number) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10)
export const gpsKmVer = () => ver
export async function refreshGpsKm(force = false) {
  if (!force && Date.now() - last < 60e3) return
  last = Date.now()
  try { days = (await call<{ days: Day[] }>('GET', '/gps/km')).days; ver++; subs.forEach((f) => f()) } catch { /* mất mạng: giữ số cũ */ }
}
/** Gắn vào app văn phòng: tải km GPS khi mở + 10 phút/lần. */
export function useGpsKm() {
  useEffect(() => { void refreshGpsKm(true); const t = setInterval(() => void refreshGpsKm(), 600e3); return () => clearInterval(t) }, [])
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => ver)
}
export const gpsKmAfter = (vehicleId: string, odoAt?: number) => { const d0 = odoAt ? vnDay(odoAt) : ''; return days.filter((d) => d.vehicle_id === vehicleId && d.day > d0).reduce((a, d) => a + d.km, 0) }
export const gpsKmToday = (vehicleId: string) => { const t = vnDay(Date.now()); return days.filter((d) => d.vehicle_id === vehicleId && d.day === t).reduce((a, d) => a + d.km, 0) }
export const estOdo = (v: Pick<Vehicle, 'id' | 'odometerKm' | 'odoAt'>) => Math.round((v.odometerKm || 0) + gpsKmAfter(v.id, v.odoAt))
/** Hạng mục theo km của xe; xe chưa đặt lịch thì dùng mốc "Bảo dưỡng định kỳ" cũ. */
export function planOf(v: Vehicle): (MaintItem & { dueKm: number })[] {
  const p = (v.maintPlan ?? []).filter((x) => x.everyKm > 0).map((x) => ({ ...x, dueKm: x.lastKm + x.everyKm }))
  return p.length ? p : v.nextServiceKm > 0 ? [{ id: 'next', label: 'Bảo dưỡng định kỳ', everyKm: 10000, lastKm: v.nextServiceKm - 10000, dueKm: v.nextServiceKm, kind: 'major' }] : []
}
export const PRESETS: Omit<MaintItem, 'id' | 'lastKm'>[] = [
  { label: 'Thay dầu máy + lọc dầu', everyKm: 10000, kind: 'oil' },
  { label: 'Lọc nhiên liệu, lọc gió', everyKm: 20000, kind: 'filter' },
  { label: 'Đảo lốp', everyKm: 20000, kind: 'tyre' },
  { label: 'Thay lốp', everyKm: 80000, kind: 'tyre' },
  { label: 'Dầu hộp số, dầu cầu', everyKm: 60000, kind: 'oil' },
  { label: 'Bảo dưỡng cấp lớn', everyKm: 40000, kind: 'major' },
]
