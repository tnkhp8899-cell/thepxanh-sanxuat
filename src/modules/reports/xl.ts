// Phân tích quản trị tính TRỰC TIẾP từ dữ liệu (thay cho các sheet tính toán PHAN_TICH · DE_XUAT · PT_GIA_DAU của file Excel cũ).
// Không có import runtime để chạy được cả trong trình duyệt lẫn script đối soát (node --experimental-strip-types).
import type { Cost, Customer, Driver, EtcTxn, FuelPrice, OpsParams, Params, RouteRate, Trip, Vehicle, Voucher } from '../../core/types'

export interface XlData { trips: Trip[]; costs: Cost[]; etcTxns: EtcTxn[]; customers: Customer[]; vouchers: Voucher[]; routes: RouteRate[]; vehicles: Vehicle[]; drivers: Driver[]; fuelPrices: FuelPrice[]; params: Partial<Params> }
export interface Cfg { emptyFactor: number; norm: number; low: number; target: number; minTrips: number; creditDays: number; cutoff: string; vip: number; potential: number; stopDays: number; band: number; fuelNow: number }
const D0 = { emptyFactor: 1.2, costNormLPerKm: 0.35, lowMarginPct: 20, minTripsRank: 3, defaultCreditDays: 30, vipMonthly: 100e6, potentialMonthly: 50e6, stopDays: 90, fuelBandPct: 10 }
const dayMs = 86400000, dn = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / dayMs
const iso = (n: number) => new Date(n * dayMs).toISOString().slice(0, 10)
const eom = (ym: string) => iso(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0) / dayMs)
const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + (f(x) || 0), 0)

/** Giá hiện hành = bình quân các lần đổ của NGÀY đổ gần nhất (như file Excel). */
const lastAvg = (f: Cost[]) => { const day = f.at(-1)?.date, p = f.filter((x) => x.date === day).map((x) => x.unitPrice || 0); return p.length ? p.reduce((a, b) => a + b, 0) / p.length : 0 }
export function cfgOf(d: XlData): Cfg {
  const o: OpsParams = { ...D0, ...(d.params.ops ?? {}) }, fills = d.costs.filter((c) => c.type === 'fuel' && c.unitPrice).sort((a, b) => a.date.localeCompare(b.date))
  return { emptyFactor: o.emptyFactor!, norm: o.costNormLPerKm!, low: o.lowMarginPct! / 100, target: (d.params.minMarginPct ?? 8) / 100, minTrips: o.minTripsRank!, creditDays: o.defaultCreditDays!, cutoff: o.debtCutoff || '', vip: o.vipMonthly!, potential: o.potentialMonthly!, stopDays: o.stopDays!, band: o.fuelBandPct! / 100, fuelNow: lastAvg(fills) || d.params.fuelPrice || 0 }
}
export function fuelPriceAt(d: XlData) {
  const fp = [...d.fuelPrices].sort((a, b) => a.date.localeCompare(b.date)), def = d.params.fuelPrice || 0
  return (date: string) => { let p = fp[0]?.price ?? def; for (const f of fp) { if (f.date <= date) p = f.price; else break } return p }
}
export const rev = (t: Trip) => t.revenue + (t.otherIncome ?? 0)
export const kgOf = (t: Trip) => t.weighKg ?? Math.round((t.weightTons || 0) * 1000)
/** Giá vốn định mức của chuyến = km × hệ số rỗng × định mức dầu × giá dầu + lương chuyến (cước lệnh + khoán) + bốc xếp; "GV điều chỉnh" thay toàn bộ. */
export function costing(d: XlData, c = cfgOf(d)) {
  const px = fuelPriceAt(d)
  const fuel = (t: Trip) => t.distanceKm * c.emptyFactor * c.norm * (t.fuelPx ?? px(t.date))
  const cost = (t: Trip) => t.costAdj ?? fuel(t) + (t.driverPay ?? 0) + (t.loadingFee ?? 0)
  return { fuel, cost, liters: (t: Trip) => t.distanceKm * c.emptyFactor * c.norm }
}
const tripsIn = (d: XlData, from: string, to: string) => d.trips.filter((t) => t.status === 'delivered' && t.date >= from && t.date <= to)
const fills = (d: XlData, from: string, to: string, vid?: string) => d.costs.filter((x) => x.type === 'fuel' && x.date >= from && x.date <= to && (!vid || x.vehicleId === vid))
const fillKm = (x: Cost) => (x.odoAfter && x.odoBefore && x.odoAfter > x.odoBefore ? x.odoAfter - x.odoBefore : 0)

export interface Agg { n: number; kg: number; km: number; rev: number; cost: number; gross: number; margin: number }
function agg(ts: Trip[], cost: (t: Trip) => number): Agg { const r = sum(ts, rev), c = sum(ts, cost); return { n: ts.length, kg: sum(ts, kgOf), km: sum(ts, (t) => t.distanceKm), rev: r, cost: c, gross: r - c, margin: r ? (r - c) / r : NaN } }

/** Công nợ & tuổi nợ theo cách của file cũ: tiền thu trừ vào doanh thu cũ nhất trước; nợ đầu kỳ tính tuổi từ ngày chốt. */
export function aging(d: XlData, at: string, c = cfgOf(d)) {
  const atN = dn(at), cut = c.cutoff ? dn(c.cutoff) : -Infinity
  return d.customers.map((cu) => {
    const ts = d.trips.filter((t) => t.customerId === cu.id && t.status === 'delivered' && t.date <= at)
    const arising = sum(ts, (t) => t.revenue) + sum((cu.extraDebts ?? []).filter((e) => e.date <= at), (e) => e.amount)
    const paid = sum(d.vouchers.filter((v) => v.kind === 'thu' && v.partyType === 'customer' && v.partyId === cu.id && v.date <= at), (v) => v.amount)
    const open = cu.openingDebt || 0, bal = open + arising - paid, pos = Math.max(0, bal), days = cu.creditDays || c.creditDays
    const within = (n: number) => Math.min(pos, sum(ts.filter((t) => dn(t.date) >= atN - n), (t) => t.revenue) + (atN - cut <= n ? open : 0))
    const b30 = within(30), b45 = within(45), b60 = within(60), b90 = within(90)
    const buckets = [b30, b45 - b30, b60 - b45, b90 - b60, pos - b90], overdue = pos - within(days), over60 = buckets[3] + buckets[4]
    const action = bal < 0 ? 'Khách trả trước' : bal === 0 ? (arising + open === 0 ? '' : 'Hết nợ') : buckets[4] > 0 ? 'Nợ >90 ngày – dừng nhận chuyến, thu hồi gấp' : buckets[3] > 0 ? 'Nợ >60 ngày – không chạy tiếp khi chưa thu' : buckets[2] > 0 ? 'Nợ >45 ngày – rủi ro, nhắc nợ' : overdue > 0 ? 'Quá hạn – nhắc thanh toán' : 'Trong hạn'
    return { c: cu, days, open, arising, paid, bal, buckets, overdue, over60, action }
  })
}

export function analysis(d: XlData, from: string, to: string, today: string) {
  const c = cfgOf(d), k = costing(d, c), T = tripsIn(d, from, to), all = agg(T, k.cost)
  const maxDate = T.reduce((m, t) => (t.date > m ? t.date : m), from), months = Math.max(1, Math.round((dn(maxDate < to ? maxDate : to) - dn(from) + 1) / 30.4 * 10) / 10)
  const at = to < today ? to : today, ag = aging(d, at, c), agBy = new Map(ag.map((a) => [a.c.id, a]))
  // theo tháng (năm của "đến ngày")
  const y = to.slice(0, 4), byMonth = Array.from({ length: 12 }, (_, i) => { const m = `${y}-${String(i + 1).padStart(2, '0')}`; return { m, ...agg(T.filter((t) => t.date.startsWith(m)), k.cost) } })
  // theo xe
  const fleetVeh = d.vehicles.filter((v) => T.some((t) => t.vehicleId === v.id))
  const veh = fleetVeh.map((v) => {
    const ts = T.filter((t) => t.vehicleId === v.id), a = agg(ts, k.cost), F = fills(d, from, to, v.id), liters = sum(F, (x) => x.liters ?? 0), fuelAmt = sum(F, (x) => x.amount)
    const kmOdo = sum(F, fillKm), litOdo = sum(F.filter((x) => fillKm(x) > 0), (x) => x.liters ?? 0), l100 = kmOdo ? litOdo / kmOdo * 100 : NaN
    const etc = sum(d.etcTxns.filter((e) => e.vehicleId === v.id && e.date >= from && e.date <= to), (e) => e.amount), pay = sum(ts, (t) => t.driverPay ?? 0)
    const act = a.rev - pay - fuelAmt - etc
    return { v, driver: d.drivers.find((x) => x.id === v.driverId)?.name ?? '', ...a, liters, l100, fuelAmt, etc, pay, act, actPerKm: a.km ? act / a.km : NaN, norm: v.fuelNormL100 || c.norm * 100 }
  }).sort((p, q) => q.rev - p.rev)
  const fleetActPerKm = sum(veh, (x) => x.act) / Math.max(1, sum(veh, (x) => x.km))
  const kmOdoAll = sum(fills(d, from, to), fillKm), l100All = kmOdoAll ? sum(fills(d, from, to).filter((x) => fillKm(x) > 0), (x) => x.liters ?? 0) / kmOdoAll * 100 : NaN
  const vehRank = veh.map((x) => ({ ...x, rankTons: veh.filter((o) => o.kg > x.kg).length + 1, rankAct: veh.filter((o) => o.act > x.act).length + 1, advice: (isFinite(x.l100) && x.l100 > x.norm ? 'Dầu vượt định mức – kiểm tra xe, tài xế. ' : '') + (x.actPerKm >= fleetActPerKm ? 'Hiệu quả trên TB đội xe – ưu tiên tuyến lãi cao' : 'Hiệu quả dưới TB – rà soát tuyến, chi phí, tăng chuyến') }))
  // theo lái xe
  const drv = d.drivers.map((x) => { const ts = T.filter((t) => t.driverId === x.id), r = sum(ts, rev), pay = sum(ts, (t) => t.driverPay ?? 0); return { d: x, n: ts.length, kg: sum(ts, kgOf), rev: r, orderPay: sum(ts, (t) => t.orderPay ?? 0), fixedPay: sum(ts, (t) => t.fixedPay ?? 0), pay, pct: r ? pay / r : NaN } }).filter((x) => x.n).sort((p, q) => q.rev - p.rev)
  // theo khách
  const cus = d.customers.map((cu) => {
    const ts = T.filter((t) => t.customerId === cu.id), a = agg(ts, k.cost), last = d.trips.filter((t) => t.customerId === cu.id && t.status === 'delivered' && t.date <= to).reduce((m, t) => (t.date > m ? t.date : m), '')
    const avg = a.rev / months, g = agBy.get(cu.id)!
    const cls = !last ? 'Chưa phát sinh' : dn(at) - dn(last) > c.stopDays ? 'Ngừng mua' : g.over60 > 0 ? 'Rủi ro nợ' : avg >= c.vip ? 'VIP' : avg >= c.potential ? 'Tiềm năng' : 'Thường'
    const action = g.over60 > 0 ? 'Thu hồi nợ quá 60 ngày trước khi nhận chuyến mới' : isFinite(a.margin) && a.margin < c.low ? 'Đàm phán tăng cước, ưu tiên tuyến lãi cao cho khách này' : cls === 'VIP' ? 'Khách chiến lược: ưu tiên xe, giữ giá, CSKH trực tiếp' : cls === 'Tiềm năng' ? 'Theo sát, khuyến khích tăng sản lượng' : cls === 'Ngừng mua' ? 'Liên hệ lại, tìm hiểu lý do ngừng' : 'CSKH định kỳ, giữ mối'
    return { c: cu, ...a, share: all.rev ? a.rev / all.rev : 0, avg, last, cls, debt: g.bal, over60: g.over60, action }
  }).sort((p, q) => q.rev - p.rev)
  // theo điểm lấy hàng & tuyến
  const pick = [...new Set(T.map((t) => t.from))].map((p) => ({ p, ...agg(T.filter((t) => t.from === p), k.cost) })).map((x) => ({ ...x, share: all.rev ? x.rev / all.rev : 0 })).sort((p, q) => q.rev - p.rev)
  const label = (r: RouteRate) => `${r.from} > ${r.to}`
  const routes = d.routes.map((r) => {
    const ts = T.filter((t) => t.routeId === r.id), a = agg(ts, k.cost), kgStd = (r.payloadTons || 0) * 1000
    const gv = r.km * c.emptyFactor * c.norm * c.fuelNow + (r.driverPay || 0) + (r.etcFee || 0)
    const minKg = kgStd ? Math.ceil(gv / (1 - c.target) / kgStd / 5) * 5 : NaN, avgKg = a.kg ? a.rev / a.kg : NaN
    const evalTxt = !a.n ? '' : a.n < c.minTrips ? 'Ít chuyến' : a.margin < c.low ? 'Lãi thấp – tăng giá' : a.margin >= c.target ? 'Tốt – ưu tiên' : 'Đạt'
    return { r, label: label(r), ...a, perTrip: a.n ? a.gross / a.n : NaN, avgKg, sellKg: r.unitPrice ? r.unitPrice / 1000 : NaN, minKg, evalTxt }
  })
  const ranked = routes.filter((x) => x.n >= c.minTrips)
  const top = <T extends { rev: number; kg: number; gross: number }>(a: T[], f: (x: T) => number) => [...a].filter((x) => f(x) > 0).sort((p, q) => f(q) - f(p)).slice(0, 10)
  return {
    cfg: c, months, at, all, byMonth, veh: vehRank, fleetActPerKm, l100All, drv, cus, aging: ag, pick, routes,
    top: { cusRev: top(cus, (x) => x.rev), cusKg: top(cus, (x) => x.kg), cusGross: top(cus, (x) => x.gross), rtRev: top(routes, (x) => x.rev), rtKg: top(routes, (x) => x.kg), rtGross: top(routes, (x) => x.gross) },
    lowRoutes: [...ranked].sort((p, q) => p.margin - q.margin).slice(0, 7), bestRoutes: [...ranked].sort((p, q) => q.perTrip - p.perTrip).slice(0, 7),
    lowCount: ranked.filter((x) => x.margin < c.low).length, goodCount: ranked.filter((x) => x.margin >= c.target).length,
  }
}

/** Phân tích giá dầu (năm của "đến ngày"): tháng, quý, độ nhạy và phụ phí nhiên liệu. */
export function fuelAnalysis(d: XlData, from: string, to: string) {
  const c = cfgOf(d), k = costing(d, c), y = to.slice(0, 4), F = d.costs.filter((x) => x.type === 'fuel')
  const block = (a: string, b: string) => { const f = F.filter((x) => x.date >= a && x.date <= b), lit = sum(f, (x) => x.liters ?? 0), amt = sum(f, (x) => x.amount), px = f.map((x) => x.unitPrice ?? 0).filter(Boolean), ts = tripsIn(d, a, b); return { n: f.length, lit, amt, avg: lit ? amt / lit : NaN, min: px.length ? Math.min(...px) : NaN, max: px.length ? Math.max(...px) : NaN, normFuel: sum(ts, k.fuel), rev: sum(ts, rev) } }
  const months = Array.from({ length: 12 }, (_, i) => { const m = `${y}-${String(i + 1).padStart(2, '0')}`; return { label: `T${i + 1}/${y}`, ...block(`${m}-01`, eom(m)) } })
  const quarters = [0, 1, 2, 3].map((q) => { const a = `${y}-${String(q * 3 + 1).padStart(2, '0')}-01`, b = eom(`${y}-${String(q * 3 + 3).padStart(2, '0')}`); return { label: `Quý ${q + 1}/${y}`, ...block(a, b) } })
  const chain = <X extends { avg: number; lit: number; amt: number; rev: number; normFuel: number }>(a: X[]) => a.map((x, i) => { const p = a[i - 1], base = a[0]; return { ...x, dPrev: p && isFinite(p.avg) && isFinite(x.avg) ? x.avg - p.avg : NaN, pPrev: p && isFinite(p.avg) && isFinite(x.avg) ? x.avg / p.avg - 1 : NaN, pFirst: isFinite(base.avg) && isFinite(x.avg) ? x.avg / base.avg - 1 : NaN, extra: isFinite(base.avg) && isFinite(x.avg) ? (x.avg - base.avg) * x.lit : NaN, ratio: x.rev ? (x.amt > 0 ? x.amt : x.normFuel) / x.rev : NaN } })
  const year = block(`${y}-01-01`, `${y}-12-31`), last = F.filter((x) => x.date.startsWith(y)).reduce((m, x) => (x.date > m ? x.date : m), '')
  const M = chain(months), Q = chain(quarters), lastM = last ? M[+last.slice(5, 7) - 1] : undefined
  // độ nhạy (kỳ báo cáo)
  const T = tripsIn(d, from, to), L = sum(T, k.liters), n = T.length, kg = sum(T, kgOf), R = sum(T, rev), G = R - sum(T, k.cost), now = c.fuelNow
  const scen = ([['Giảm 10%', now * 0.9], ['Giảm 5%', now * 0.95], ['Tăng 1.000 đ/lít', now + 1000], ['Tăng 2.000 đ/lít', now + 2000], ['Tăng 5%', now * 1.05], ['Tăng 10%', now * 1.1]] as [string, number][]).map(([label, p]) => { const dc = (p - now) * L; return { label, price: p, dc, gross: G - dc, margin: R ? (G - dc) / R : NaN, perKg: kg ? dc / kg : NaN, perTrip: n ? (p - now) * (L / n) : NaN } })
  const qi = last ? Math.ceil(+last.slice(5, 7) / 3) - 1 : -1, base = qi > 0 && isFinite(Q[qi - 1].avg) ? Q[qi - 1].avg : now
  const diff = base ? now / base - 1 : NaN, perTripL = n ? L / n : 0, kgTrip = n ? kg / n : 0
  const surKg = kgTrip ? Math.round((now - base) * perTripL / kgTrip * 10) / 10 : NaN, surTrip = Math.round((now - base) * perTripL / 1000) * 1000
  const verdict = !isFinite(diff) ? '' : Math.abs(diff) > c.band ? (diff > 0 ? 'VƯỢT biên độ – đề nghị khách tăng cước' : 'VƯỢT biên độ – cân nhắc giảm cước để giữ khách') : 'Trong biên độ – giữ nguyên cước'
  return { cfg: c, y, year, last, M, Q, lastM, sens: { L, n, perTripL, kg, G, R, avgKg: kg ? R / kg : NaN, scen }, sur: { base, now, diff, band: c.band, surKg, surTrip, verdict }, firstAvg: M[0]?.avg, qi }
}
