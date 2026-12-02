// Giấy tờ xe: đăng ký, bảo hiểm, đăng kiểm, phù hiệu… kèm ảnh. Lái xe xem được khi mất mạng (ảnh tải sẵn về máy).
import type { Vehicle, VehicleDoc, VehicleDocKind } from '../../core/types'
import type { Scoped } from '../../core/store'
import { update } from '../../core/store'
import { todayISO, uid } from '../../core/format'

export const DOC_KIND: Record<VehicleDocKind, string> = {
  'dang-ky': 'Giấy đăng ký xe', 'bao-hiem': 'Bảo hiểm TNDS', 'dang-kiem': 'Giấy chứng nhận đăng kiểm', 'phu-hieu': 'Phù hiệu xe tải', 'bao-hiem-hang': 'Bảo hiểm hàng hoá', 'phi-duong-bo': 'Phí bảo trì đường bộ', khac: 'Giấy tờ khác',
}
const dd = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000)
export type DocState = { cls: string; label: string; level: 'bad' | 'warn' | 'ok' | 'none'; days?: number }
export function docState(expires?: string, today = todayISO()): DocState {
  if (!expires) return { cls: 'pill-mute', label: 'Không thời hạn', level: 'none' }
  const n = dd(expires, today)
  if (n < 0) return { cls: 'pill-bad', label: `Quá hạn ${-n} ngày`, level: 'bad', days: n }
  if (n === 0) return { cls: 'pill-bad', label: 'Hết hạn hôm nay', level: 'bad', days: 0 }
  if (n <= 30) return { cls: 'pill-warn', label: `Còn ${n} ngày`, level: 'warn', days: n }
  return { cls: 'pill-ok', label: `Còn hạn (${n} ngày)`, level: 'ok', days: n }
}
/** Giấy tờ của 1 xe: bản ghi có ảnh + hạn đăng kiểm/bảo hiểm khai ở hồ sơ xe (nếu chưa có bản ghi tương ứng). */
export function docsOf(s: Scoped, v: Vehicle) {
  const list: (VehicleDoc & { virtual?: boolean })[] = s.vehicleDocs.filter((d) => d.vehicleId === v.id)
  const has = (k: VehicleDocKind) => list.some((d) => d.kind === k)
  const base = { tenantId: v.tenantId, updatedAt: 0, vehicleId: v.id, photoIds: [] as string[], virtual: true }
  if (!has('dang-kiem') && v.registrationDue) list.push({ ...base, id: `v-dk-${v.id}`, kind: 'dang-kiem', expires: v.registrationDue, note: 'Hạn khai ở hồ sơ xe – chưa có ảnh' })
  if (!has('bao-hiem') && v.insuranceDue) list.push({ ...base, id: `v-bh-${v.id}`, kind: 'bao-hiem', expires: v.insuranceDue, note: 'Hạn khai ở hồ sơ xe – chưa có ảnh' })
  const order: VehicleDocKind[] = ['dang-ky', 'dang-kiem', 'bao-hiem', 'phi-duong-bo', 'phu-hieu', 'bao-hiem-hang', 'khac']
  return list.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
}
export function saveDoc(s: Scoped, p: Omit<VehicleDoc, 'id' | 'tenantId' | 'updatedAt'> & { id?: string }) {
  update((d) => {
    const i = p.id ? d.vehicleDocs.findIndex((x) => x.id === p.id) : -1
    const row: VehicleDoc = { ...p, id: p.id && i >= 0 ? p.id : uid('vd'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false }
    if (i >= 0) d.vehicleDocs[i] = row; else d.vehicleDocs.push(row)
    // Đồng bộ hạn về hồ sơ xe để nhắc hạn / cảnh báo dùng chung
    const v = d.vehicles.find((x) => x.id === p.vehicleId)
    if (v && p.expires && (p.kind === 'dang-kiem' || p.kind === 'bao-hiem')) { if (p.kind === 'dang-kiem') v.registrationDue = p.expires; else v.insuranceDue = p.expires; v.updatedAt = Date.now(); v.synced = false }
  })
}
export function deleteDoc(id: string) { update((d) => { d.vehicleDocs = d.vehicleDocs.filter((x) => x.id !== id) }) }
