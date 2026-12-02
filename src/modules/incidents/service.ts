// Sự cố: lái xe báo (ảnh lên kho ảnh R2) → chủ/quản lý/điều xe nhận thông báo → nhận xử lý → đóng kèm ghi chú → báo lại lái xe.
import type { Incident } from '../../core/types'
import { update } from '../../core/store'
import { notify } from '../../core/notify'
import { hhmm, todayISO, uid } from '../../core/format'

export const URGENT_KINDS = ['Va chạm / tai nạn', 'Hàng hư hỏng', 'Bị CSGT dừng']
export const INC_STATUS: Record<Incident['status'], { label: string; cls: string }> = {
  open: { label: 'Mới báo', cls: 'bg-[#fee2e2] text-[#b91c1c]' },
  handling: { label: 'Đang xử lý', cls: 'bg-[#fff1e6] text-accent' },
  resolved: { label: 'Đã xử lý', cls: 'bg-[#dcfce7] text-[#15803d]' },
}

export function reportIncident(p: { tenantId: string; vehicleId: string; plate: string; driverId: string; driverName: string; kind: string; description: string; photoIds: string[]; tripId?: string; lat?: number; lng?: number }) {
  const id = uid('i'), now = Date.now()
  update((d) => d.incidents.push({ id, tenantId: p.tenantId, vehicleId: p.vehicleId, driverId: p.driverId, date: todayISO(), time: hhmm(), kind: p.kind, description: p.description, photoIds: p.photoIds, tripId: p.tripId, lat: p.lat, lng: p.lng, status: 'open', updatedAt: now, synced: false }))
  const level = URGENT_KINDS.includes(p.kind) ? 'khan' : 'cao'
  for (const role of ['owner', 'manager', 'dispatcher'] as const) notify({ tenantId: p.tenantId, role, level, title: `Sự cố: ${p.kind} · ${p.plate}`, body: `${p.driverName}${p.description ? ': ' + p.description.slice(0, 120) : ''}`, to: `/owner/dieu-khien/su-co?i=${id}`, photoId: p.photoIds[0] }, { local: false })
  return id
}

export function setIncident(id: string, by: string, st: 'handling' | 'resolved', note?: string) {
  let inc: Incident | undefined
  update((d) => { const i = d.incidents.find((x) => x.id === id); if (!i) return; inc = i
    if (st === 'handling') Object.assign(i, { status: 'handling', handledBy: by, handledAt: Date.now() })
    else Object.assign(i, { status: 'resolved', resolvedBy: by, resolvedAt: Date.now(), resolveNote: note?.trim() || undefined })
    i.updatedAt = Date.now(); i.synced = false })
  if (inc) notify({ tenantId: inc.tenantId, driverId: inc.driverId, level: st === 'resolved' ? 'thuong' : 'cao', title: st === 'resolved' ? `Sự cố "${inc.kind}" đã xử lý xong` : `Đã nhận xử lý sự cố "${inc.kind}"`, body: st === 'resolved' ? (note?.trim() || `${by} đã đóng sự cố`) : `${by} đang xử lý`, to: '/driver/su-co' }, { local: false })
}
