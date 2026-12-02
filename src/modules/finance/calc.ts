// Bộ tính toán nghiệp vụ: giá vốn chuyến, KQKD, công nợ & tuổi nợ, sổ quỹ, tạm ứng, lốp, giá tối thiểu tuyến.
import { estOdo } from '../gps/odo'
import { workDays } from '../drive/hours'
import type { Scoped } from '../../core/store'
import { getRev } from '../../core/store'
import type { Trip, Tyre, Customer, Params } from '../../core/types'
import { addDays, daysBetween, todayISO } from '../../core/format'

export type Mode = 'norm' | 'actual'
export const DEFAULT_PARAMS: Params = { fuelPrice: 19850, minMarginPct: 8, repairPerKm: 950, mgmtMonthly: 0, blockOverdueDays: 60, fuelTolerancePct: 8, notifyEmail: '', zaloOA: '', notifyInApp: true, notifyEmailOn: false, notifyZaloOn: false }
export const params = (s: Scoped): Params => ({ ...DEFAULT_PARAMS, ...s.tenant.params })
const daysInMonth = (m: string) => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate()

// ---------- chỉ mục, tính lại khi dữ liệu đổi ----------
interface Idx {
  fuel: Map<string, { amount: number; liters: number }>; etc: Map<string, number>; toll: Map<string, number>
  tyreRate: Map<string, number>; alloc: Map<string, { depreciation: number; interest: number; regIns: number; other: number }>
  fuelVM: Map<string, { amount: number; liters: number }>; etcVM: Map<string, number>; kmNoFuelVM: Map<string, number>; kmNoEtcVM: Map<string, number>
  kmVM: Map<string, number>; repairVM: Map<string, number>; feeVM: Map<string, number>; route: Map<string, Scoped['routes'][number]>; veh: Map<string, Scoped['vehicles'][number]>
  fuelPrice: (date: string) => number
}
let cache: { key: string; idx: Idx } | null = null
export function idx(s: Scoped): Idx {
  const key = `${getRev()}|${s.tenant.id}`
  if (cache?.key === key) return cache.idx
  const fuel = new Map<string, { amount: number; liters: number }>(), toll = new Map<string, number>(), etc = new Map<string, number>(), repairVM = new Map<string, number>(), feeVM = new Map<string, number>(), kmVM = new Map<string, number>()
  for (const c of s.costs) {
    if (c.tripId && c.type === 'fuel') { const f = fuel.get(c.tripId) ?? { amount: 0, liters: 0 }; f.amount += c.amount; f.liters += c.liters ?? 0; fuel.set(c.tripId, f) }
    else if (c.tripId && c.type === 'toll') toll.set(c.tripId, (toll.get(c.tripId) ?? 0) + c.amount)
    // Sửa chữa & phụ tùng → chi phí sửa chữa theo xe/tháng; phí bảo trì đường bộ → phí định kỳ theo xe/tháng (phân bổ theo km)
    if (c.type === 'repair' || c.type === 'parts') { const k = `${c.vehicleId}|${c.date.slice(0, 7)}`; repairVM.set(k, (repairVM.get(k) ?? 0) + c.amount) }
    if (c.type === 'roadfee') { const k = `${c.vehicleId}|${c.date.slice(0, 7)}`; feeVM.set(k, (feeVM.get(k) ?? 0) + c.amount) }
  }
  for (const m of s.maintenance) { const k = `${m.vehicleId}|${m.date.slice(0, 7)}`; repairVM.set(k, (repairVM.get(k) ?? 0) + m.cost) }
  for (const e of s.etcTxns) if (e.tripId) etc.set(e.tripId, (etc.get(e.tripId) ?? 0) + e.amount)
  // Dầu / ETC không gắn chuyến (sổ đổ dầu, sao kê ETC nhập từ Excel): gom theo xe-tháng, phân bổ theo km cho các chuyến chưa có dầu/ETC gắn riêng
  const fuelVM = new Map<string, { amount: number; liters: number }>(), etcVM = new Map<string, number>(), kmNoFuelVM = new Map<string, number>(), kmNoEtcVM = new Map<string, number>()
  for (const c of s.costs) {
    const k = `${c.vehicleId}|${c.date.slice(0, 7)}`
    if (!c.tripId && c.type === 'fuel') { const f = fuelVM.get(k) ?? { amount: 0, liters: 0 }; f.amount += c.amount; f.liters += c.liters ?? 0; fuelVM.set(k, f) }
    if (!c.tripId && c.type === 'toll') etcVM.set(k, (etcVM.get(k) ?? 0) + c.amount)
  }
  for (const e of s.etcTxns) if (!e.tripId) { const k = `${e.vehicleId}|${e.date.slice(0, 7)}`; etcVM.set(k, (etcVM.get(k) ?? 0) + e.amount) }
  for (const t of s.trips) if (t.status === 'delivered') {
    const k = `${t.vehicleId}|${t.date.slice(0, 7)}`
    if (!fuel.has(t.id)) kmNoFuelVM.set(k, (kmNoFuelVM.get(k) ?? 0) + t.distanceKm)
    if (!etc.has(t.id) && !toll.has(t.id)) kmNoEtcVM.set(k, (kmNoEtcVM.get(k) ?? 0) + t.distanceKm)
  }
  for (const t of s.trips) if (t.status === 'delivered') { const k = `${t.vehicleId}|${t.date.slice(0, 7)}`; kmVM.set(k, (kmVM.get(k) ?? 0) + t.distanceKm) }
  const tyreRate = new Map<string, number>()
  for (const ty of s.tyres) if (ty.status === 'mounted' && ty.ownerId && ty.position !== 'DP') tyreRate.set(ty.ownerId, (tyreRate.get(ty.ownerId) ?? 0) + ty.cost / ty.normKm)
  const alloc = new Map<string, { depreciation: number; interest: number; regIns: number; other: number }>()
  for (const a of s.allocations) alloc.set(`${a.vehicleId}|${a.month}`, a)
  const fp = [...s.fuelPrices].sort((a, b) => (a.date < b.date ? -1 : 1)), def = params(s).fuelPrice
  const fuelPrice = (date: string) => { let p = fp[0]?.price ?? def; for (const f of fp) { if (f.date <= date) p = f.price; else break } return p }
  const v: Idx = { fuel, etc, toll, fuelVM, etcVM, kmNoFuelVM, kmNoEtcVM, tyreRate, alloc, kmVM, repairVM, feeVM, route: new Map(s.routes.map((r) => [r.id, r])), veh: new Map(s.vehicles.map((x) => [x.id, x])), fuelPrice }
  cache = { key, idx: v }
  return v
}
export const currentFuelPrice = (s: Scoped) => idx(s).fuelPrice(todayISO())

// ---------- giá vốn từng chuyến ----------
export interface TripCost { fuel: number; liters: number; etc: number; driverPay: number; loading: number; tyre: number; repair: number; regIns: number; depreciation: number; interest: number; direct: number; gross: number; profit: number; margin: number }
export function tripCost(s: Scoped, t: Trip, mode: Mode = 'actual'): TripCost {
  const I = idx(s), v = I.veh.get(t.vehicleId), rt = t.routeId ? I.route.get(t.routeId) : undefined, P = params(s)
  const km = t.distanceKm, vm = `${t.vehicleId}|${t.date.slice(0, 7)}`, kmMonth = Math.max(km, I.kmVM.get(vm) ?? km), share = km / kmMonth
  // Định mức: nếu doanh nghiệp đặt Tham số vận hành thì lít = km × hệ số chạy rỗng × định mức giá vốn (cách của sổ Excel cũ); không thì theo định mức xe
  const O = P.ops, normL = O?.emptyFactor && O?.costNormLPerKm ? km * O.emptyFactor * O.costNormLPerKm : km * (v?.fuelNormL100 ?? 30) / 100, f = I.fuel.get(t.id)
  // Thực tế: ưu tiên dầu/ETC gắn đúng chuyến; không có thì chia phần dầu/ETC thực tế của xe trong tháng theo km (chuyến chưa có riêng); tháng chưa có sổ thì dùng định mức/bảng giá tuyến
  const fVM = I.fuelVM.get(vm), fShare = fVM && km > 0 ? km / Math.max(km, I.kmNoFuelVM.get(vm) ?? km) : 0
  const fuel = mode === 'actual' && f ? f.amount : mode === 'actual' && fVM && fShare ? fVM.amount * fShare : normL * (t.fuelPx ?? I.fuelPrice(t.date)), liters = mode === 'actual' && f ? f.liters : mode === 'actual' && fVM && fShare ? fVM.liters * fShare : normL
  const etcAct = (I.etc.get(t.id) ?? 0) + (I.toll.get(t.id) ?? 0), eVM = I.etcVM.get(vm), eShare = eVM && km > 0 && !etcAct ? km / Math.max(km, I.kmNoEtcVM.get(vm) ?? km) : 0
  const etc = mode === 'actual' && etcAct ? etcAct : mode === 'actual' && eVM && eShare ? eVM * eShare : rt?.etcFee ?? etcAct
  const tyre = km * ((I.tyreRate.get(t.vehicleId) ?? 0) + (t.trailerId ? I.tyreRate.get(t.trailerId) ?? 0 : 0))
  const repair = mode === 'actual' ? (I.repairVM.get(vm) ?? 0) * share : km * P.repairPerKm
  // Tháng đang chạy: chỉ phân bổ phần chi phí cố định tương ứng số ngày đã qua (tránh dồn cả tháng vào vài chuyến đầu tháng)
  const tday = todayISO(), part = t.date.slice(0, 7) === tday.slice(0, 7) ? +tday.slice(8) / new Date(+tday.slice(0, 4), +tday.slice(5, 7), 0).getDate() : 1
  const a = I.alloc.get(vm), regIns = (a ? a.regIns + a.other : 0) * share * part + (mode === 'actual' ? (I.feeVM.get(vm) ?? 0) * share : 0), depreciation = (a?.depreciation ?? 0) * share * part, interest = (a?.interest ?? 0) * share * part
  const adj = mode === 'norm' && t.costAdj != null // "GV điều chỉnh" của sổ cũ thay phần dầu + ETC + lương chuyến + bốc xếp định mức
  const driverPay = adj ? t.costAdj! : t.driverPay ?? rt?.driverPay ?? 0, loading = adj ? 0 : t.loadingFee ?? 0, fuelC = adj ? 0 : fuel, etcC = adj ? 0 : etc
  const direct = fuelC + etcC + driverPay + loading + tyre + repair + regIns + depreciation
  const rev = t.revenue + (t.otherIncome ?? 0), gross = rev - direct, profit = gross - interest
  return { fuel: fuelC, liters, etc: etcC, driverPay, loading, tyre, repair, regIns, depreciation, interest, direct, gross, profit, margin: rev ? gross / rev : 0 }
}

// ---------- Kết quả kinh doanh ----------
export interface PnL { trips: number; tons: number; km: number; revenue: number; otherIncome: number; driverPay: number; loading: number; fuel: number; etc: number; repairTyre: number; regIns: number; depreciation: number; direct: number; gross: number; mgmt: number; ebit: number; interest: number; ebt: number }
export const PNL_ZERO = (): PnL => ({ trips: 0, tons: 0, km: 0, revenue: 0, otherIncome: 0, driverPay: 0, loading: 0, fuel: 0, etc: 0, repairTyre: 0, regIns: 0, depreciation: 0, direct: 0, gross: 0, mgmt: 0, ebit: 0, interest: 0, ebt: 0 })
export interface PnLFilter { branch?: string; vehicleId?: string; customerId?: string }
function finish(p: PnL) { p.direct = p.driverPay + p.loading + p.fuel + p.etc + p.repairTyre + p.regIns + p.depreciation; p.gross = p.revenue + p.otherIncome - p.direct; p.ebit = p.gross - p.mgmt; p.ebt = p.ebit - p.interest; return p }
export function pnl(s: Scoped, from: string, to: string, mode: Mode, f: PnLFilter = {}): PnL {
  const p = PNL_ZERO()
  const vehOk = (vid: string) => (!f.vehicleId || vid === f.vehicleId) && (!f.branch || idx(s).veh.get(vid)?.branch === f.branch)
  for (const t of s.trips) {
    if (t.status !== 'delivered' || t.date < from || t.date > to || !vehOk(t.vehicleId) || (f.customerId && t.customerId !== f.customerId)) continue
    const c = tripCost(s, t, mode)
    p.trips++; p.tons += t.weightTons; p.km += t.distanceKm; p.revenue += t.revenue; p.otherIncome += t.otherIncome ?? 0
    p.driverPay += c.driverPay; p.loading += c.loading; p.fuel += c.fuel; p.etc += c.etc; p.repairTyre += c.repair + c.tyre; p.regIns += c.regIns; p.depreciation += c.depreciation; p.interest += c.interest
  }
  if (!f.customerId && !f.vehicleId) {
    const share = f.branch ? s.vehicles.filter((v) => v.branch === f.branch).length / Math.max(1, s.vehicles.length) : 1
    for (const v of s.vouchers) if (v.date >= from && v.date <= to && !v.transferId) {
      if (v.category === 'Chi phí quản lý' && mode === 'actual') p.mgmt += v.amount * share
      if (v.category === 'Thu nhập khác') p.otherIncome += v.amount * share
    }
    if (mode === 'norm') { const P = params(s); p.mgmt = (P.mgmtMonthly || avgMgmt(s)) * (daysBetween(from, to) + 1) / 30.4 * share }
  }
  return finish(p)
}
function avgMgmt(s: Scoped) { const v = s.vouchers.filter((x) => x.category === 'Chi phí quản lý'); if (!v.length) return 0; const ms = new Set(v.map((x) => x.date.slice(0, 7))); return v.reduce((a, x) => a + x.amount, 0) / ms.size }
/** Số liệu năm trước (dữ liệu tổng hợp nhập từ Excel). */
export function histPnl(s: Scoped, from: string, to: string): PnL | null {
  const rows = s.hist.filter((h) => h.date >= from && h.date <= to); if (!rows.length) return null
  const p = PNL_ZERO()
  for (const h of rows) { p.trips += h.trips; p.tons += h.tons; p.km += h.km; p.revenue += h.revenue; p.otherIncome += h.otherIncome; p.driverPay += h.driverPay; p.loading += h.loading; p.fuel += h.fuel; p.etc += h.etc; p.repairTyre += h.repairTyre; p.regIns += h.regIns; p.depreciation += h.depreciation; p.mgmt += h.mgmt; p.interest += h.interest }
  return finish(p)
}
export const shiftYear = (iso: string, n = -1) => `${+iso.slice(0, 4) + n}${iso.slice(4)}`
export function planFor(s: Scoped, from: string, to: string) {
  let r = 0, tons = 0, trips = 0, profit = 0, any = false
  for (const p of s.plans) { const m0 = `${p.month}-01`, m1 = `${p.month}-${daysInMonth(p.month)}`, ov = Math.max(0, daysBetween(from > m0 ? from : m0, to < m1 ? to : m1) + 1); if (!ov) continue; const k = ov / daysInMonth(p.month); any = true; r += p.revenue * k; tons += p.tons * k; trips += p.trips * k; profit += p.profit * k }
  return any ? { revenue: r, tons, trips, profit } : null
}
export function dailyPnl(s: Scoped, from: string, to: string, mode: Mode, f: PnLFilter = {}) {
  const out: { date: string; revenue: number; gross: number; trips: number; tons: number; lastYear?: number }[] = []
  const byDay = new Map<string, { revenue: number; gross: number; trips: number; tons: number }>()
  for (const t of s.trips) if (t.status === 'delivered' && t.date >= from && t.date <= to && (!f.vehicleId || t.vehicleId === f.vehicleId) && (!f.customerId || t.customerId === f.customerId) && (!f.branch || idx(s).veh.get(t.vehicleId)?.branch === f.branch)) {
    const c = tripCost(s, t, mode), d = byDay.get(t.date) ?? { revenue: 0, gross: 0, trips: 0, tons: 0 }
    d.revenue += t.revenue; d.gross += c.gross; d.trips++; d.tons += t.weightTons; byDay.set(t.date, d)
  }
  const hist = new Map(s.hist.map((h) => [h.date, h.revenue]))
  for (let x = from; x <= to; x = addDays(x, 1)) out.push({ date: x, ...(byDay.get(x) ?? { revenue: 0, gross: 0, trips: 0, tons: 0 }), lastYear: hist.get(shiftYear(x)) })
  return out
}
export function monthly(s: Scoped, year: string, mode: Mode) {
  return Array.from({ length: 12 }, (_, i) => { const m = `${year}-${String(i + 1).padStart(2, '0')}`; const from = `${m}-01`, to = `${m}-${daysInMonth(m)}`; const p = from > todayISO() ? null : pnl(s, from, to < todayISO() ? to : todayISO(), mode); return { m, p, plan: planFor(s, from, to) } })
}

// ---------- công nợ khách hàng ----------
export interface Debt { c: Customer; opening: number; arising: number; paid: number; offset: number; closing: number; pctPaid: number; overdue: number; maxOverdueDays: number; buckets: [number, number, number, number]; level: 'ok' | 'remind' | 'block'; trips: Trip[] }
export function debts(s: Scoped, from: string, to: string): Debt[] {
  const P = params(s)
  return s.customers.map((c) => {
    const trips = s.trips.filter((t) => t.customerId === c.id && t.status === 'delivered'), extra = c.extraDebts ?? []
    const pays = s.vouchers.filter((v) => v.kind === 'thu' && v.partyType === 'customer' && v.partyId === c.id)
    const sumT = (a: string, b: string) => trips.filter((t) => t.date >= a && t.date <= b).reduce((x, t) => x + t.revenue, 0) + extra.filter((e) => e.date >= a && e.date <= b).reduce((x, e) => x + e.amount, 0)
    const sumP = (a: string, b: string, off: boolean) => pays.filter((v) => v.date >= a && v.date <= b && !!v.offset === off).reduce((x, v) => x + v.amount, 0)
    const opening = c.openingDebt + sumT('0000', addDays(from, -1)) - sumP('0000', addDays(from, -1), false) - sumP('0000', addDays(from, -1), true)
    const arising = sumT(from, to), paid = sumP(from, to, false), offset = sumP(from, to, true), closing = opening + arising - paid - offset
    // tuổi nợ: phân bổ tiền thu cho hoá đơn cũ nhất trước (FIFO)
    let pool = pays.filter((v) => v.date <= to).reduce((x, v) => x + v.amount, 0)
    const inv = [{ due: s.funds[0]?.openingDate ?? '2000-01-01', amt: c.openingDebt }, ...[...trips.filter((t) => t.date <= to).map((t) => ({ date: t.date, amt: t.revenue })), ...extra.filter((e) => e.date <= to).map((e) => ({ date: e.date, amt: e.amount }))].sort((a, b) => (a.date < b.date ? -1 : 1)).map((t) => ({ due: addDays(t.date, c.creditDays), amt: t.amt }))]
    const buckets: [number, number, number, number] = [0, 0, 0, 0]; let maxOverdueDays = 0
    for (const i of inv) { const take = Math.min(pool, i.amt); pool -= take; const left = i.amt - take; if (left <= 0) continue; const od = daysBetween(i.due, to); if (od <= 0) buckets[0] += left; else { maxOverdueDays = Math.max(maxOverdueDays, od); buckets[od <= 30 ? 1 : od <= 60 ? 2 : 3] += left } }
    const overdue = buckets[1] + buckets[2] + buckets[3]
    return { c, opening, arising, paid, offset, closing, pctPaid: opening + arising > 0 ? (paid + offset) / (opening + arising) : 1, overdue, maxOverdueDays, buckets, level: maxOverdueDays > P.blockOverdueDays && buckets[3] > 1e6 ? 'block' : overdue > 1e6 ? 'remind' : 'ok', trips: trips.filter((t) => t.date >= from && t.date <= to) }
  })
}
export const DEBT_LEVEL = { ok: { label: 'Trong hạn', cls: 'pill-ok' }, remind: { label: 'Quá hạn – nhắc thanh toán', cls: 'pill-warn' }, block: { label: '> 60 ngày – không cho chạy tiếp khi chưa thu', cls: 'pill-bad' } } as const
export function customerBlocked(s: Scoped, customerId?: string) { if (!customerId) return null; const d = debts(s, todayISO(), todayISO()).find((x) => x.c.id === customerId); return d?.level === 'block' ? d : null }

// ---------- quỹ ----------
export function fundBalance(s: Scoped, fundId: string, at = todayISO()) {
  const f = s.funds.find((x) => x.id === fundId); if (!f) return 0
  return f.openingBalance + s.vouchers.filter((v) => v.fundId === fundId && v.date <= at).reduce((a, v) => a + (v.kind === 'thu' ? v.amount : -v.amount), 0)
}
export function ledger(s: Scoped, fundId: string, from: string, to: string) {
  const open = fundBalance(s, fundId, addDays(from, -1))
  let bal = open
  const rows = s.vouchers.filter((v) => v.fundId === fundId && v.date >= from && v.date <= to).sort((a, b) => (a.date === b.date ? a.code.localeCompare(b.code) : a.date < b.date ? -1 : 1)).map((v) => { bal += v.kind === 'thu' ? v.amount : -v.amount; return { v, bal } })
  return { open, rows, close: bal }
}
export const advanceHeld = (s: Scoped) => s.advances.filter((a) => a.kind === 'chi-phi' && (a.status === 'da_ung' || a.status === 'cho_qt')).reduce((x, a) => x + a.amount, 0)
export const advanceOverdue = (s: Scoped) => s.advances.filter((a) => a.kind === 'chi-phi' && a.status === 'da_ung' && a.settleDue && a.settleDue < todayISO())

// ---------- lốp ----------
export function tyreDepr(s: Scoped, t: Tyre) {
  const ov = t.ownerType === 'vehicle' ? s.vehicles.find((v) => v.id === t.ownerId) : undefined
  const odo = t.ownerType === 'vehicle' ? (ov ? estOdo(ov) : undefined) : s.trailers.find((x) => x.id === t.ownerId)?.odometerKm
  const kmRun = t.status === 'stock' ? 0 : Math.max(0, (odo ?? t.installOdo) - t.installOdo), rate = t.cost / t.normKm
  const accum = Math.min(t.cost, kmRun * rate)
  return { odo: odo ?? 0, kmRun, rate, accum, remain: t.cost - accum, pct: kmRun / t.normKm }
}

// ---------- giá vốn & giá tối thiểu theo tuyến ----------
export function routeCosting(s: Scoped, marginPct = params(s).minMarginPct) {
  const I = idx(s), P = params(s), fp = I.fuelPrice(todayISO())
  const vs = s.vehicles.filter((v) => v.status !== 'offline'), avgNorm = vs.reduce((a, v) => a + v.fuelNormL100, 0) / Math.max(1, vs.length)
  const avgTyre = vs.reduce((a, v) => a + (I.tyreRate.get(v.id) ?? 0) + (v.trailerId ? I.tyreRate.get(v.trailerId) ?? 0 : 0), 0) / Math.max(1, vs.length)
  const m = todayISO().slice(0, 7), lm = addDays(`${m}-01`, -1).slice(0, 7)
  let fixed = 0, kmAll = 0
  for (const v of s.vehicles) { const a = I.alloc.get(`${v.id}|${lm}`) ?? I.alloc.get(`${v.id}|${m}`); if (a) fixed += a.depreciation + a.interest + a.regIns + a.other; kmAll += I.kmVM.get(`${v.id}|${lm}`) ?? 0 }
  const fixedPerKm = kmAll ? fixed / kmAll : 0
  return s.routes.map((r) => {
    const fuel = r.km * avgNorm / 100 * fp, tyre = r.km * avgTyre, repair = r.km * P.repairPerKm, fixedC = r.km * fixedPerKm
    const cost = fuel + r.etcFee + r.driverPay + tyre + repair + fixedC + r.loadingFee * r.payloadTons
    const perTon = cost / r.payloadTons, minPrice = Math.ceil(perTon / (1 - marginPct / 100) / 1000) * 1000
    const ts = s.trips.filter((t) => t.routeId === r.id && t.status === 'delivered' && t.date >= addDays(todayISO(), -90))
    const act = ts.length ? ts.reduce((a, t) => { const c = tripCost(s, t, 'actual'); return a + c.direct + c.interest }, 0) / ts.length : null
    return { r, fuel, etc: r.etcFee, driverPay: r.driverPay, tyre, repair, fixed: fixedC, loading: r.loadingFee * r.payloadTons, cost, perTon, minPrice, actualPerTrip: act, trips90: ts.length, ok: r.unitPrice >= minPrice, marginNow: r.unitPrice ? 1 - perTon / r.unitPrice : 0 }
  })
}

// ---------- lương lái xe (phiếu lương) ----------
export function payslip(s: Scoped, driverId: string, month: string) {
  const d = s.drivers.find((x) => x.id === driverId)!
  const trips = s.trips.filter((t) => t.driverId === driverId && t.status === 'delivered' && t.date.slice(0, 7) === month)
  const tripPay = trips.reduce((a, t) => a + (t.driverPay ?? 0), 0)
  const items = s.payItems.filter((i) => i.driverId === driverId && i.month === month)
  const tot = (t: string) => items.filter((i) => i.type === t).reduce((a, i) => a + i.amount, 0)
  const allowance = tot('phu_cap') + tot('tang_ca'), bonus = tot('thuong'), penalty = tot('phat'), advance = tot('tam_ung'), ins = Math.round((d.insSalary ?? 0) * 0.105)
  // Ngày công lấy từ chạy xe (đoạn lái / chuyến / ngày công tự ghi) – không cần chấm công riêng
  const days = workDays(s, driverId, month), fixed = d?.allowance ?? 0
  const net = tripPay + fixed + allowance + bonus - penalty - advance - ins
  const paid = s.payPaid.find((p) => p.driverId === driverId && p.month === month)
  return { d, month, trips, tripPay, km: trips.reduce((a, t) => a + t.distanceKm, 0), tons: trips.reduce((a, t) => a + t.weightTons, 0), fixed, allowance, bonus, penalty, advance, ins, net, items, days: days.length, workDates: days, late: 0, paid }
}
