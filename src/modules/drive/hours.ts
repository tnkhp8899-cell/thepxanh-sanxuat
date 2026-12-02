// Giờ lái xe theo quy định VN (Luật TTATGTĐB 2024, Điều 64): lái liên tục ≤ 4 giờ, ≤ 10 giờ/ngày, ≤ 48 giờ/tuần.
// Nghỉ ≥ 15 phút thì tính lại thời gian lái liên tục. Nguồn dữ liệu: chuyến (nhận → giao xong) + nút Tạm nghỉ / Lái tiếp.
import type { DB, DriveLog, ID } from '../../core/types'
import type { Scoped } from '../../core/store'
import { getDB, update } from '../../core/store'
import { uid } from '../../core/format'

export const H = 3600_000, MIN = 60_000
export const LIMIT = { cont: 4 * H, day: 10 * H, week: 48 * H, breakReset: 15 * MIN, maxOpen: 14 * H }
export const PRE = { cont: 15 * MIN, day: 30 * MIN, week: 2 * H } // báo trước khi chạm ngưỡng

const dayStart = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }
export const weekStart = (t: number) => { const d = new Date(dayStart(t)); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return d.getTime() }
export const isoDay = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** Các đoạn lái của 1 lái xe (đoạn đang mở tính đến `now`, tối đa 14 giờ để tránh quên bấm làm sai số liệu). */
export function segments(logs: DriveLog[], driverId: ID, now = Date.now()) {
  return logs.filter((l) => l.driverId === driverId && l.start <= now).map((l) => ({ a: l.start, b: Math.min(l.end ?? now, l.start + LIMIT.maxOpen, now), open: l.end == null, id: l.id }))
    .filter((x) => x.b > x.a).sort((x, y) => x.a - y.a)
}
const clip = (sg: { a: number; b: number }[], from: number, to: number) => sg.reduce((s, x) => s + Math.max(0, Math.min(x.b, to) - Math.max(x.a, from)), 0)
/** Gộp đoạn cách nhau < 15 phút thành một "chuỗi lái liên tục". */
export function chains(sg: { a: number; b: number }[]) {
  const out: { a: number; b: number; drive: number }[] = []
  for (const x of sg) { const last = out[out.length - 1]; if (last && x.a - last.b < LIMIT.breakReset) { last.drive += x.b - Math.max(x.a, last.b); last.b = Math.max(last.b, x.b) } else out.push({ a: x.a, b: x.b, drive: x.b - x.a }) }
  return out
}
export function driveStats(logs: DriveLog[], driverId: ID, now = Date.now()) {
  const sg = segments(logs, driverId, now), ch = chains(sg), last = ch[ch.length - 1]
  const driving = sg.some((x) => x.open && x.b >= now - MIN)
  const cont = last && now - last.b < LIMIT.breakReset ? last.drive : 0
  const today = clip(sg, dayStart(now), now + 1), week = clip(sg, weekStart(now), now + 1)
  const restSince = !driving && last ? now - last.b : 0
  return { driving, cont, today, week, restSince, open: logs.find((l) => l.driverId === driverId && l.end == null) }
}
export type Violation = { kind: 'cont' | 'day' | 'week'; at: number; over: number; label: string }
/** Vi phạm trong khoảng [from, to): chuỗi liên tục > 4h, ngày > 10h, tuần > 48h. */
export function violations(logs: DriveLog[], driverId: ID, from: number, to: number, now = Date.now()): Violation[] {
  const sg = segments(logs, driverId, now), out: Violation[] = []
  for (const c of chains(sg)) if (c.a >= from && c.a < to && c.drive > LIMIT.cont) out.push({ kind: 'cont', at: c.a, over: c.drive - LIMIT.cont, label: `Lái liên tục ${fmtH(c.drive)} (quá 4 giờ)` })
  for (let d = dayStart(from); d < to; d += 24 * H) { const v = clip(sg, d, d + 24 * H); if (v > LIMIT.day) out.push({ kind: 'day', at: d, over: v - LIMIT.day, label: `Ngày ${isoDay(d).slice(8)}/${isoDay(d).slice(5, 7)}: ${fmtH(v)} (quá 10 giờ)` }) }
  for (let w = weekStart(from); w < to; w += 7 * 24 * H) { const v = clip(sg, w, w + 7 * 24 * H); if (v > LIMIT.week && w + 7 * 24 * H > from) out.push({ kind: 'week', at: w, over: v - LIMIT.week, label: `Tuần từ ${isoDay(w).slice(8)}/${isoDay(w).slice(5, 7)}: ${fmtH(v)} (quá 48 giờ)` }) }
  return out
}
/** Tổng giờ lái theo ngày trong khoảng (để vẽ biểu đồ / xuất Excel). */
export function perDay(logs: DriveLog[], driverId: ID, from: number, days: number, now = Date.now()) {
  const sg = segments(logs, driverId, now), ch = chains(sg)
  return Array.from({ length: days }, (_, i) => { const d = dayStart(from) + i * 24 * H; return { day: isoDay(d), total: clip(sg, d, d + 24 * H), maxCont: Math.max(0, ...ch.filter((c) => c.a >= d && c.a < d + 24 * H).map((c) => c.drive)) } })
}
export const fmtH = (ms: number) => { const m = Math.round(ms / MIN); return `${Math.floor(m / 60)}g${String(m % 60).padStart(2, '0')}` }

/** Bắt đầu đoạn lái (nếu chưa có đoạn đang mở). */
export function startDrive(p: { tenantId: ID; driverId: ID; vehicleId?: ID; tripId?: ID; source: DriveLog['source'] }) {
  update((d) => {
    if (d.driveLogs.some((l) => l.driverId === p.driverId && l.end == null)) return
    d.driveLogs.push({ id: uid('dl'), tenantId: p.tenantId, driverId: p.driverId, vehicleId: p.vehicleId, tripId: p.tripId, start: Date.now(), source: p.source, updatedAt: Date.now(), synced: false })
    workDay(d, p.tenantId, p.driverId, 'in')
  })
}
/** Kết thúc đoạn lái đang mở. */
export function stopDrive(driverId: ID) {
  update((d) => { for (const l of d.driveLogs) if (l.driverId === driverId && l.end == null) { l.end = Math.min(Date.now(), l.start + LIMIT.maxOpen); l.updatedAt = Date.now(); l.synced = false; workDay(d, l.tenantId, driverId, 'out') } })
}
export const openLog = (driverId: ID) => getDB().driveLogs.find((l) => l.driverId === driverId && l.end == null)
export const logsOf = (s: Scoped) => s.driveLogs

/** Ngày công tự ghi theo chạy xe (thay nút chấm công): bắt đầu lái / nhận chuyến → giờ vào; dừng lái / giao xong → giờ ra (cập nhật lần cuối trong ngày). */
function workDay(d: DB, tenantId: ID, driverId: ID, kind: 'in' | 'out') {
  const now = new Date(), date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`, hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  let a = d.attendance.find((x) => x.tenantId === tenantId && x.driverId === driverId && x.date === date)
  if (!a) { a = { id: uid('at'), tenantId, driverId, date, inFlags: [], outFlags: [], updatedAt: Date.now(), synced: false }; d.attendance.push(a) }
  if (!a.checkIn) a.checkIn = hm
  if (kind === 'out') a.checkOut = hm
  a.updatedAt = Date.now(); a.synced = false
}
/** Ngày làm việc của lái xe trong tháng = ngày có chạy xe (đoạn lái, chuyến đã chạy/giao) hoặc ngày công đã ghi. */
export function workDays(s: Pick<DB, 'attendance' | 'driveLogs' | 'trips'>, driverId: ID, month: string) {
  const day = (ms: number) => { const x = new Date(ms); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
  const set = new Set<string>()
  for (const a of s.attendance) if (a.driverId === driverId && a.checkIn && a.date.startsWith(month)) set.add(a.date)
  for (const l of s.driveLogs) if (l.driverId === driverId) { const k = day(l.start); if (k.startsWith(month)) set.add(k) }
  for (const t of s.trips) if (t.driverId === driverId && (t.status === 'running' || t.status === 'delivered') && t.date.startsWith(month)) set.add(t.date)
  return [...set].sort()
}
