// Nhân sự lái xe: chấm công selfie + GPS, nghỉ phép, khoản lương (thưởng/phạt/phụ cấp), trả lương. Mô hình khớp app chấm công (xem SHARED-SCHEMA.md).
import type { Scoped } from '../../core/store'
import { update } from '../../core/store'
import type { Attendance, Leave, PayItem, PunchFlag } from '../../core/types'
import { daysBetween, hhmm, todayISO, uid, vnd } from '../../core/format'
import { notify } from '../../core/notify'
import { CITIES } from '../../core/geo'

export const SHIFT = { start: '07:05', end: '17:00', radiusM: 800 }
/** Bãi xe chấm công: lấy theo chi nhánh trong Thông tin công ty (toạ độ trung tâm tỉnh/thành). Chưa khai báo chi nhánh → không gắn cờ "ngoài vị trí". */
export const DEPOTS: { name: string; branch?: string; lat: number; lng: number }[] = []
export const FLAG: Record<PunchFlag, { label: string; cls: string }> = { ok: { label: 'Đúng giờ', cls: 'pill-ok' }, late: { label: 'Đi muộn', cls: 'pill-warn' }, early: { label: 'Về sớm', cls: 'pill-warn' }, far: { label: 'Ngoài vị trí', cls: 'pill-bad' }, 'no-gps': { label: 'Không có GPS', cls: 'pill-bad' }, 'no-photo': { label: 'Thiếu ảnh', cls: 'pill-bad' } }
export const LEAVE_TYPE: Record<Leave['type'], string> = { phep: 'Nghỉ phép', om: 'Nghỉ ốm', rieng: 'Việc riêng' }
export const LEAVE_ST: Record<Leave['status'], { label: string; cls: string }> = { cho: { label: 'Chờ duyệt', cls: 'pill-warn' }, duyet: { label: 'Đã duyệt', cls: 'pill-ok' }, tu_choi: { label: 'Từ chối', cls: 'pill-bad' }, huy: { label: 'Đã huỷ', cls: 'pill-mute' } }
export const PI_LABEL: Record<PayItem['type'], string> = { thuong: 'Thưởng', phat: 'Phạt', tam_ung: 'Ứng lương', phu_cap: 'Phụ cấp', tang_ca: 'Tăng ca' }

export const distM = (a: [number, number], b: [number, number]) => { const R = 6371e3, r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r, x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)) }
export function nearestDepot(s: Scoped, lat: number, lng: number) {
  const list = [...DEPOTS, ...(s.tenant.profile?.branches ?? []).filter((b) => !DEPOTS.some((d) => d.branch === b) && CITIES[b]).map((b) => ({ name: `Bãi xe ${b}`, branch: b, lat: CITIES[b][1], lng: CITIES[b][0] }))]
  return list.map((d) => ({ d, m: distM([lat, lng], [d.lat, d.lng]) })).sort((a, b) => a.m - b.m)[0]
}
/** Lấy GPS hiện tại (có thời hạn chờ, báo lỗi rõ ràng). */
export function getGPS(): Promise<{ lat: number; lng: number; acc: number }> {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('Máy không hỗ trợ định vị'))
    navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }), (e) => rej(new Error(e.code === 1 ? 'Bạn chưa cho phép vị trí. Mở cài đặt trình duyệt → Vị trí → Cho phép.' : 'Không lấy được vị trí, thử ra chỗ thoáng.')), { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 })
  })
}
export function punch(s: Scoped, driverId: string, kind: 'in' | 'out', p: { lat?: number; lng?: number; photoId?: string }) {
  const t = todayISO(), time = hhmm(), flags: PunchFlag[] = []
  if (p.lat == null || p.lng == null) flags.push('no-gps')
  const near = p.lat != null && p.lng != null ? nearestDepot(s, p.lat, p.lng) : undefined
  if (near && near.m > SHIFT.radiusM) flags.push('far')
  if (!p.photoId) flags.push('no-photo')
  if (kind === 'in' && time > SHIFT.start) flags.push('late')
  if (kind === 'out' && time < SHIFT.end) flags.push('early')
  if (!flags.length) flags.push('ok')
  const place = near ? (near.m <= SHIFT.radiusM ? near.d.name : `Cách ${near.d.name} ${(near.m / 1000).toFixed(1)} km`) : undefined
  let rec: Attendance | undefined
  update((d) => {
    rec = d.attendance.find((a) => a.tenantId === s.tenant.id && a.driverId === driverId && a.date === t)
    if (!rec) { rec = { id: uid('at'), tenantId: s.tenant.id, updatedAt: Date.now(), driverId, date: t, inFlags: [], outFlags: [] }; d.attendance.push(rec) }
    if (kind === 'in') Object.assign(rec, { checkIn: time, inLat: p.lat, inLng: p.lng, inPhoto: p.photoId, inFlags: flags, inPlace: place })
    else Object.assign(rec, { checkOut: time, outLat: p.lat, outLng: p.lng, outPhoto: p.photoId, outFlags: flags, outPlace: place })
    rec.updatedAt = Date.now(); rec.synced = false
  })
  const name = s.drivers.find((d) => d.id === driverId)?.name
  if (flags.some((f) => f === 'far' || f === 'no-gps')) notify({ tenantId: s.tenant.id, role: 'dispatcher', level: 'cao', title: `${name} chấm công ${kind === 'in' ? 'vào' : 'ra'} ngoài vị trí`, body: place ?? 'Không có GPS', to: '/owner/lai-xe' }, { local: false })
  else if (flags.includes('late')) notify({ tenantId: s.tenant.id, role: 'dispatcher', level: 'thuong', title: `${name} đi muộn (${time})`, body: place ?? '', to: '/owner/lai-xe' }, { local: false })
  return { flags, place, time }
}
export function requestLeave(s: Scoped, driverId: string, p: Pick<Leave, 'type' | 'from' | 'to' | 'reason' | 'half'>) {
  const days = p.half ? 0.5 : daysBetween(p.from, p.to) + 1
  const l: Leave = { ...p, id: uid('lv'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, driverId, days, status: 'cho', createdAt: new Date().toISOString() }
  update((d) => { d.leaves.push(l) })
  const name = s.drivers.find((d) => d.id === driverId)?.name
  for (const [i, role] of (['dispatcher', 'manager', 'owner'] as const).entries()) notify({ tenantId: s.tenant.id, role, level: p.type === 'om' ? 'cao' : 'thuong', title: `${name} xin ${LEAVE_TYPE[p.type].toLowerCase()} ${days} ngày`, body: `${p.from.split('-').reverse().join('/')} → ${p.to.split('-').reverse().join('/')}: ${p.reason}`, to: '/owner/lai-xe/nghi-phep' }, { local: i === 0 })
  return l
}
export function decideLeave(s: Scoped, id: string, ok: boolean, by: string, note = '') {
  const l = s.leaves.find((x) => x.id === id); if (!l) return
  update((d) => { const x = d.leaves.find((y) => y.id === id); if (x) Object.assign(x, { status: ok ? 'duyet' : 'tu_choi', decidedBy: by, decideNote: note || undefined, updatedAt: Date.now(), synced: false }) })
  notify({ tenantId: s.tenant.id, driverId: l.driverId, level: 'thuong', title: `Đơn ${LEAVE_TYPE[l.type].toLowerCase()} ${ok ? 'đã được duyệt' : 'bị từ chối'}`, body: note || `${l.from.split('-').reverse().join('/')} → ${l.to.split('-').reverse().join('/')}`, to: '/driver/nghi-phep' }, { local: false })
}
export const cancelLeave = (id: string) => update((d) => { const x = d.leaves.find((y) => y.id === id); if (x && x.status === 'cho') { x.status = 'huy'; x.updatedAt = Date.now() } })
export function addPayItem(s: Scoped, p: Pick<PayItem, 'driverId' | 'month' | 'type' | 'amount' | 'note'>, by: string) {
  update((d) => { d.payItems.push({ ...p, id: uid('pi'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, date: todayISO(), createdBy: by }) })
  if (p.type === 'thuong' || p.type === 'phat') notify({ tenantId: s.tenant.id, driverId: p.driverId, level: 'thuong', title: `${PI_LABEL[p.type]} ${vnd(p.amount)} vào lương T${+p.month.slice(5)}`, body: p.note, to: '/driver/luong' }, { local: false })
}
export function markPaid(s: Scoped, driverId: string, month: string, amount: number, method: 'vietqr' | 'cash' | 'bank', by: string) {
  update((d) => { d.payPaid.push({ id: uid('pp'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, driverId, month, amount, method, paidAt: new Date().toISOString(), paidBy: by }) })
  notify({ tenantId: s.tenant.id, driverId, level: 'cao', title: `Đã chuyển lương tháng ${+month.slice(5)}`, body: `${vnd(amount)} – kiểm tra tài khoản ngân hàng`, to: '/driver/luong' }, { local: false })
}
