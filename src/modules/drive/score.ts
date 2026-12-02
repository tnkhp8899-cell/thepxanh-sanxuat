// Điểm lái an toàn hằng tháng (0–100) → bậc thưởng → khoản "Thưởng" trong phiếu lương.
// Tiêu chí không có dữ liệu trong tháng thì bỏ ra và chia lại trọng số cho các tiêu chí còn lại.
import type { DriverScore, ScoreCfg, ScoreKey } from '../../core/types'
import type { Scoped } from '../../core/store'
import { update } from '../../core/store'
import { notify } from '../../core/notify'
import { todayISO, vnd } from '../../core/format'
import { violations } from './hours'

export const SCORE_LABEL: Record<ScoreKey, { label: string; hint: string }> = {
  fuel: { label: 'Dầu so với định mức', hint: 'L/100km thực tế so với định mức xe: đạt định mức = 100; vượt mỗi 1% trừ 5 điểm' },
  hours: { label: 'Giờ lái đúng luật', hint: 'Mỗi lần lái liên tục > 4 giờ, > 10 giờ/ngày hoặc > 48 giờ/tuần trừ 20 điểm' },
  inspect: { label: 'Kiểm tra xe trước chuyến', hint: '% ngày chạy có làm phiếu kiểm tra xe trước chuyến' },
  ontime: { label: 'Giao hàng đúng giờ', hint: '% chuyến giao xong không trễ quá 30 phút so với giờ dự kiến' },
  incident: { label: 'Sự cố & vi phạm', hint: 'Va chạm −25; hàng hư hỏng, bị CSGT dừng −15; mỗi khoản phạt −10' },
  fuelfill: { label: 'Đổ dầu minh bạch', hint: 'Mỗi lần đổ dầu lệch vị trí xe (nghi gian lận) trừ 50 điểm' },
  speed: { label: 'Tốc độ & phanh gấp', hint: 'Cần dữ liệu hộp đen/GPS (chưa kết nối) – tạm không tính' },
}
export const DEFAULT_SCORE: ScoreCfg = {
  weights: { fuel: 25, hours: 20, inspect: 15, ontime: 15, incident: 15, fuelfill: 10, speed: 0 },
  tiers: [{ min: 90, amount: 1_500_000 }, { min: 80, amount: 1_000_000 }, { min: 70, amount: 500_000 }],
  minTrips: 4,
}
export const scoreCfg = (s: Scoped): ScoreCfg => { const c = s.tenant.params?.score; return { weights: { ...DEFAULT_SCORE.weights, ...c?.weights }, tiers: c?.tiers?.length ? c.tiers : DEFAULT_SCORE.tiers, minTrips: c?.minTrips ?? DEFAULT_SCORE.minTrips } }
const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)))
const monthRange = (m: string) => { const a = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).getTime(), b = new Date(+m.slice(0, 4), +m.slice(5, 7), 1).getTime(); return [a, b] as const }

export function scoreDriver(s: Scoped, driverId: string, month: string, cfg = scoreCfg(s)) {
  const trips = s.trips.filter((t) => t.driverId === driverId && t.date.startsWith(month) && t.status === 'delivered')
  const parts: DriverScore['parts'] = []
  const put = (k: ScoreKey, v: number | null, note: string) => parts.push({ k, w: cfg.weights[k] ?? 0, v: v == null ? null : clamp(v), note })
  // 1. Dầu
  const tv = new Set(trips.map((t) => t.vehicleId)), fuel = s.costs.filter((c) => c.type === 'fuel' && c.date.startsWith(month) && (c.driverId === driverId || (!c.driverId && tv.has(c.vehicleId))))
  const km = trips.reduce((a, t) => a + (t.distanceKm || 0), 0), lit = fuel.reduce((a, c) => a + (c.liters ?? 0), 0)
  const veh = s.vehicles.find((v) => v.id === (s.drivers.find((d) => d.id === driverId)?.vehicleId ?? trips[0]?.vehicleId))
  if (km > 0 && lit > 0 && veh?.fuelNormL100) { const l100 = (lit / km) * 100, over = (l100 / veh.fuelNormL100 - 1) * 100; put('fuel', over <= 0 ? 100 : 100 - over * 5, `${l100.toFixed(1)} L/100km (định mức ${veh.fuelNormL100})`) }
  else put('fuel', null, km ? 'Chưa có phiếu đổ dầu' : 'Chưa có km')
  // 2. Giờ lái
  const [a, b] = monthRange(month), logs = s.driveLogs.filter((l) => l.driverId === driverId)
  if (logs.some((l) => l.start < b && (l.end ?? Date.now()) > a)) { const v = violations(s.driveLogs, driverId, a, b); put('hours', 100 - v.length * 20, v.length ? `${v.length} lần vượt giờ` : 'Không vi phạm') }
  else put('hours', null, 'Chưa có dữ liệu giờ lái')
  // 3. Kiểm tra xe trước chuyến
  const days = [...new Set(s.trips.filter((t) => t.driverId === driverId && t.date.startsWith(month) && t.status !== 'cancelled' && t.status !== 'pending').map((t) => t.date))]
  if (days.length) { const ok = days.filter((d) => s.inspections.some((i) => i.driverId === driverId && i.date === d)).length; put('inspect', (ok / days.length) * 100, `${ok}/${days.length} ngày chạy`) }
  else put('inspect', null, 'Không có ngày chạy')
  // 4. Đúng giờ
  const timed = trips.filter((t) => t.completedAt && t.etaAt)
  if (timed.length) { const ok = timed.filter((t) => t.completedAt! <= new Date(`${t.date}T${t.etaAt.length === 5 ? t.etaAt : '23:59'}:00`).getTime() + 30 * 60_000).length; put('ontime', (ok / timed.length) * 100, `${ok}/${timed.length} chuyến đúng giờ`) }
  else put('ontime', null, 'Chưa có chuyến giao xong')
  // 5. Sự cố & phạt
  const inc = s.incidents.filter((i) => i.driverId === driverId && i.date.startsWith(month)), fines = s.payItems.filter((p) => p.driverId === driverId && p.month === month && p.type === 'phat')
  const pen = inc.reduce((x, i) => x + (/va chạm|tai nạn/i.test(i.kind) ? 25 : /hư hỏng|csgt/i.test(i.kind) ? 15 : 0), 0) + fines.length * 10
  if (trips.length || inc.length || fines.length) put('incident', 100 - pen, `${inc.length} sự cố · ${fines.length} khoản phạt`)
  else put('incident', null, 'Không có dữ liệu')
  // 6. Đổ dầu minh bạch
  const chk = fuel.filter((c) => c.fuelCheckOk != null), bad = chk.filter((c) => c.fuelCheckOk === false).length
  if (chk.length) put('fuelfill', 100 - bad * 50, bad ? `${bad} lần lệch vị trí` : `${chk.length} lần khớp vị trí xe`)
  else put('fuelfill', null, 'Chưa có đối chiếu vị trí')
  // 7. Tốc độ – cần hộp đen
  put('speed', null, 'Cần dữ liệu hộp đen')
  const used = parts.filter((p) => p.v != null && p.w > 0), W = used.reduce((x, p) => x + p.w, 0)
  const score = W ? clamp(used.reduce((x, p) => x + p.w * (p.v as number), 0) / W) : null
  const enough = trips.length >= (cfg.minTrips ?? 0)
  const tier = score != null && enough ? [...cfg.tiers].sort((x, y) => y.min - x.min).find((t) => score >= t.min) : undefined
  return { driverId, month, trips: trips.length, parts, score, enough, bonus: tier?.amount ?? 0 }
}
export const grade = (v: number | null) => v == null ? { label: '—', cls: 'pill-mute' } : v >= 90 ? { label: 'Xuất sắc', cls: 'pill-ok' } : v >= 80 ? { label: 'Tốt', cls: 'pill-ok' } : v >= 70 ? { label: 'Khá', cls: 'pill-warn' } : { label: 'Cần cải thiện', cls: 'pill-bad' }

/** Chốt điểm tháng: lưu ảnh chụp điểm + ghi khoản thưởng vào lương (làm lại nhiều lần vẫn chỉ 1 khoản). */
export function lockScores(s: Scoped, month: string, by: string) {
  const cfg = scoreCfg(s), out: { name: string; score: number | null; bonus: number }[] = []
  const rows = s.drivers.map((d) => ({ d, r: scoreDriver(s, d.id, month, cfg) }))
  update((db) => {
    for (const { d, r } of rows) {
      const sid = `sc-${d.id}-${month}`, pid = `pi-score-${d.id}-${month}`
      const snap: DriverScore = { id: sid, tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, driverId: d.id, month, score: r.score ?? 0, parts: r.parts, bonus: r.bonus, lockedBy: by, lockedAt: Date.now() }
      const i = db.driverScores.findIndex((x) => x.id === sid); if (i >= 0) db.driverScores[i] = snap; else db.driverScores.push(snap)
      const j = db.payItems.findIndex((x) => x.id === pid)
      if (r.bonus > 0) { const pi = { id: pid, tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, driverId: d.id, month, date: todayISO(), type: 'thuong' as const, amount: r.bonus, note: `Thưởng lái an toàn T${+month.slice(5)} (${r.score} điểm)`, ref: `score:${month}`, createdBy: by }; if (j >= 0) db.payItems[j] = pi; else db.payItems.push(pi) }
      else if (j >= 0) db.payItems.splice(j, 1)
      out.push({ name: d.name, score: r.score, bonus: r.bonus })
    }
  })
  for (const { d, r } of rows) if (r.score != null) notify({ tenantId: s.tenant.id, driverId: d.id, level: 'thuong', title: `Điểm lái an toàn T${+month.slice(5)}: ${r.score}/100`, body: r.bonus ? `Thưởng ${vnd(r.bonus)} đã vào phiếu lương.` : r.enough ? 'Chưa đạt bậc thưởng tháng này.' : 'Chưa đủ số chuyến để xét thưởng.', to: '/driver/diem' }, { local: false })
  return out
}
export function saveScoreCfg(s: Scoped, cfg: ScoreCfg) {
  update((d) => { const t = d.tenants.find((x) => x.id === s.tenant.id); if (t) t.params = { ...(t.params ?? ({} as NonNullable<typeof t.params>)), score: cfg } })
}
