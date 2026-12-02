import { driveStats, fmtH, LIMIT } from '../drive/hours'
import { DOC_KIND } from '../fleet/docs'
// Cảnh báo & nhắc việc tự động: nợ quá hạn, vượt định mức dầu, quỹ cạn, hạn đăng kiểm/bảo hiểm, lốp, tạm ứng, thiếu dữ liệu…
// Kết quả gộp với việc nhập tay (tasks). Việc tự động khi bấm "Đã xong / Hoãn" được lưu theo autoKey.
import type { Scoped } from '../../core/store'
import { getRev, update } from '../../core/store'
import type { Task } from '../../core/types'
import { addDays, daysBetween, num, todayISO, tr, uid, viDate } from '../../core/format'
import { checkFuel, FLAG_LABEL } from '../fleet/fuelcheck'
import { checkDef, openWOs } from '../inspect/service'
import { estOdo, gpsKmVer, planOf } from '../gps/odo'
import { advanceOverdue, debts, fundBalance, params, tyreDepr } from '../finance/calc'

export type Level = Task['level']
export const LEVELS: Record<Level, { label: string; cls: string; pill: string }> = {
  urgent: { label: 'Quá hạn – khẩn', cls: 'lv-khan', pill: 'pill-bad' },
  high: { label: 'Mức cao', cls: 'lv-cao', pill: 'pill-warn' },
  todo: { label: 'Cần làm', cls: 'lv-thuong', pill: 'pill-info' },
  data: { label: 'Thiếu dữ liệu', cls: 'lv-data', pill: 'pill-mute' },
}
export interface Alert { key: string; rule: string; level: Level; title: string; detail: string; to: string; due?: string; task?: Task; manual?: boolean }
export const RULES: { k: string; label: string; desc: string }[] = [
  { k: 'debt', label: 'Công nợ quá hạn', desc: 'Quá hạn thanh toán → nhắc; quá số ngày chặn (mặc định 60) → khẩn, không cho chạy tiếp' },
  { k: 'fuel', label: 'Dầu vượt định mức', desc: 'Lít/100km 30 ngày gần nhất vượt định mức quá ngưỡng cho phép' },
  { k: 'fuel-fraud', label: 'Nghi gian lận dầu', desc: 'Nơi đổ cách vị trí xe theo GPS quá 2 km; số lít vượt dung tích bình; L/100km lần đổ bất thường' },
  { k: 'repair', label: 'Kiểm tra xe & lệnh sửa chữa', desc: 'Xe không đạt kiểm tra trước chuyến; lệnh sửa chữa khẩn chưa xong' },
  { k: 'fund', label: 'Quỹ tiền mặt cạn', desc: 'Tồn quỹ tiền mặt dưới 5 triệu hoặc âm' },
  { k: 'doc', label: 'Đăng kiểm, bảo hiểm, giấy tờ ngân hàng', desc: 'Đầu kéo, sơ mi rơ moóc, bằng lái, bản sao đăng ký có xác nhận ngân hàng' },
  { k: 'service', label: 'Bảo dưỡng theo km & lốp', desc: 'Sắp đến mốc bảo dưỡng; lốp chạy trên 90% định mức km' },
  { k: 'advance', label: 'Tạm ứng & duyệt', desc: 'Tạm ứng quá hạn quyết toán, ứng lương / nghỉ phép / tạm ứng chờ duyệt' },
  { k: 'asset', label: 'Tài sản giao lái xe', desc: 'Biên bản chưa được lái xe xác nhận; tài sản thiếu/hỏng/mất chưa xử lý' },
  { k: 'data', label: 'Thiếu dữ liệu', desc: 'Chưa phân bổ khấu hao tháng, chuyến thiếu cân/đơn giá, lái xe thiếu tài khoản, giá dầu chưa cập nhật' },
]
let memo: { k: string; v: Alert[] } | null = null
export function autoAlerts(s: Scoped): Alert[] {
  const key = `${getRev()}|${s.tenant.id}|${gpsKmVer()}`; if (memo?.k === key) return memo.v
  const t = todayISO(), P = params(s), out: Alert[] = []
  const push = (a: Omit<Alert, 'key'> & { id: string }) => out.push({ ...a, key: `${a.rule}:${a.id}` })
  // Công nợ
  for (const d of debts(s, t.slice(0, 8) + '01', t)) {
    if (d.level === 'block') push({ id: d.c.id, rule: 'debt', level: 'urgent', title: `${d.c.name} nợ quá hạn ${d.maxOverdueDays} ngày`, detail: `Còn phải thu ${tr(d.closing)}, quá hạn ${tr(d.overdue)}. Không cho chạy tiếp khi chưa thu.`, to: '/owner/khach-hang/cong-no' })
    else if (d.level === 'remind') push({ id: d.c.id, rule: 'debt', level: 'high', title: `Nhắc ${d.c.name} thanh toán`, detail: `Quá hạn ${tr(d.overdue)} (lâu nhất ${d.maxOverdueDays} ngày). Gửi biên bản đối chiếu.`, to: '/owner/khach-hang/cong-no' })
  }
  // Dầu vượt định mức 30 ngày
  const from = addDays(t, -30)
  for (const v of s.vehicles) {
    const trips = s.trips.filter((x) => x.vehicleId === v.id && x.status === 'delivered' && x.date >= from && x.date <= t), ids = new Set(trips.map((x) => x.id))
    const km = trips.reduce((a, x) => a + x.distanceKm, 0), l = s.costs.filter((c) => c.type === 'fuel' && c.tripId && ids.has(c.tripId)).reduce((a, c) => a + (c.liters ?? 0), 0)
    if (km < 800 || !l) continue
    const rate = (l / km) * 100, over = rate / v.fuelNormL100 - 1
    if (over > P.fuelTolerancePct / 100) push({ id: v.id, rule: 'fuel', level: over > 0.15 ? 'urgent' : 'high', title: `Xe ${v.plate} vượt định mức dầu ${num(over * 100)}%`, detail: `${num(rate, 1)} L/100km trong 30 ngày (định mức ${num(v.fuelNormL100, 1)}). Vượt ≈ ${num(l - (km * v.fuelNormL100) / 100)} lít. Kiểm tra kim phun, rò rỉ, hoá đơn đổ dầu.`, to: '/owner/xe/nhien-lieu' })
  }
  // Gian lận dầu từng lần đổ (30 ngày)
  for (const c of s.costs.filter((c) => c.type === 'fuel' && c.date >= from && c.date <= t)) {
    const r = checkFuel(s, c); if (!r.flags.length) continue
    const v = s.vehicles.find((x) => x.id === c.vehicleId), dr = s.drivers.find((x) => x.id === c.driverId)
    push({ id: c.id, rule: 'fuel-fraud', level: r.flags.some((f) => f.level === 'urgent') ? 'urgent' : 'high', due: c.date, title: `Nghi gian lận dầu: xe ${v?.plate ?? ''} – ${r.flags.map((f) => FLAG_LABEL[f.kind]).join(', ')}`, detail: `${viDate(c.date)}${c.time ? ` ${c.time}` : ''} · ${dr?.name ?? ''} · ${num(c.liters ?? 0)} lít. ${r.flags.map((f) => f.text).join('; ')}. Đối chiếu hoá đơn, camera cây xăng, lộ trình GPS.`, to: `/owner/xe?tab=dau&kt=1` })
  }
  // Kiểm tra trước chuyến & lệnh sửa chữa
  for (const w of openWOs(s)) { const v = s.vehicles.find((x) => x.id === w.vehicleId); if (w.priority !== 'thuong' || daysBetween(w.date, t) >= 2) push({ id: w.id, rule: 'repair', level: w.priority === 'khan' ? 'urgent' : 'high', due: w.date, title: `Lệnh sửa chữa ${w.code} – xe ${v?.plate ?? ''} chưa xong`, detail: `${w.title}. ${w.priority === 'khan' ? 'Hạng mục an toàn: không cho xe chạy khi chưa sửa.' : 'Sắp xếp gara, cập nhật phụ tùng & tiền công.'}`, to: '/owner/dieu-khien/kiem-tra' }) }
  for (const i of s.inspections.filter((i) => i.date === t && !i.passed)) { const pend = i.items.filter((x) => !x.ok && !x.woId); if (pend.length) push({ id: i.id, rule: 'repair', level: pend.some((x) => checkDef(x.key)?.critical) ? 'urgent' : 'high', title: `Xe ${s.vehicles.find((v) => v.id === i.vehicleId)?.plate} không đạt kiểm tra, chưa lập lệnh sửa`, detail: pend.map((x) => checkDef(x.key)?.short).join(' · '), to: '/owner/dieu-khien/kiem-tra' }) }
  // Quỹ
  for (const f of s.funds.filter((f) => f.kind === 'cash' && (f.openingBalance > 0 || s.vouchers.some((v) => v.fundId === f.id)))) { const b = fundBalance(s, f.id); if (b < 5e6) push({ id: f.id, rule: 'fund', level: b < 0 ? 'urgent' : 'high', title: `${f.name} ${b < 0 ? 'âm quỹ' : 'sắp cạn'}`, detail: `Tồn quỹ ${tr(b)}. Lập phiếu rút tiền / chuyển quỹ trước khi chi tạm ứng.`, to: '/owner/bao-cao/so-quy' }) }
  // Giờ lái (theo dữ liệu đã đồng bộ từ máy lái xe)
  const nowMs = Date.now()
  for (const dr of s.drivers) {
    const st = driveStats(s.driveLogs, dr.id, nowMs)
    if (st.cont >= LIMIT.cont) push({ id: dr.id, rule: 'drive-cont', level: 'urgent', title: `${dr.name} lái liên tục ${fmtH(st.cont)}`, detail: 'Quá 4 giờ liên tục. Gọi lái xe dừng nghỉ ít nhất 15 phút.', to: '/owner/lai-xe/gio-lai' })
    if (st.today >= LIMIT.day) push({ id: dr.id, rule: 'drive-day', level: 'urgent', title: `${dr.name} đã lái ${fmtH(st.today)} hôm nay`, detail: 'Quá 10 giờ/ngày. Đổi lái hoặc dừng chuyến.', to: '/owner/lai-xe/gio-lai' })
    else if (st.week >= LIMIT.week) push({ id: dr.id, rule: 'drive-week', level: 'high', title: `${dr.name} đã lái ${fmtH(st.week)} tuần này`, detail: 'Quá 48 giờ/tuần. Không giao thêm chuyến trong tuần.', to: '/owner/lai-xe/gio-lai' })
  }
  // Giấy tờ
  const lv = (n: number): Level | null => (n < 0 || n <= 7 ? 'urgent' : n <= 15 ? 'high' : n <= 30 ? 'todo' : null)
  const doc = (id: string, what: string, due: string | undefined, to = '/owner/xe/giay-to?tab=dang-kiem') => { if (!due) return; const n = daysBetween(t, due), l = lv(n); if (l) push({ id, rule: 'doc', level: l, due, title: `${what} ${n < 0 ? `đã quá hạn ${-n} ngày` : n === 0 ? 'hết hạn hôm nay' : `còn ${n} ngày`}`, detail: '', to }) }
  for (const v of s.vehicles) { doc(`reg-${v.id}`, `Đăng kiểm đầu kéo ${v.plate}`, v.registrationDue); doc(`ins-${v.id}`, `Bảo hiểm đầu kéo ${v.plate}`, v.insuranceDue); if (v.bankDoc) doc(`bank-${v.id}`, `Bản sao đăng ký (NH ${v.bankDoc.bank}) xe ${v.plate}`, v.bankDoc.expires, '/owner/xe/giay-to?tab=giay-to-nh') }
  for (const r of s.trailers) { doc(`treg-${r.id}`, `Đăng kiểm rơ moóc ${r.plate}`, r.registrationDue); doc(`tins-${r.id}`, `Bảo hiểm rơ moóc ${r.plate}`, r.insuranceDue) }
  for (const x of s.vehicleDocs) if (x.kind !== 'dang-kiem' && x.kind !== 'bao-hiem') doc(`vd-${x.id}`, `${DOC_KIND[x.kind]} xe ${s.vehicles.find((v) => v.id === x.vehicleId)?.plate ?? ''}`, x.expires)
  for (const d of s.drivers) doc(`lic-${d.id}`, `Bằng lái ${d.name}`, d.licenseDue, '/owner/lai-xe/danh-sach')
  // Bảo dưỡng & lốp
  for (const v of s.vehicles) { const odo = estOdo(v); for (const it of planOf(v)) { const km = Math.round(it.dueKm - odo); if (km <= 1000) push({ id: `${v.id}-${it.id}`, rule: 'service', level: km <= 0 ? 'urgent' : km <= 500 ? 'high' : 'todo', title: `Xe ${v.plate} ${km <= 0 ? 'quá' : 'sắp đến'} mốc: ${it.label}`, detail: `${km <= 0 ? 'Quá' : 'Còn'} ${num(Math.abs(km))} km (mốc ${num(it.dueKm)} km, odo ~${num(odo)} km)`, to: '/owner/xe/theo-km' }) } }
  for (const ty of s.tyres.filter((x) => x.status === 'mounted')) { const d = tyreDepr(s, ty); if (d.pct >= 0.9) { const o = s.vehicles.find((v) => v.id === ty.ownerId)?.plate ?? s.trailers.find((r) => r.id === ty.ownerId)?.plate ?? ''; push({ id: ty.id, rule: 'service', level: d.pct >= 1 ? 'high' : 'todo', title: `Lốp ${ty.serial} (${o} · ${ty.position}) đã chạy ${num(d.pct * 100)}% định mức`, detail: `${num(d.kmRun)}/${num(ty.normKm)} km. Lên kế hoạch thay/đảo lốp.`, to: '/owner/xe/sua-chua?tab=lop' }) } }
  // Tạm ứng & duyệt
  for (const a of advanceOverdue(s)) { const d = s.drivers.find((x) => x.id === a.driverId); push({ id: a.id, rule: 'advance', level: 'high', title: `${d?.name ?? ''} quá hạn quyết toán tạm ứng ${a.code}`, detail: `${tr(a.amount)} — hạn ${viDate(a.settleDue!)}. Yêu cầu nộp hoá đơn, quyết toán.`, to: '/owner/dieu-khien/duyet' }) }
  const waitAdv = s.advances.filter((a) => a.status === 'cho'); if (waitAdv.length) push({ id: 'cho', rule: 'advance', level: 'todo', title: `${waitAdv.length} đề nghị tạm ứng / ứng lương chờ duyệt`, detail: waitAdv.slice(0, 3).map((a) => `${s.drivers.find((d) => d.id === a.driverId)?.name}: ${tr(a.amount)}`).join(' · '), to: '/owner/dieu-khien/duyet' })
  const waitQt = s.advances.filter((a) => a.status === 'cho_qt'); if (waitQt.length) push({ id: 'qt', rule: 'advance', level: 'todo', title: `${waitQt.length} tạm ứng lái xe đã nộp hoá đơn, chờ quyết toán`, detail: waitQt.map((a) => a.code).join(', '), to: '/owner/dieu-khien/duyet' })
  const waitLv = s.leaves.filter((l) => l.status === 'cho'); if (waitLv.length) push({ id: 'leave', rule: 'advance', level: 'todo', title: `${waitLv.length} đơn nghỉ phép chờ duyệt`, detail: waitLv.map((l) => `${s.drivers.find((d) => d.id === l.driverId)?.name} ${viDate(l.from)}`).join(' · '), to: '/owner/lai-xe/nghi-phep' })
  // Tài sản
  for (const h of s.handovers.filter((h) => !h.confirmedAt && h.date < t)) push({ id: h.id, rule: 'asset', level: 'todo', title: `Biên bản ${h.code} chưa được lái xe xác nhận`, detail: `${s.vehicles.find((v) => v.id === h.vehicleId)?.plate} · ${s.drivers.find((d) => d.id === h.driverId)?.name} · ${viDate(h.date)}`, to: '/owner/lai-xe/tai-san' })
  const lossH = s.handovers.filter((h) => h.lines.some((l) => (l.condition === 'mat' || l.condition === 'thieu' || l.condition === 'hong') && l.lossValue) && h.date >= addDays(t, -30))
  for (const h of lossH) { const v = h.lines.reduce((a, l) => a + (l.lossValue ?? 0), 0); push({ id: `loss-${h.id}`, rule: 'asset', level: 'high', title: `Tài sản thiếu/hỏng/mất ${tr(v)} – xe ${s.vehicles.find((x) => x.id === h.vehicleId)?.plate}`, detail: `${h.code}: xử lý bồi thường / bổ sung trước chuyến tiếp theo.`, to: '/owner/lai-xe/tai-san?tab=mat-hong' }) }
  // Thiếu dữ liệu
  const m = t.slice(0, 7), noAlloc = s.vehicles.filter((v) => (v.purchasePrice ?? 0) > 0 && !s.allocations.some((a) => a.vehicleId === v.id && a.month === m))
  if (noAlloc.length) push({ id: `alloc-${m}`, rule: 'data', level: 'data', title: `${noAlloc.length} xe chưa phân bổ khấu hao/lãi vay tháng ${m.slice(5)}`, detail: noAlloc.map((v) => v.plate).join(', '), to: '/owner/bao-cao/xe?tab=phan-bo' })
  const noW = s.trips.filter((x) => x.status === 'delivered' && x.date >= addDays(t, -7) && (!x.weighKg || !x.unitPrice)); if (noW.length) push({ id: 'trip-w', rule: 'data', level: 'data', title: `${noW.length} chuyến 7 ngày qua thiếu trọng lượng cân / đơn giá`, detail: noW.slice(0, 4).map((x) => x.orderNo ?? x.code).join(', '), to: '/owner/dieu-khien/chuyen?tab=nhat-ky' })
  const noBank = s.drivers.filter((d) => !d.bankAccount); if (noBank.length) push({ id: 'drv-bank', rule: 'data', level: 'data', title: `${noBank.length} lái xe chưa có số tài khoản nhận lương`, detail: noBank.map((d) => d.name).join(', '), to: '/owner/lai-xe/danh-sach' })
  const lastFp = [...s.fuelPrices].sort((a, b) => b.date.localeCompare(a.date))[0]; if (s.fuelPrices.length && lastFp && daysBetween(lastFp.date, t) > 15) push({ id: 'fuelprice', rule: 'data', level: 'data', title: 'Giá dầu chưa cập nhật hơn 15 ngày', detail: `Giá gần nhất ${num(lastFp.price)}đ/lít ngày ${viDate(lastFp.date)}`, to: '/owner/xe/nhien-lieu' })
  memo = { k: key, v: out }; return out
}
/** Gộp việc tự động + việc nhập tay, áp trạng thái Đã xong / Hoãn. */
export function allAlerts(s: Scoped) {
  const t = todayISO(), st = new Map(s.tasks.filter((x) => x.autoKey).map((x) => [x.autoKey!, x]))
  const auto = autoAlerts(s).map((a) => ({ ...a, task: st.get(a.key) }))
  const manual: Alert[] = s.tasks.filter((x) => x.source === 'manual').map((x) => ({ key: x.id, rule: 'manual', level: x.due && x.due < t && x.level !== 'urgent' ? 'urgent' : x.level, title: x.title, detail: x.detail, to: x.to ?? '/owner/dieu-khien/canh-bao', due: x.due, task: x, manual: true }))
  const all = [...auto, ...manual]
  const isOpen = (a: Alert) => !a.task || a.task.status === 'open' || (a.task.status === 'snoozed' && (a.task.snoozeTo ?? '') <= t)
  return { open: all.filter(isOpen), closed: all.filter((a) => !isOpen(a)) }
}
export const RANK: Record<Level, number> = { urgent: 0, high: 1, todo: 2, data: 3 }
export function setAlertStatus(s: Scoped, a: Alert, status: Task['status'], snoozeDays = 3) {
  update((d) => {
    let x = a.task ? d.tasks.find((k) => k.id === a.task!.id) : undefined
    if (!x) { x = { id: uid('task'), tenantId: s.tenant.id, updatedAt: Date.now(), title: a.title, detail: a.detail, level: a.level, status: 'open', source: 'auto', autoKey: a.key, to: a.to }; d.tasks.push(x) }
    x.status = status; x.snoozeTo = status === 'snoozed' ? addDays(todayISO(), snoozeDays) : undefined; x.updatedAt = Date.now(); x.synced = false
  })
}
export function addTask(s: Scoped, p: Pick<Task, 'title' | 'detail' | 'level' | 'due'>) {
  update((d) => { d.tasks.push({ id: uid('task'), tenantId: s.tenant.id, updatedAt: Date.now(), ...p, status: 'open', source: 'manual', to: '/owner/dieu-khien/canh-bao' }) })
}
export const alertCounts = (s: Scoped) => { const o = allAlerts(s).open; return { urgent: o.filter((a) => a.level === 'urgent').length, high: o.filter((a) => a.level === 'high').length, todo: o.filter((a) => a.level === 'todo').length, data: o.filter((a) => a.level === 'data').length, total: o.length } }
