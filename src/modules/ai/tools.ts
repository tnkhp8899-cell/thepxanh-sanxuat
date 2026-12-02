// Công cụ trả lời của trợ lý: MỌI con số lấy từ dữ liệu thật của công ty (đã phân quyền). Không có dữ liệu → nói "chưa có dữ liệu".
import type { Scoped } from '../../core/store'
import type { User } from '../../core/types'
import { can } from '../../core/perm'
import { addDays, todayISO, trieu, vnd, num } from '../../core/format'
import { pnl, debts } from '../finance/calc'
import { COST_TYPE } from '../costs/service'
import { reminders } from './reminders'
import { anomalies } from './anomaly'
import { scoreDriver } from '../drive/score'
import { violations } from '../drive/hours'
import { DOC_KIND, docState } from '../fleet/docs'
import { liveCache, etaOf, agoText, LIVE_FRESH } from '../gps/live'
import { estOdo, planOf } from '../gps/odo'
import { conflicts } from '../trips/dispatch'
import { allAlerts } from '../alerts/rules'

export interface Kpi { label: string; value: string; tone?: 'ok' | 'bad' | 'warn' | 'muted'; sub?: string }
export interface Chart { kind: 'bar' | 'line' | 'pie' | 'hbar'; labels: string[]; series: { name: string; data: number[]; color?: string }[]; unit?: 'vnd' | 'num' | 'pct' | 'l100' | 'h' }
export interface Card { tool: Tool; title: string; say: string; kpis?: Kpi[]; chart?: Chart; table?: { head: string[]; rows: (string | number)[][] }; empty?: boolean; link?: { to: string; label: string } }
export type Tool = 'pnl' | 'revenue' | 'cost' | 'fuel' | 'trips' | 'vehicles' | 'drivers' | 'debts' | 'expiring' | 'safety' | 'hours' | 'anomaly' | 'status' | 'where' | 'maint' | 'dispatch' | 'brief'
export type Period = 'today' | 'week' | 'month' | 'lastMonth' | 'quarter' | 'year' | `m:${string}`
export const TOOL_PERM: Record<Tool, string> = { pnl: 'm:bao-cao', revenue: 'm:bao-cao', cost: 'm:bao-cao', fuel: 'm:xe', trips: 'm:chuyen', vehicles: 'm:bao-cao', drivers: 'm:nhan-su', debts: 'm:cong-no', expiring: 'm:xe', safety: 'm:nhan-su', hours: 'm:nhan-su', anomaly: 'm:xe', status: 'm:ban-do', where: 'm:ban-do', maint: 'm:xe', dispatch: 'm:chuyen', brief: 'm:chuyen' }
export const TOOL_LABEL: Record<Tool, string> = { pnl: 'Lãi lỗ', revenue: 'Doanh thu', cost: 'Chi phí', fuel: 'Nhiên liệu & định mức', trips: 'Chuyến', vehicles: 'Xếp hạng xe', drivers: 'Xếp hạng lái xe', debts: 'Công nợ', expiring: 'Giấy tờ & bảo dưỡng sắp hết hạn', safety: 'Điểm lái an toàn', hours: 'Giờ lái vi phạm', anomaly: 'Chi phí bất thường', status: 'Tình trạng xe' , where: 'Vị trí xe & giờ đến', maint: 'Bảo dưỡng & lốp theo km', dispatch: 'Lịch điều xe', brief: 'Tóm tắt hôm nay' }
export const CHIPS: { q: string; tool: Tool }[] = [
  { q: 'Lãi lỗ tháng này', tool: 'pnl' }, { q: 'Doanh thu 6 tháng gần đây', tool: 'revenue' }, { q: 'Chi phí tháng này theo loại', tool: 'cost' },
  { q: 'Xe tốn dầu nhất so với định mức', tool: 'fuel' }, { q: 'Chuyến tháng này, đúng giờ bao nhiêu', tool: 'trips' }, { q: 'Xe lãi/lỗ nhiều nhất', tool: 'vehicles' },
  { q: 'Lái xe chạy nhiều nhất', tool: 'drivers' }, { q: 'Công nợ khách hàng', tool: 'debts' }, { q: 'Giấy tờ sắp hết hạn', tool: 'expiring' },
  { q: 'Điểm lái an toàn tháng này', tool: 'safety' }, { q: 'Vi phạm giờ lái 7 ngày qua', tool: 'hours' }, { q: 'Chi phí bất thường', tool: 'anomaly' },
  { q: 'Tóm tắt tình hình hôm nay', tool: 'brief' }, { q: 'Xe đang chạy ở đâu, bao giờ tới?', tool: 'where' }, { q: 'Xe nào sắp đến hạn bảo dưỡng theo km?', tool: 'maint' }, { q: 'Ngày mai xe nào còn trống?', tool: 'dispatch' },
]
const pad = (n: number) => String(n).padStart(2, '0')
const ym = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
const lastDay = (m: string) => { const [y, mo] = m.split('-').map(Number); return `${m}-${pad(new Date(y, mo, 0).getDate())}` }
export function span(p: Period): { from: string; to: string; label: string } {
  const t = todayISO(), d = new Date(t + 'T00:00:00')
  if (p === 'today') return { from: t, to: t, label: 'hôm nay' }
  if (p === 'week') return { from: addDays(t, -6), to: t, label: '7 ngày qua' }
  if (p === 'lastMonth') { const x = new Date(d.getFullYear(), d.getMonth() - 1, 1), m = ym(x); return { from: m + '-01', to: lastDay(m), label: `tháng ${x.getMonth() + 1}/${x.getFullYear()}` } }
  if (p === 'quarter') { const q = Math.floor(d.getMonth() / 3); return { from: `${d.getFullYear()}-${pad(q * 3 + 1)}-01`, to: t, label: `quý ${q + 1}/${d.getFullYear()}` } }
  if (p === 'year') return { from: `${d.getFullYear()}-01-01`, to: t, label: `năm ${d.getFullYear()}` }
  if (p.startsWith('m:')) { const m = p.slice(2); return { from: m + '-01', to: lastDay(m) < t ? lastDay(m) : t, label: `tháng ${+m.slice(5)}/${m.slice(0, 4)}` } }
  const m = ym(d); return { from: m + '-01', to: t, label: `tháng ${d.getMonth() + 1}/${d.getFullYear()}` }
}
const lastMonths = (n: number) => { const d = new Date(todayISO() + 'T00:00:00'); return Array.from({ length: n }, (_, i) => ym(new Date(d.getFullYear(), d.getMonth() - (n - 1 - i), 1))) }
const mLabel = (m: string) => `T${+m.slice(5)}`
const tr = (n: number) => trieu(n)
const NONE = (tool: Tool, title: string, what: string): Card => ({ tool, title, say: `Chưa có dữ liệu ${what}.`, empty: true })
const inSpan = (date: string, sp: { from: string; to: string }) => date >= sp.from && date <= sp.to

export function runTool(s: Scoped, user: User | null | undefined, tool: Tool, period: Period = 'month', opt: { plate?: string; day?: string } = {}): Card {
  if (!can(s.tenant, user, TOOL_PERM[tool])) return { tool, title: TOOL_LABEL[tool], say: `Anh/chị chưa được cấp quyền xem ${TOOL_LABEL[tool].toLowerCase()}. Nhờ chủ công ty cấp quyền trong Người dùng & phân quyền.`, empty: true }
  const sp = span(period)
  switch (tool) {
    case 'pnl': case 'revenue': {
      const veh = opt.plate ? s.vehicles.find((v) => v.plate.replace(/[-.\s]/g, '').toUpperCase().endsWith(opt.plate!.replace(/[-.\s]/g, '').toUpperCase())) : undefined
      const f = veh ? { vehicleId: veh.id } : {}
      const p = pnl(s, sp.from, sp.to, 'actual', f), months = lastMonths(6)
      const ser = months.map((m) => { const x = pnl(s, m + '-01', lastDay(m) < todayISO() ? lastDay(m) : todayISO(), 'actual', f); return { rev: x.revenue + x.otherIncome, cost: x.direct + x.mgmt + x.interest, profit: x.ebt } })
      const who = veh ? `Xe ${veh.plate} ` : ''
      if (!p.trips && !p.revenue && !p.direct && !ser.some((x) => x.rev || x.cost)) return NONE(tool, `${who}${tool === 'pnl' ? 'Lãi lỗ' : 'Doanh thu'} ${sp.label}`, `chuyến đã giao hoặc chi phí ${sp.label}`)
      const rev = p.revenue + p.otherIncome, cost = p.direct + p.mgmt + p.interest
      if (!p.trips && !rev && !cost) { const name = tool === 'pnl' ? 'Lãi lỗ' : 'Doanh thu'; return { tool, title: `${who}${name} ${sp.label}`, say: `${who}Chưa có dữ liệu ${sp.label} (chưa có chuyến đã giao hay chi phí). Biểu đồ bên dưới là 6 tháng gần đây.`, empty: true, chart: { kind: 'bar', labels: months.map(mLabel), series: [{ name: 'Doanh thu', data: ser.map((x) => x.rev), color: '#1d6ff2' }, { name: 'Chi phí', data: ser.map((x) => x.cost), color: '#f59e0b' }, { name: 'Lãi/lỗ', data: ser.map((x) => x.profit), color: '#16a34a' }], unit: 'vnd' } } }
      if (tool === 'revenue') return { tool, title: `${who}Doanh thu ${sp.label}`, say: `${who}Doanh thu ${sp.label} là ${tr(rev)}, từ ${p.trips} chuyến đã giao, ${num(p.km)} ki lô mét.`,
        kpis: [{ label: 'Doanh thu', value: tr(rev), tone: 'ok' }, { label: 'Số chuyến', value: num(p.trips) }, { label: 'Doanh thu/chuyến', value: p.trips ? tr(rev / p.trips) : '—' }],
        chart: { kind: 'line', labels: months.map(mLabel), series: [{ name: 'Doanh thu', data: ser.map((x) => x.rev), color: '#1d6ff2' }], unit: 'vnd' }, link: { to: '/owner/bao-cao', label: 'Mở Kết quả kinh doanh' } }
      return { tool, title: `${who}Lãi lỗ ${sp.label}`, say: `${who}${sp.label[0].toUpperCase() + sp.label.slice(1)} ${p.ebt >= 0 ? 'lãi' : 'lỗ'} ${tr(Math.abs(p.ebt))}. Doanh thu ${tr(rev)}, chi phí ${tr(cost)}, biên lãi gộp ${num(rev ? (p.gross / rev) * 100 : 0, 1)} phần trăm.`,
        kpis: [{ label: 'Doanh thu', value: tr(rev) }, { label: 'Chi phí', value: tr(cost) }, { label: p.ebt >= 0 ? 'Lãi' : 'Lỗ', value: tr(Math.abs(p.ebt)), tone: p.ebt >= 0 ? 'ok' : 'bad' }, { label: 'Biên lãi gộp', value: `${num(rev ? (p.gross / rev) * 100 : 0, 1)}%`, tone: p.gross >= 0 ? 'ok' : 'bad' }],
        chart: { kind: 'bar', labels: months.map(mLabel), series: [{ name: 'Doanh thu', data: ser.map((x) => x.rev), color: '#1d6ff2' }, { name: 'Chi phí', data: ser.map((x) => x.cost), color: '#f59e0b' }, { name: 'Lãi/lỗ', data: ser.map((x) => x.profit), color: '#16a34a' }], unit: 'vnd' }, link: { to: '/owner/bao-cao', label: 'Mở Kết quả kinh doanh' } }
    }
    case 'cost': {
      const cs = s.costs.filter((c) => inSpan(c.date, sp)); if (!cs.length) return NONE(tool, `Chi phí ${sp.label}`, `chi phí xe ${sp.label}`)
      const by = (Object.keys(COST_TYPE) as (keyof typeof COST_TYPE)[]).map((k) => ({ k, v: cs.filter((c) => c.type === k).reduce((a, c) => a + c.amount, 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v)
      const total = by.reduce((a, x) => a + x.v, 0)
      return { tool, title: `Chi phí ${sp.label} theo loại`, say: `Chi phí xe ${sp.label} là ${tr(total)}. Nhiều nhất là ${COST_TYPE[by[0].k].toLowerCase()}, ${tr(by[0].v)}, chiếm ${num((by[0].v / total) * 100, 0)} phần trăm.`,
        kpis: [{ label: 'Tổng chi phí', value: tr(total), tone: 'warn' }, ...by.slice(0, 3).map((x) => ({ label: COST_TYPE[x.k], value: tr(x.v), sub: `${num((x.v / total) * 100, 0)}%` }))],
        chart: { kind: 'pie', labels: by.map((x) => COST_TYPE[x.k]), series: [{ name: 'Chi phí', data: by.map((x) => x.v) }], unit: 'vnd' }, link: { to: '/owner/xe/chi-phi', label: 'Mở Chi phí xe' } }
    }
    case 'fuel': {
      const rows = s.vehicles.map((v) => {
        const km = s.trips.filter((t) => t.vehicleId === v.id && t.status !== 'cancelled' && inSpan(t.date, sp)).reduce((a, t) => a + t.distanceKm, 0)
        const fc = s.costs.filter((c) => c.vehicleId === v.id && c.type === 'fuel' && inSpan(c.date, sp)), liters = fc.reduce((a, c) => a + (c.liters ?? 0), 0), money = fc.reduce((a, c) => a + c.amount, 0)
        const l100 = km > 0 && liters > 0 ? (liters / km) * 100 : null
        return { v, km, liters, money, l100, over: l100 != null && v.fuelNormL100 ? ((l100 - v.fuelNormL100) / v.fuelNormL100) * 100 : null }
      }).filter((r) => r.l100 != null).sort((a, b) => (b.over ?? 0) - (a.over ?? 0))
      if (!rows.length) return NONE(tool, `Nhiên liệu ${sp.label}`, `đổ dầu (có số lít) và km chạy ${sp.label}`)
      const top = rows[0], bad = rows.filter((r) => (r.over ?? 0) > 5)
      return { tool, title: `Nhiên liệu so với định mức – ${sp.label}`, say: `${bad.length ? `Có ${bad.length} xe vượt định mức trên 5 phần trăm. Tốn nhất là xe ${top.v.plate}, ${num(top.l100!, 1)} lít trên 100 ki lô mét, định mức ${num(top.v.fuelNormL100, 1)}, vượt ${num(top.over!, 0)} phần trăm.` : `Chưa xe nào vượt định mức quá 5 phần trăm ${sp.label}.`}`,
        kpis: [{ label: 'Tiền dầu', value: tr(rows.reduce((a, r) => a + r.money, 0)) }, { label: 'Số lít', value: num(rows.reduce((a, r) => a + r.liters, 0)) }, { label: 'Xe vượt định mức', value: String(bad.length), tone: bad.length ? 'bad' : 'ok' }],
        chart: { kind: 'bar', labels: rows.slice(0, 8).map((r) => r.v.plate), series: [{ name: 'Thực tế (L/100km)', data: rows.slice(0, 8).map((r) => +r.l100!.toFixed(1)), color: '#ef4444' }, { name: 'Định mức', data: rows.slice(0, 8).map((r) => r.v.fuelNormL100 || 0), color: '#94a3b8' }], unit: 'l100' },
        table: { head: ['Xe', 'Km', 'Lít', 'L/100km', 'Định mức', 'Lệch'], rows: rows.slice(0, 8).map((r) => [r.v.plate, num(r.km), num(r.liters), num(r.l100!, 1), num(r.v.fuelNormL100, 1), r.over == null ? '—' : `${r.over > 0 ? '+' : ''}${num(r.over, 0)}%`]) }, link: { to: '/owner/xe/nhien-lieu', label: 'Mở Kiểm soát dầu' } }
    }
    case 'trips': {
      const ts = s.trips.filter((t) => inSpan(t.date, sp)); if (!ts.length) return NONE(tool, `Chuyến ${sp.label}`, `chuyến ${sp.label}`)
      const st = (k: string) => ts.filter((t) => t.status === k).length, del = ts.filter((t) => t.status === 'delivered')
      const timed = del.filter((t) => t.completedAt && t.etaAt), onTime = timed.filter((t) => { const eta = /^\d{2}:\d{2}$/.test(t.etaAt) ? new Date(`${t.date}T${t.etaAt}:00`).getTime() : new Date(t.etaAt).getTime(); return isFinite(eta) && t.completedAt! <= eta + 15 * 60e3 })
      const days = Array.from(new Set(ts.map((t) => t.date))).sort().slice(-14)
      return { tool, title: `Chuyến ${sp.label}`, say: `${sp.label[0].toUpperCase() + sp.label.slice(1)} có ${ts.length} chuyến: ${st('delivered')} đã giao, ${st('running')} đang chạy, ${st('pending')} chờ, ${st('cancelled')} huỷ.${timed.length ? ` Đúng giờ ${num((onTime.length / timed.length) * 100, 0)} phần trăm.` : ''}`,
        kpis: [{ label: 'Tổng chuyến', value: num(ts.length) }, { label: 'Đã giao', value: num(st('delivered')), tone: 'ok' }, { label: 'Đang chạy', value: num(st('running')) }, { label: 'Đúng giờ', value: timed.length ? `${num((onTime.length / timed.length) * 100, 0)}%` : 'chưa có dữ liệu', tone: timed.length ? (onTime.length / timed.length >= 0.9 ? 'ok' : 'warn') : 'muted', sub: timed.length ? `${onTime.length}/${timed.length} chuyến có giờ giao` : undefined }],
        chart: { kind: 'bar', labels: days.map((d) => `${+d.slice(8)}/${+d.slice(5, 7)}`), series: [{ name: 'Số chuyến', data: days.map((d) => ts.filter((t) => t.date === d).length), color: '#1d6ff2' }], unit: 'num' }, link: { to: '/owner/dieu-khien/chuyen', label: 'Mở Điều xe & chuyến' } }
    }
    case 'vehicles': {
      const rows = s.vehicles.map((v) => { const p = pnl(s, sp.from, sp.to, 'actual', { vehicleId: v.id }); return { v, p } }).filter((r) => r.p.trips > 0).sort((a, b) => b.p.gross - a.p.gross)
      if (!rows.length) return NONE(tool, `Xếp hạng xe ${sp.label}`, `chuyến đã giao ${sp.label}`)
      const best = rows[0], worst = rows[rows.length - 1]
      return { tool, title: `Lãi gộp theo xe – ${sp.label}`, say: `Xe lãi nhiều nhất ${sp.label} là ${best.v.plate}, ${tr(best.p.gross)}.${rows.length > 1 ? ` Thấp nhất là ${worst.v.plate}, ${worst.p.gross >= 0 ? 'lãi' : 'lỗ'} ${tr(Math.abs(worst.p.gross))}.` : ''}`,
        chart: { kind: 'hbar', labels: rows.slice(0, 10).map((r) => r.v.plate), series: [{ name: 'Lãi gộp', data: rows.slice(0, 10).map((r) => r.p.gross) }], unit: 'vnd' },
        table: { head: ['Xe', 'Chuyến', 'Doanh thu', 'Chi phí', 'Lãi gộp'], rows: rows.slice(0, 10).map((r) => [r.v.plate, r.p.trips, tr(r.p.revenue), tr(r.p.direct), tr(r.p.gross)]) }, link: { to: '/owner/bao-cao', label: 'Mở báo cáo theo xe' } }
    }
    case 'drivers': {
      const rows = s.drivers.map((d) => { const ts = s.trips.filter((t) => t.driverId === d.id && t.status === 'delivered' && inSpan(t.date, sp)); return { d, n: ts.length, rev: ts.reduce((a, t) => a + t.revenue, 0), km: ts.reduce((a, t) => a + t.distanceKm, 0) } }).filter((r) => r.n > 0).sort((a, b) => b.n - a.n || b.rev - a.rev)
      if (!rows.length) return NONE(tool, `Lái xe ${sp.label}`, `chuyến đã giao ${sp.label}`)
      return { tool, title: `Lái xe chạy nhiều nhất – ${sp.label}`, say: `Chạy nhiều nhất ${sp.label} là ${rows[0].d.name}, ${rows[0].n} chuyến, doanh thu ${tr(rows[0].rev)}.`,
        chart: { kind: 'hbar', labels: rows.slice(0, 10).map((r) => r.d.name), series: [{ name: 'Số chuyến', data: rows.slice(0, 10).map((r) => r.n), color: '#7c3aed' }], unit: 'num' },
        table: { head: ['Lái xe', 'Chuyến', 'Km', 'Doanh thu'], rows: rows.slice(0, 10).map((r) => [r.d.name, r.n, num(r.km), tr(r.rev)]) } }
    }
    case 'debts': {
      const ds = debts(s, sp.from < todayISO() ? sp.from : todayISO(), todayISO()).filter((d) => d.closing > 0).sort((a, b) => b.closing - a.closing)
      if (!ds.length) return NONE(tool, 'Công nợ khách hàng', 'công nợ khách hàng (hoặc khách đã trả hết)')
      const total = ds.reduce((a, d) => a + d.closing, 0), over = ds.reduce((a, d) => a + d.overdue, 0)
      return { tool, title: 'Công nợ khách hàng', say: `Khách đang nợ tổng ${tr(total)}, trong đó quá hạn ${tr(over)}. Nợ nhiều nhất là ${ds[0].c.name}, ${tr(ds[0].closing)}.`,
        kpis: [{ label: 'Tổng phải thu', value: tr(total), tone: 'warn' }, { label: 'Quá hạn', value: tr(over), tone: over > 0 ? 'bad' : 'ok' }, { label: 'Khách còn nợ', value: String(ds.length) }],
        chart: { kind: 'hbar', labels: ds.slice(0, 8).map((d) => d.c.name), series: [{ name: 'Còn nợ', data: ds.slice(0, 8).map((d) => d.closing), color: '#f59e0b' }], unit: 'vnd' },
        table: { head: ['Khách hàng', 'Còn nợ', 'Quá hạn', 'Trễ (ngày)'], rows: ds.slice(0, 8).map((d) => [d.c.name, tr(d.closing), tr(d.overdue), d.maxOverdueDays || '—']) }, link: { to: '/owner/khach-hang/cong-no', label: 'Mở Công nợ' } }
    }
    case 'expiring': {
      const t = todayISO(), rs = reminders(s, 30).map((r) => ({ what: r.title, who: r.plate ?? '', days: r.daysLeft, due: r.due ?? '' }))
      for (const d of s.vehicleDocs) { if (!d.expires) continue; const st = docState(d.expires, t), days = st.days ?? 999; if (st.level === 'bad' || st.level === 'warn') rs.push({ what: DOC_KIND[d.kind], who: s.vehicles.find((v) => v.id === d.vehicleId)?.plate ?? '', days, due: d.expires }) }
      rs.sort((a, b) => a.days - b.days)
      if (!rs.length) return { tool, title: 'Giấy tờ & bảo dưỡng', say: 'Trong 30 ngày tới chưa có giấy tờ, đăng kiểm, bảo hiểm hay bảo dưỡng nào đến hạn.', kpis: [{ label: 'Sắp đến hạn', value: '0', tone: 'ok' }] }
      const late = rs.filter((r) => r.days < 0).length, soon = rs.filter((r) => r.days >= 0 && r.days <= 7).length
      return { tool, title: 'Giấy tờ & bảo dưỡng sắp hết hạn (30 ngày)', say: `Có ${rs.length} mục cần làm trong 30 ngày tới${late ? `, ${late} mục đã quá hạn` : ''}. Gấp nhất: ${rs[0].what} ${rs[0].who}, ${rs[0].days < 0 ? `quá hạn ${-rs[0].days} ngày` : `còn ${rs[0].days} ngày`}.`,
        kpis: [{ label: 'Đã quá hạn', value: String(late), tone: late ? 'bad' : 'ok' }, { label: 'Trong 7 ngày', value: String(soon), tone: soon ? 'warn' : 'ok' }, { label: 'Trong 30 ngày', value: String(rs.length) }],
        table: { head: ['Việc', 'Xe/Người', 'Còn'], rows: rs.slice(0, 10).map((r) => [r.what, r.who, r.days < 0 ? `quá ${-r.days} ngày` : `${r.days} ngày`]) }, link: { to: '/owner/dieu-khien/canh-bao', label: 'Mở Cảnh báo & nhắc việc' } }
    }
    case 'safety': {
      const m = period.startsWith('m:') ? period.slice(2) : period === 'lastMonth' ? sp.from.slice(0, 7) : todayISO().slice(0, 7)
      const rows = s.drivers.map((d) => ({ d, r: scoreDriver(s, d.id, m) })).filter((x) => x.r.score != null).sort((a, b) => (b.r.score ?? 0) - (a.r.score ?? 0))
      if (!rows.length) return NONE(tool, `Điểm lái an toàn tháng ${+m.slice(5)}`, `chấm điểm lái xe tháng ${+m.slice(5)} (cần có chuyến đã giao)`)
      const avg = rows.reduce((a, x) => a + (x.r.score ?? 0), 0) / rows.length, low = rows.filter((x) => (x.r.score ?? 0) < 70)
      return { tool, title: `Điểm lái an toàn tháng ${+m.slice(5)}/${m.slice(0, 4)}`, say: `Điểm trung bình ${num(avg, 0)} trên 100. Cao nhất ${rows[0].d.name} ${num(rows[0].r.score ?? 0, 0)} điểm.${low.length ? ` Có ${low.length} lái xe dưới 70 điểm cần nhắc nhở.` : ''}`,
        kpis: [{ label: 'Điểm trung bình', value: num(avg, 0), tone: avg >= 80 ? 'ok' : avg >= 70 ? 'warn' : 'bad' }, { label: 'Dưới 70 điểm', value: String(low.length), tone: low.length ? 'bad' : 'ok' }, { label: 'Được chấm', value: String(rows.length) }],
        chart: { kind: 'hbar', labels: rows.slice(0, 10).map((x) => x.d.name), series: [{ name: 'Điểm', data: rows.slice(0, 10).map((x) => Math.round(x.r.score ?? 0)), color: '#16a34a' }], unit: 'num' }, link: { to: '/owner/lai-xe', label: 'Mở Lái xe: công, lương' } }
    }
    case 'hours': {
      const from = new Date(sp.from + 'T00:00:00').getTime(), to = new Date(sp.to + 'T23:59:59').getTime()
      if (!s.driveLogs.some((l) => l.start < to && (l.end ?? Date.now()) > from)) return NONE(tool, `Giờ lái ${sp.label}`, `nhật ký giờ lái ${sp.label}`)
      const rows = s.drivers.map((d) => ({ d, v: violations(s.driveLogs, d.id, from, to) })).filter((x) => x.v.length).sort((a, b) => b.v.length - a.v.length)
      if (!rows.length) return { tool, title: `Giờ lái ${sp.label}`, say: `${sp.label[0].toUpperCase() + sp.label.slice(1)} không có lái xe nào vi phạm giờ lái (liên tục quá 4 giờ, quá 10 giờ một ngày hay 48 giờ một tuần).`, kpis: [{ label: 'Vi phạm', value: '0', tone: 'ok' }] }
      const n = rows.reduce((a, x) => a + x.v.length, 0)
      return { tool, title: `Vi phạm giờ lái – ${sp.label}`, say: `Có ${n} lần vi phạm giờ lái của ${rows.length} lái xe. Nhiều nhất là ${rows[0].d.name}, ${rows[0].v.length} lần.`,
        kpis: [{ label: 'Lần vi phạm', value: String(n), tone: 'bad' }, { label: 'Lái xe vi phạm', value: String(rows.length), tone: 'warn' }],
        table: { head: ['Lái xe', 'Số lần', 'Gần nhất'], rows: rows.slice(0, 10).map((x) => [x.d.name, x.v.length, x.v[x.v.length - 1].label]) }, link: { to: '/owner/lai-xe', label: 'Mở giờ lái' } }
    }
    case 'anomaly': {
      const a = anomalies(s); if (!a.length) return { tool, title: 'Chi phí bất thường', say: 'Chưa phát hiện khoản chi phí nào bất thường trong 3 tuần gần đây.', kpis: [{ label: 'Bất thường', value: '0', tone: 'ok' }] }
      return { tool, title: 'Chi phí bất thường (3 tuần)', say: `Phát hiện ${a.length} khoản đáng chú ý. ${a[0].title}.`, kpis: [{ label: 'Khoản cần xem', value: String(a.length), tone: 'bad' }], table: { head: ['Nội dung', 'Chi tiết'], rows: a.slice(0, 8).map((x) => [x.title, x.detail]) } }
    }
    case 'where': {
      const pk = (x: string) => x.replace(/[-.\s]/g, '').toUpperCase()
      const veh = opt.plate ? s.vehicles.find((v) => pk(v.plate).endsWith(pk(opt.plate!))) : undefined
      if (opt.plate && !veh) return { tool, title: TOOL_LABEL[tool], say: `Không tìm thấy xe ${opt.plate} trong đội.`, empty: true }
      const run = s.trips.filter((t) => t.status === 'running' && (!veh || t.vehicleId === veh.id))
      const list = veh ? [veh] : s.vehicles.filter((v) => run.some((t) => t.vehicleId === v.id) || liveCache.live[v.id])
      if (!list.length) return { tool, title: TOOL_LABEL[tool], say: 'Hiện chưa có xe nào đang chạy chuyến hoặc gửi vị trí.', empty: true, link: { to: '/owner/dieu-khien/ban-do', label: 'Mở Bản đồ xe' } }
      const now = Date.now(), hm = (ms: number) => new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
      const rows = list.map((v) => {
        const t = run.find((x) => x.vehicleId === v.id), L = liveCache.live[v.id], fresh = L && now - L.at < LIVE_FRESH
        const e = L && t?.destLat != null && t.destLng != null ? etaOf(L, { lat: t.destLat, lng: t.destLng }, L.avg30) : undefined
        return { v, t, L, fresh, e, pos: L ? `${agoText(L.at, now)}${fresh ? '' : ' (mất tín hiệu)'} · ${Math.round(L.speed || 0)} km/h` : 'chưa có GPS', eta: t?.arrivedAt ? 'đã đến nơi' : e ? `còn ~${num(e.km, 1)} km · ~${hm(e.at)}` : t ? (t.etaAt ? `dự kiến ${t.etaAt} (theo lịch)` : '—') : '—' }
      })
      const one = rows[0], say = veh
        ? `Xe ${one.v.plate}${one.t ? ` đang chạy chuyến ${one.t.orderNo ?? one.t.code} (${one.t.from} → ${one.t.to})` : ' không chạy chuyến nào'}. ${one.L ? `Vị trí cập nhật ${agoText(one.L.at, now)}${one.fresh ? '' : ', đang mất tín hiệu'}.` : 'Chưa có vị trí GPS.'}${one.e && !one.t?.arrivedAt ? ` Còn khoảng ${num(one.e.km, 1)} km, dự kiến đến lúc ${hm(one.e.at)}.` : one.t?.arrivedAt ? ' Xe đã đến điểm giao.' : ''}`
        : `Có ${run.length} chuyến đang chạy, ${rows.filter((r) => r.fresh).length}/${rows.length} xe có vị trí mới.` + (rows.find((r) => r.e) ? ` Gần đến nhất: ${(() => { const r = rows.filter((x) => x.e && !x.t?.arrivedAt).sort((a, b) => a.e!.km - b.e!.km)[0]; return r ? `${r.v.plate} còn ~${num(r.e!.km, 1)} km, đến ~${hm(r.e!.at)}` : 'các xe đều đã đến nơi' })()}.` : '')
      return { tool, title: veh ? `Xe ${veh.plate} đang ở đâu` : 'Vị trí xe & giờ đến', say,
        kpis: [{ label: 'Đang chạy', value: String(run.length), tone: 'ok' }, { label: 'Có vị trí mới', value: String(rows.filter((r) => r.fresh).length) }, { label: 'Mất tín hiệu', value: String(rows.filter((r) => r.L && !r.fresh).length), tone: rows.some((r) => r.L && !r.fresh) ? 'warn' : 'ok' }],
        table: { head: ['Xe', 'Chuyến', 'Vị trí', 'Giờ đến'], rows: rows.slice(0, 10).map((r) => [r.v.plate, r.t ? `${r.t.orderNo ?? r.t.code} → ${r.t.to}` : '—', r.pos, r.eta]) },
        link: { to: veh ? `/owner/dieu-khien/ban-do?replay=${veh.id}` : '/owner/dieu-khien/ban-do', label: veh ? 'Xem hành trình hôm nay' : 'Mở Bản đồ xe' } }
    }
    case 'maint': {
      const pk = (x: string) => x.replace(/[-.\s]/g, '').toUpperCase()
      const vs = opt.plate ? s.vehicles.filter((v) => pk(v.plate).endsWith(pk(opt.plate!))) : s.vehicles
      const items = vs.flatMap((v) => { const o = estOdo(v); return planOf(v).map((m) => ({ v, m, o, left: m.dueKm - o })) }).sort((a, b) => a.left - b.left)
      if (!items.length) return { tool, title: TOOL_LABEL[tool], say: 'Chưa đặt mốc bảo dưỡng theo km cho xe nào. Vào Xe › Bảo dưỡng & lốp theo km để đặt chu kỳ.', empty: true, link: { to: '/owner/xe/theo-km', label: 'Đặt chu kỳ bảo dưỡng' } }
      const over = items.filter((x) => x.left <= 0), soon = items.filter((x) => x.left > 0 && x.left <= 1000)
      const f = (x: typeof items[number]) => `${x.v.plate} ${x.m.label.toLowerCase()} ${x.left <= 0 ? `quá ${num(-x.left)} km` : `còn ${num(x.left)} km`}`
      return { tool, title: 'Bảo dưỡng & lốp theo km', say: over.length + soon.length ? `${over.length} hạng mục đã quá hạn, ${soon.length} hạng mục còn dưới 1.000 km. ${[...over, ...soon].slice(0, 3).map(f).join('; ')}.` : `Chưa hạng mục nào đến hạn. Gần nhất: ${f(items[0])}.`,
        kpis: [{ label: 'Quá hạn', value: String(over.length), tone: over.length ? 'bad' : 'ok' }, { label: 'Dưới 1.000 km', value: String(soon.length), tone: soon.length ? 'warn' : 'ok' }, { label: 'Đang theo dõi', value: String(items.length) }],
        table: { head: ['Xe', 'Hạng mục', 'Odo ước tính', 'Còn lại'], rows: items.slice(0, 10).map((x) => [x.v.plate, x.m.label, `${num(x.o)} km`, x.left <= 0 ? `quá ${num(-x.left)} km` : `${num(x.left)} km`]) },
        link: { to: '/owner/xe/theo-km', label: 'Mở Bảo dưỡng theo km' } }
    }
    case 'dispatch': {
      const day = opt.day || (period === 'today' ? todayISO() : todayISO()), label = day === todayISO() ? 'hôm nay' : day === addDays(todayISO(), 1) ? 'ngày mai' : day.split('-').reverse().join('/')
      const ts = s.trips.filter((t) => t.date === day && t.status !== 'cancelled'), busy = new Set(ts.map((t) => t.vehicleId).filter(Boolean))
      const free = s.vehicles.filter((v) => !busy.has(v.id) && v.status !== 'maintenance' as never), nov = ts.filter((t) => !t.vehicleId)
      const bad = ts.filter((t) => t.vehicleId).map((t) => ({ t, w: conflicts(s, t, t.vehicleId, t.driverId, day).filter((x) => x.level === 'bad') })).filter((x) => x.w.length)
      const plate = (id: string) => s.vehicles.find((v) => v.id === id)?.plate ?? '—', dn = (id?: string) => s.drivers.find((d) => d.id === id)?.name ?? '—'
      return { tool, title: `Lịch điều xe ${label}`, say: `${label[0].toUpperCase() + label.slice(1)} có ${ts.length} chuyến${nov.length ? `, ${nov.length} chuyến chưa gán xe` : ''}. ${free.length ? `Xe còn trống: ${free.slice(0, 5).map((v) => v.plate).join(', ')}${free.length > 5 ? ` và ${free.length - 5} xe khác` : ''}.` : 'Không còn xe trống.'}${bad.length ? ` Cảnh báo: ${bad[0].w[0].text}.` : ''}`,
        kpis: [{ label: 'Chuyến', value: String(ts.length) }, { label: 'Xe trống', value: String(free.length), tone: free.length ? 'ok' : 'warn' }, { label: 'Chưa gán xe', value: String(nov.length), tone: nov.length ? 'warn' : 'ok' }, { label: 'Xung đột', value: String(bad.length), tone: bad.length ? 'bad' : 'ok' }],
        table: { head: ['Giờ', 'Chuyến', 'Xe', 'Lái xe'], rows: ts.sort((a, b) => (a.departAt || '').localeCompare(b.departAt || '')).slice(0, 10).map((t) => [`${t.departAt || '?'}–${t.etaAt || '?'}`, `${t.orderNo ?? t.code} ${t.from} → ${t.to}`, t.vehicleId ? plate(t.vehicleId) : 'chưa gán', dn(t.driverId)]) },
        link: { to: `/owner/dieu-khien/dieu-xe?day=${day}`, label: 'Mở Bảng điều xe' } }
    }
    case 'brief': {
      const t = todayISO(), ts = s.trips.filter((x) => x.date === t && x.status !== 'cancelled'), c = (k: string) => ts.filter((x) => x.status === k).length
      const inc = s.incidents.filter((x) => x.status !== 'resolved'), al = allAlerts(s).open.filter((a) => a.level === 'urgent' || a.level === 'high')
      const due = s.vehicles.flatMap((v) => { const o = estOdo(v); return planOf(v).filter((m) => m.dueKm - o <= 500) })
      const money = can(s.tenant, user, 'm:bao-cao'), rev = ts.filter((x) => x.status === 'delivered').reduce((a, x) => a + (x.revenue || 0), 0)
      return { tool, title: 'Tóm tắt hôm nay', say: `Hôm nay ${ts.length} chuyến: ${c('delivered')} đã giao, ${c('running')} đang chạy, ${c('pending')} chờ chạy.${money ? ` Doanh thu chuyến đã giao ${tr(rev)}.` : ''} ${inc.length ? `${inc.length} sự cố chưa xử lý xong.` : 'Không có sự cố mở.'} ${al.length ? `${al.length} việc cần xử lý gấp, đầu tiên: ${al[0].title}.` : 'Không có cảnh báo gấp.'}${due.length ? ` ${due.length} hạng mục bảo dưỡng theo km sắp đến hạn.` : ''}`,
        kpis: [{ label: 'Chuyến hôm nay', value: String(ts.length) }, { label: 'Đã giao', value: String(c('delivered')), tone: 'ok' }, { label: 'Sự cố mở', value: String(inc.length), tone: inc.length ? 'bad' : 'ok' }, { label: 'Việc gấp', value: String(al.length), tone: al.length ? 'warn' : 'ok' }, ...(money ? [{ label: 'Doanh thu đã giao', value: tr(rev) }] : [])],
        table: al.length ? { head: ['Việc cần xử lý', 'Chi tiết'], rows: al.slice(0, 6).map((a) => [a.title, a.detail]) } : undefined,
        link: { to: '/owner', label: 'Mở Tổng quan' } }
    }
    case 'status': {
      const c = (k: string) => s.vehicles.filter((v) => v.status === k).length
      if (!s.vehicles.length) return NONE(tool, 'Tình trạng xe', 'xe trong đội')
      return { tool, title: 'Tình trạng đội xe', say: `Đội có ${s.vehicles.length} xe: ${c('running')} đang chạy, ${c('stopped')} đang dừng, ${c('warning')} cần chú ý, ${c('offline')} mất tín hiệu.`,
        kpis: [{ label: 'Đang chạy', value: String(c('running')), tone: 'ok' }, { label: 'Đang dừng', value: String(c('stopped')) }, { label: 'Cần chú ý', value: String(c('warning')), tone: c('warning') ? 'warn' : 'ok' }, { label: 'Mất tín hiệu', value: String(c('offline')), tone: c('offline') ? 'bad' : 'muted' }],
        chart: { kind: 'pie', labels: ['Đang chạy', 'Đang dừng', 'Cần chú ý', 'Mất tín hiệu'], series: [{ name: 'Xe', data: [c('running'), c('stopped'), c('warning'), c('offline')] }], unit: 'num' }, link: { to: '/owner/dieu-khien/ban-do', label: 'Mở Bản đồ xe' } }
    }
  }
}
export const fmtVal = (v: number, u?: Chart['unit']) => u === 'vnd' ? trieu(v) : u === 'pct' ? `${num(v, 0)}%` : u === 'l100' ? num(v, 1) : u === 'h' ? `${num(v, 1)}g` : num(v)
export { vnd }
