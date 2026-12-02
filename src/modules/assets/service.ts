// Tài sản giao lái xe: biên bản giao / kiểm tra / đổi lái / thu hồi, ảnh từng món, so sánh ảnh lần đầu ↔ gần nhất, thiếu/hỏng/mất có giá trị.
import type { Scoped } from '../../core/store'
import { update } from '../../core/store'
import type { AssetGroup, AssetItem, Condition, Handover, HandoverLine } from '../../core/types'
import { hhmm, todayISO, uid, vnd } from '../../core/format'
import { notify } from '../../core/notify'

export const GROUP: Record<AssetGroup, string> = { hang: 'Sản phẩm / vật tư kê hàng', 'dung-cu': 'Dụng cụ', 'phu-tung': 'Bộ phận / phụ tùng' }
export const COND: Record<Condition, { label: string; cls: string }> = { tot: { label: 'Tốt', cls: 'pill-ok' }, tra: { label: 'Đã dùng / trầy', cls: 'pill-info' }, hong: { label: 'Hỏng', cls: 'pill-bad' }, thieu: { label: 'Thiếu', cls: 'pill-warn' }, mat: { label: 'Mất', cls: 'pill-bad' } }
export const KIND: Record<Handover['kind'], string> = { giao: 'Giao lần đầu', 'kiem-tra': 'Kiểm tra định kỳ', 'doi-lai': 'Đổi lái xe', 'thu-hoi': 'Thu hồi' }
const byTime = (a: Handover, b: Handover) => (a.date + a.time).localeCompare(b.date + b.time)

/** Lịch sử 1 món: các dòng biên bản theo thời gian → ảnh lần đầu & gần nhất. */
export function itemHistory(s: Scoped, itemId: string) {
  const rows = s.handovers.filter((h) => h.lines.some((l) => l.itemId === itemId)).sort(byTime).map((h) => ({ h, l: h.lines.find((l) => l.itemId === itemId)! }))
  const withPhoto = rows.filter((r) => r.l.photoIds.length)
  return { rows, first: withPhoto[0], last: withPhoto[withPhoto.length - 1], latest: rows[rows.length - 1] }
}
export function vehicleAssets(s: Scoped, vehicleId: string) {
  return s.assets.filter((a) => a.vehicleId === vehicleId).map((a) => ({ a, ...itemHistory(s, a.id) }))
}
export const lossOf = (h: Handover) => h.lines.reduce((x, l) => x + (l.lossValue ?? 0), 0)
export function nextHandoverCode(s: Scoped, date: string) {
  const head = `BBGN-${date.slice(2, 4)}${date.slice(5, 7)}-`, n = s.handovers.filter((h) => h.code.startsWith(head)).map((h) => +h.code.slice(head.length) || 0)
  return head + String((n.length ? Math.max(...n) : 0) + 1).padStart(3, '0')
}
export function createHandover(s: Scoped, p: { kind: Handover['kind']; vehicleId: string; driverId: string; fromDriverId?: string; lines: HandoverLine[]; note: string; newItems?: Omit<AssetItem, 'id' | 'tenantId' | 'updatedAt' | 'createdAt' | 'status' | 'vehicleId'>[] }, by: string) {
  const t = todayISO(), h: Handover = { id: uid('hv'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, code: nextHandoverCode(s, t), date: t, time: hhmm(), kind: p.kind, vehicleId: p.vehicleId, driverId: p.driverId, fromDriverId: p.fromDriverId, lines: p.lines, note: p.note, createdBy: by }
  update((d) => {
    d.handovers.push(h)
    for (const l of p.lines) { const a = d.assets.find((x) => x.id === l.itemId); if (!a) continue; if (l.condition === 'mat') a.status = 'lost'; else if (p.kind === 'thu-hoi') a.status = 'returned'; a.updatedAt = Date.now() }
  })
  const loss = lossOf(h), plate = s.vehicles.find((v) => v.id === p.vehicleId)?.plate
  notify({ tenantId: s.tenant.id, driverId: p.driverId, level: loss ? 'cao' : 'thuong', title: `Biên bản ${h.code} cần bạn xác nhận`, body: `${KIND[p.kind]} xe ${plate}: ${p.lines.length} món${loss ? `, thiếu/hỏng/mất ${vnd(loss)}` : ''}`, to: '/driver/tai-san' }, { local: false })
  if (loss) notify({ tenantId: s.tenant.id, role: 'owner', level: 'cao', title: `Tài sản thiếu/hỏng/mất ${vnd(loss)} – xe ${plate}`, body: `${h.code}: ${p.lines.filter((l) => l.lossValue).length} món`, to: '/owner/lai-xe/tai-san?tab=mat-hong' })
  return h
}
export function addAssetItem(s: Scoped, vehicleId: string, p: { name: string; group: AssetGroup; qty: number; unitValue: number; serial?: string }) {
  const a: AssetItem = { ...p, id: uid('as'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, vehicleId, status: 'active', createdAt: todayISO() }
  update((d) => { d.assets.push(a) }); return a
}
/** Lái xe xác nhận (ký) biên bản. */
export function confirmHandover(s: Scoped, id: string, signature: string, note: string) {
  update((d) => { const h = d.handovers.find((x) => x.id === id); if (h) { h.confirmedAt = Date.now(); h.signature = signature; h.driverNote = note || undefined; h.updatedAt = Date.now(); h.synced = false } })
  const h = s.handovers.find((x) => x.id === id)
  notify({ tenantId: s.tenant.id, role: 'dispatcher', level: 'thuong', title: `Lái xe đã ký ${h?.code ?? ''}`, body: note || 'Xác nhận đúng số lượng, tình trạng', to: '/owner/lai-xe/tai-san?tab=bien-ban' }, { local: false })
}
/** Lái xe bấm "Nhận xe": ghi biên bản giao xe đã xác nhận (không kèm tài sản) và báo chủ / điều xe. */
export function acceptVehicle(s: Scoped, vehicleId: string, driverId: string, by: string) {
  const t = todayISO(), now = Date.now(), plate = s.vehicles.find((v) => v.id === vehicleId)?.plate ?? ''
  const h: Handover = { id: uid('hv'), tenantId: s.tenant.id, updatedAt: now, synced: false, code: nextHandoverCode(s, t), date: t, time: hhmm(), kind: 'giao', vehicleId, driverId, lines: [], note: 'Lái xe bấm "Nhận xe" trên app', createdBy: by, confirmedAt: now, driverNote: 'Đã nhận xe' }
  update((d) => { d.handovers.push(h) })
  for (const role of ['owner', 'dispatcher'] as const) notify({ tenantId: s.tenant.id, role, level: 'thuong', title: `${by} đã nhận xe ${plate}`, body: `${h.code} · ${hhmm()} ${t.split('-').reverse().join('/')}`, to: '/owner/lai-xe/tai-san?tab=bien-ban' }, { local: false })
  return h
}
/** Trạng thái nhận xe của lái xe với 1 xe: biên bản chờ ký (chủ lập kèm tài sản) / đã nhận / chưa nhận. */
export function vehicleAcceptState(s: Scoped, vehicleId: string, driverId: string) {
  const hs = s.handovers.filter((h) => h.vehicleId === vehicleId && h.driverId === driverId && h.kind !== 'thu-hoi')
  const pending = hs.find((h) => !h.confirmedAt), done = hs.filter((h) => h.confirmedAt).sort((a, b) => (b.confirmedAt ?? 0) - (a.confirmedAt ?? 0))[0]
  return { pending, done }
}
