// Kiểm tra xung đột khi giao chuyến cho xe / lái xe (bảng điều xe).
import type { Scoped } from '../../core/store'
import type { Trip } from '../../core/types'
const toMin = (s?: string) => { const m = /^(\d{1,2}):(\d{2})/.exec(s ?? ''); return m ? +m[1] * 60 + +m[2] : null }
/** Khung giờ chuyến (phút trong ngày). Thiếu giờ đến → mặc định 4 giờ. */
export function span(t: Trip): [number, number] { const a = toMin(t.departAt) ?? 6 * 60, b0 = toMin(t.etaAt); let b = b0 ?? a + 240; if (b <= a) b += 24 * 60; return [a, b] }
const overlap = (x: [number, number], y: [number, number]) => x[0] < y[1] && y[0] < x[1]
export interface Warn { k: string; level: 'bad' | 'warn'; text: string }
/** Cảnh báo nếu giao chuyến t cho xe vehicleId + lái xe driverId vào ngày date. */
export function conflicts(s: Scoped, t: Trip, vehicleId: string, driverId: string | undefined, date = t.date): Warn[] {
  const out: Warn[] = [], v = s.vehicles.find((x) => x.id === vehicleId), d = driverId ? s.drivers.find((x) => x.id === driverId) : undefined, sp = span(t)
  const same = s.trips.filter((x) => x.id !== t.id && x.date === date && x.status !== 'cancelled')
  const vc = same.filter((x) => x.vehicleId === vehicleId && overlap(span(x), sp))
  if (vc.length) out.push({ k: 'veh-time', level: 'bad', text: `Xe ${v?.plate ?? ''} đã có ${vc.map((x) => `${x.orderNo ?? x.code} (${x.departAt}–${x.etaAt || '?'})`).join(', ')} trùng giờ` })
  const dc = driverId ? same.filter((x) => x.driverId === driverId && overlap(span(x), sp)) : []
  if (dc.length) out.push({ k: 'drv-time', level: 'bad', text: `${d?.name ?? 'Lái xe'} đã có ${dc.map((x) => x.orderNo ?? x.code).join(', ')} trùng giờ` })
  if (!driverId) out.push({ k: 'no-drv', level: 'warn', text: 'Xe chưa có lái xe chính – chọn lái xe cho chuyến' })
  const lv = driverId ? s.leaves.find((l) => l.driverId === driverId && (l.status === 'duyet' || l.status === 'cho') && l.from <= date && l.to >= date) : undefined
  if (lv) out.push({ k: 'leave', level: lv.status === 'duyet' ? 'bad' : 'warn', text: `${d?.name ?? 'Lái xe'} ${lv.status === 'duyet' ? 'nghỉ' : 'xin nghỉ (chờ duyệt)'} ngày này` })
  if (d?.licenseDue && d.licenseDue < date) out.push({ k: 'license', level: 'bad', text: `Bằng lái ${d.name} hết hạn ${d.licenseDue.split('-').reverse().join('/')}` })
  if (v) {
    if (v.registrationDue && v.registrationDue < date) out.push({ k: 'reg', level: 'bad', text: `Xe ${v.plate} hết hạn đăng kiểm` })
    if (v.insuranceDue && v.insuranceDue < date) out.push({ k: 'ins', level: 'bad', text: `Xe ${v.plate} hết hạn bảo hiểm` })
    if (v.kind !== 'tractor' && v.capacityTons > 0 && t.weightTons > v.capacityTons) out.push({ k: 'cap', level: 'warn', text: `Hàng ${t.weightTons} tấn > tải xe ${v.capacityTons} tấn` })
    if (s.workOrders.some((w) => w.vehicleId === v.id && w.priority === 'khan' && (w.status === 'moi' || w.status === 'dang-sua'))) out.push({ k: 'repair', level: 'bad', text: `Xe ${v.plate} đang có lệnh sửa khẩn` })
  }
  return out
}
