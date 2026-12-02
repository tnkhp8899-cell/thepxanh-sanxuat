// Kiểm tra xe trước chuyến (lái xe) → hạng mục "Không đạt" tạo lệnh sửa chữa 1 chạm → hoàn thành tự cập nhật lịch bảo dưỡng.
import { update } from '../../core/store'
import type { Scoped } from '../../core/store'
import type { Inspection, InspItem, WorkOrder } from '../../core/types'
import { addDays, hhmm, todayISO, uid } from '../../core/format'
import { notify } from '../../core/notify'
import { SERVICE_INTERVAL_KM } from '../maintenance/service'

export interface CheckDef { key: string; short: string; label: string; group: string; critical?: boolean; kind: string; hint?: string }
export const CHECKS: CheckDef[] = [
  { key: 'phanh', short: 'Phanh', group: 'An toàn', label: 'Phanh chân, phanh tay, áp suất hơi', critical: true, kind: 'Sửa phanh' },
  { key: 'lop', short: 'Lốp', group: 'An toàn', label: 'Lốp: áp suất, gai, vết cắt, ốc bánh', critical: true, kind: 'Thay/vá lốp' },
  { key: 'den', short: 'Đèn, còi', group: 'An toàn', label: 'Đèn pha, xi nhan, đèn phanh, còi', kind: 'Sửa điện – đèn' },
  { key: 'lai', short: 'Tay lái, gương', group: 'An toàn', label: 'Tay lái, rơ vô lăng, gương', critical: true, kind: 'Sửa hệ thống lái' },
  { key: 'dau-may', short: 'Dầu máy, nước mát', group: 'Động cơ', label: 'Dầu máy, nước làm mát, dầu trợ lực', kind: 'Bảo dưỡng – thay dầu' },
  { key: 'ro-ri', short: 'Rò rỉ', group: 'Động cơ', label: 'Rò rỉ dầu, nhiên liệu, hơi', kind: 'Sửa rò rỉ' },
  { key: 'dong-co', short: 'Động cơ, đèn lỗi', group: 'Động cơ', label: 'Tiếng máy, đèn báo lỗi taplo', kind: 'Kiểm tra động cơ' },
  { key: 'mooc', short: 'Mâm/chốt kéo moóc', group: 'Rơ moóc & hàng', label: 'Mâm kéo, chốt kéo, chân chống moóc', critical: true, kind: 'Sửa mâm/chốt kéo' },
  { key: 'chang', short: 'Chằng buộc', group: 'Rơ moóc & hàng', label: 'Chằng buộc, cáp, tăng đơ, cục kê thép', kind: 'Thay dây chằng/cáp' },
  { key: 'giay-to', short: 'Giấy tờ xe', group: 'Giấy tờ & dụng cụ', label: 'Đăng ký, đăng kiểm, bảo hiểm, bằng lái', kind: 'Bổ sung giấy tờ' },
  { key: 'dung-cu', short: 'Dụng cụ an toàn', group: 'Giấy tờ & dụng cụ', label: 'Bình cứu hoả, tam giác, kích, cờ lê', kind: 'Bổ sung dụng cụ' },
]
export const checkDef = (k?: string) => CHECKS.find((c) => c.key === k)
export const WO_STATUS: Record<WorkOrder['status'], { label: string; pill: string }> = {
  moi: { label: 'Mới tạo', pill: 'pill-warn' }, 'dang-sua': { label: 'Đang sửa', pill: 'pill-info' }, xong: { label: 'Đã xong', pill: 'pill-ok' }, huy: { label: 'Huỷ', pill: 'pill-mute' },
}
export const woTotal = (w: Pick<WorkOrder, 'parts' | 'labor'>) => w.parts.reduce((a, p) => a + p.qty * p.price, 0) + (w.labor || 0)
const nextCode = (list: { code: string }[], pre: string) => { const ym = todayISO().slice(2, 7).replace('-', ''), n = list.filter((x) => x.code.startsWith(`${pre}-${ym}`)).length + 1; return `${pre}-${ym}-${String(n).padStart(3, '0')}` }

export function saveInspection(s: Scoped, p: { vehicleId: string; driverId: string; odo: number; items: InspItem[] }): Inspection {
  const ins: Inspection = { id: uid('ins'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, code: nextCode(s.inspections, 'KT'), date: todayISO(), time: hhmm(), passed: p.items.every((i) => i.ok), ...p, trailerId: s.vehicles.find((v) => v.id === p.vehicleId)?.trailerId }
  update((d) => { d.inspections.push(ins) })
  const bad = p.items.filter((i) => !i.ok), plate = s.vehicles.find((v) => v.id === p.vehicleId)?.plate ?? ''
  if (bad.length) notify({ tenantId: s.tenant.id, role: 'dispatcher', level: bad.some((b) => checkDef(b.key)?.critical) ? 'khan' : 'cao', title: `Xe ${plate} không đạt ${bad.length} mục kiểm tra`, body: bad.map((b) => checkDef(b.key)?.short).join(' · '), to: '/owner/dieu-khien/kiem-tra' }, { local: false })
  return ins
}
/** Một chạm từ hạng mục "Không đạt" → lệnh sửa chữa. */
export function woFromItem(s: Scoped, ins: Inspection, key: string, by: string): WorkOrder {
  const def = checkDef(key), it = ins.items.find((i) => i.key === key)
  const wo: WorkOrder = { id: uid('wo'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, code: nextCode(s.workOrders, 'SC'), vehicleId: ins.vehicleId, date: todayISO(), title: `${def?.short ?? key}${it?.note ? ` – ${it.note}` : ''}`, kind: def?.kind ?? 'Sửa chữa', source: 'inspection', inspectionId: ins.id, itemKey: key, parts: [], labor: 0, status: 'moi', priority: def?.critical ? 'khan' : 'cao', odo: ins.odo, createdBy: by }
  update((d) => { d.workOrders.push(wo); const x = d.inspections.find((i) => i.id === ins.id)?.items.find((i) => i.key === key); if (x) x.woId = wo.id })
  notify({ tenantId: s.tenant.id, role: 'dispatcher', level: wo.priority === 'khan' ? 'khan' : 'cao', title: `Lệnh sửa chữa ${wo.code}`, body: `${s.vehicles.find((v) => v.id === wo.vehicleId)?.plate}: ${wo.title}`, to: '/owner/dieu-khien/kiem-tra' }, { local: false })
  return wo
}
export function newWO(s: Scoped, vehicleId: string, by: string): WorkOrder {
  const v = s.vehicles.find((x) => x.id === vehicleId)
  const wo: WorkOrder = { id: uid('wo'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, code: nextCode(s.workOrders, 'SC'), vehicleId, date: todayISO(), title: 'Bảo dưỡng định kỳ', kind: 'Bảo dưỡng – thay dầu', source: 'manual', parts: [], labor: 0, status: 'moi', priority: 'thuong', odo: v?.odometerKm, createdBy: by }
  update((d) => { d.workOrders.push(wo) }); return wo
}
export function saveWO(w: WorkOrder) { update((d) => { const i = d.workOrders.findIndex((x) => x.id === w.id); if (i >= 0) d.workOrders[i] = { ...w, updatedAt: Date.now(), synced: false } }) }
/** Hoàn thành: ghi nhận chi phí sửa chữa vào sổ bảo dưỡng (vào giá vốn/lãi lỗ xe) và dời mốc bảo dưỡng/đăng kiểm. */
export function completeWO(w: WorkOrder) {
  update((d) => {
    const x = d.workOrders.find((k) => k.id === w.id); if (!x) return
    const v = d.vehicles.find((k) => k.id === w.vehicleId), odo = Math.max(w.odo ?? 0, v?.odometerKm ?? 0)
    Object.assign(x, w, { status: 'xong', doneDate: todayISO(), odo, updatedAt: Date.now(), synced: false })
    const mid = x.maintenanceId ?? uid('m')
    const rec = { id: mid, tenantId: w.tenantId, vehicleId: w.vehicleId, kind: w.kind, cost: woTotal(w), odometerKm: odo, date: todayISO(), note: `${w.code}: ${w.title}`, supplierId: w.supplierId, updatedAt: Date.now(), synced: false }
    const i = d.maintenance.findIndex((m) => m.id === mid); if (i >= 0) d.maintenance[i] = rec; else d.maintenance.push(rec)
    x.maintenanceId = mid
    if (v) {
      if (/bảo dưỡng|dầu/i.test(w.kind)) v.nextServiceKm = odo + SERVICE_INTERVAL_KM
      if (/đăng kiểm/i.test(w.kind)) v.registrationDue = addDays(todayISO(), 180)
      v.odometerKm = odo; v.odoAt = Date.now()
      if (v.status === 'warning' && !d.workOrders.some((o) => o.vehicleId === v.id && o.id !== w.id && o.priority === 'khan' && (o.status === 'moi' || o.status === 'dang-sua'))) v.status = 'stopped'
    }
  })
}
export const openWOs = (s: Scoped) => s.workOrders.filter((w) => w.status === 'moi' || w.status === 'dang-sua')
