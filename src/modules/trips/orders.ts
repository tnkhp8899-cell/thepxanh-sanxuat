// Tạm ứng kèm lệnh điều xe: tạo đề nghị tạm ứng chi phí ở trạng thái chờ duyệt, gắn với chuyến.
import type { Scoped } from '../../core/store'
import { update } from '../../core/store'
import type { Trip } from '../../core/types'
import { addDays, todayISO, uid } from '../../core/format'

export function requestAdvanceForTrip(s: Scoped, t: Trip, by: string) {
  const d = todayISO(), head = `TU${d.slice(2, 4)}${d.slice(5, 7)}-`, n = s.advances.filter((a) => a.code.startsWith(head)).map((a) => +a.code.slice(head.length) || 0)
  update((db) => { db.advances.push({ id: uid('ad'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, code: head + String((n.length ? Math.max(...n) : 0) + 1).padStart(3, '0'), kind: 'chi-phi', driverId: t.driverId, date: d, amount: t.advance!, purpose: `Tạm ứng theo lệnh ${t.orderNo}: dầu dọc đường, bốc xếp, cầu đường`, target: 'trip', tripId: t.id, vehicleId: t.vehicleId, status: 'cho', settleDue: addDays(d, 7), decideNote: `Đề xuất bởi ${by}` }) })
}
