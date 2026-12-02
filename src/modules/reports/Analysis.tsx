// Báo cáo phân tích (tính trực tiếp từ dữ liệu, cập nhật theo thời gian thực):
// Phân tích hoạt động (PHAN_TICH) · Xếp hạng & đề xuất (DE_XUAT) · Phân tích giá dầu (PT_GIA_DAU).
import { useMemo, type ReactNode } from 'react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, ExportBtn, exportXlsx, pct, RangePicker, Toolbar, useRange } from '../../ui/ops'
import { Card } from '../../ui/owner'
import { num, todayISO, viDate } from '../../core/format'
import type { Scoped } from '../../core/store'
import { analysis, fuelAnalysis, type XlData } from './xl'
import { Note } from '../hubs/ui'

const data = (s: Scoped): XlData => ({ trips: s.trips, costs: s.costs, etcTxns: s.etcTxns, customers: s.customers, vouchers: s.vouchers, routes: s.routes, vehicles: s.vehicles, drivers: s.drivers, fuelPrices: s.fuelPrices, params: s.tenant.params ?? {} })
const n0 = (v: number) => (isFinite(v) ? num(v) : '—'), n1 = (v: number) => (isFinite(v) ? num(v, 1) : '—'), p1 = (v: number) => (isFinite(v) ? pct(v) : '—')
const tons = (kg: number) => num(kg / 1000, 1)
const Sec = ({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) => <section className="space-y-2"><div className="flex flex-wrap items-center gap-2"><h3 className="text-base font-bold text-ink">{title}</h3><div className="ml-auto">{right}</div></div>{children}</section>
const CLS: Record<string, string> = { VIP: 'pill-ok', 'Tiềm năng': 'pill-info', 'Thường': 'pill-mute', 'Rủi ro nợ': 'pill-bad', 'Ngừng mua': 'pill-warn', 'Chưa phát sinh': 'pill-mute', 'Tốt – ưu tiên': 'pill-ok', 'Đạt': 'pill-info', 'Lãi thấp – tăng giá': 'pill-bad', 'Ít chuyến': 'pill-mute' }
const Pill = ({ v }: { v: string }) => (v ? <span className={`pill ${CLS[v] ?? 'pill-mute'}`}>{v}</span> : null)
const Kpis = ({ items }: { items: [string, string, string?][] }) => <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2">{items.map(([l, v, sub]) => <div key={l} className="card p-3 min-w-0"><div className="text-xs text-muted">{l}</div><div className="text-lg font-bold text-ink truncate">{v}</div>{sub && <div className="text-xs text-muted">{sub}</div>}</div>)}</div>

function useYearRange() { const r = useRange('y'); return r }

// ================= PHÂN TÍCH HOẠT ĐỘNG =================
export function OpsAnalysis() {
  const { s } = useOwnerCtx(), r = useYearRange()
  const a = useMemo(() => analysis(data(s), r.from, r.to, todayISO()), [s, r.from, r.to])
  const A = a.all
  const xlsx = () => void exportXlsx(`Phan-tich_${r.from}_${r.to}`, [
    { name: 'Theo tháng', rows: [['Tháng', 'Số chuyến', 'Tấn', 'Doanh thu', 'Giá vốn', 'Lợi nhuận', 'Tỷ suất'], ...a.byMonth.map((m) => [m.m, m.n, m.kg / 1000, Math.round(m.rev), Math.round(m.cost), Math.round(m.gross), isFinite(m.margin) ? +m.margin.toFixed(4) : ''])] },
    { name: 'Theo xe', rows: [['Xe', 'Lái xe', 'Chuyến', 'Tấn', 'Km tuyến', 'Doanh thu', 'Giá vốn ĐM', 'LN định mức', 'Lít thực đổ', 'L/100km', 'Tiền dầu', 'ETC', 'LN thực tế', 'LN/km'], ...a.veh.map((x) => [x.v.plate, x.driver, x.n, x.kg / 1000, x.km, Math.round(x.rev), Math.round(x.cost), Math.round(x.gross), x.liters, isFinite(x.l100) ? +x.l100.toFixed(2) : '', Math.round(x.fuelAmt), Math.round(x.etc), Math.round(x.act), isFinite(x.actPerKm) ? Math.round(x.actPerKm) : ''])] },
    { name: 'Theo khách', rows: [['Khách', 'Nhóm', 'Chuyến', 'Tấn', 'Doanh thu', 'Giá vốn', 'LN', 'Tỷ suất', 'DT BQ/tháng', 'Chuyến gần nhất', 'Phân loại'], ...a.cus.filter((x) => x.n || x.last).map((x) => [x.c.name, x.c.group ?? '', x.n, x.kg / 1000, Math.round(x.rev), Math.round(x.cost), Math.round(x.gross), isFinite(x.margin) ? +x.margin.toFixed(4) : '', Math.round(x.avg), x.last, x.cls])] },
    { name: 'Tuổi nợ', rows: [['Khách', 'Hạn TT', 'Nợ đầu kỳ', 'Phát sinh', 'Đã thu', 'Còn nợ', '0-30', '31-45', '46-60', '61-90', '>90', 'Quá hạn', 'Đánh giá'], ...a.aging.filter((x) => x.open || x.arising || x.paid).map((x) => [x.c.name, x.days, x.open, Math.round(x.arising), x.paid, Math.round(x.bal), ...x.buckets.map(Math.round), Math.round(x.overdue), x.action])] },
    { name: 'Theo tuyến', rows: [['Tuyến', 'Km', 'Chuyến', 'Tấn', 'Doanh thu', 'Giá vốn', 'LN', 'Tỷ suất', 'LN/chuyến', 'Giá BQ đ/kg', 'Giá đang bán đ/kg', 'Giá tối thiểu đ/kg', 'Đánh giá'], ...a.routes.filter((x) => x.n).map((x) => [x.label, x.r.km, x.n, x.kg / 1000, Math.round(x.rev), Math.round(x.cost), Math.round(x.gross), +x.margin.toFixed(4), Math.round(x.perTrip), +x.avgKg.toFixed(1), isFinite(x.sellKg) ? x.sellKg : '', isFinite(x.minKg) ? x.minKg : '', x.evalTxt])] },
  ])
  const ag = a.aging.filter((x) => x.open || x.arising || x.paid).sort((p, q) => q.bal - p.bal), agS = (i: number) => ag.reduce((t, x) => t + x.buckets[i], 0)
  return (
    <div className="space-y-5" data-testid="phan-tich">
      <Toolbar><RangePicker from={r.from} to={r.to} on={r.set} /><div className="ml-auto"><ExportBtn onClick={xlsx} /></div></Toolbar>
      <Note>Giá vốn định mức = km × hệ số chạy rỗng {num(a.cfg.emptyFactor, 2)} × {num(a.cfg.norm, 3)} lít/km × giá dầu ngày chạy + lương chuyến (chuyến có “giá vốn điều chỉnh” lấy theo số điều chỉnh). Số tháng thực tế: {num(a.months, 1)}. Tuổi nợ tính đến {viDate(a.at)}. Sửa tham số ở Cài đặt › Tham số vận hành.</Note>
      <Sec title="1. Tổng quan kỳ báo cáo"><Kpis items={[['Số chuyến', num(A.n)], ['Sản lượng (tấn)', tons(A.kg)], ['Doanh thu', n0(A.rev)], ['Giá vốn', n0(A.cost)], ['Lợi nhuận gộp', n0(A.gross), `Tỷ suất ${p1(A.margin)}`], ['DT / LN bình quân chuyến', `${n0(A.n ? A.rev / A.n : NaN)}`, `LN ${n0(A.n ? A.gross / A.n : NaN)}`], ['Còn phải thu', n0(a.aging.reduce((t, x) => t + x.bal, 0))], ['Nợ quá hạn', n0(a.aging.reduce((t, x) => t + x.overdue, 0))]]} /></Sec>
      <Sec title={`2. Theo tháng (năm ${r.to.slice(0, 4)})`}><DataTable rows={a.byMonth} foot cols={[
        { h: 'Tháng', r: (m) => <b>T{+m.m.slice(5)}/{m.m.slice(0, 4)}</b>, f: 'Cả năm' }, { h: 'Chuyến', num: true, r: (m) => num(m.n), f: num(a.byMonth.reduce((t, m) => t + m.n, 0)) },
        { h: 'Tấn', num: true, r: (m) => tons(m.kg) }, { h: 'Doanh thu', num: true, r: (m) => n0(m.rev), f: n0(a.byMonth.reduce((t, m) => t + m.rev, 0)) }, { h: 'Giá vốn', num: true, r: (m) => n0(m.cost), f: n0(a.byMonth.reduce((t, m) => t + m.cost, 0)) },
        { h: 'Lợi nhuận', num: true, r: (m) => n0(m.gross), f: n0(a.byMonth.reduce((t, m) => t + m.gross, 0)) }, { h: 'Tỷ suất', num: true, r: (m) => p1(m.margin) }, { h: 'DT/chuyến', num: true, r: (m) => n0(m.n ? m.rev / m.n : NaN) }]} /></Sec>
      <Sec title="3. Theo xe"><DataTable rows={a.veh} foot cols={[
        { h: 'Xe', r: (x) => <b>{x.v.plate}</b>, f: 'Đội xe' }, { h: 'Lái xe chính', r: (x) => x.driver || '—' }, { h: 'Chuyến', num: true, r: (x) => num(x.n), f: num(A.n) }, { h: 'Tấn', num: true, r: (x) => tons(x.kg) }, { h: 'Km tuyến', num: true, r: (x) => num(x.km) },
        { h: 'Doanh thu', num: true, r: (x) => n0(x.rev), f: n0(a.veh.reduce((t, x) => t + x.rev, 0)) }, { h: 'Giá vốn ĐM', num: true, r: (x) => n0(x.cost) }, { h: 'LN định mức', num: true, r: (x) => n0(x.gross), f: n0(a.veh.reduce((t, x) => t + x.gross, 0)) }, { h: 'Tỷ suất', num: true, r: (x) => p1(x.margin) },
        { h: 'Lít thực đổ', num: true, r: (x) => n0(x.liters) }, { h: 'L/100km (odo)', num: true, r: (x) => <span className={x.l100 > x.norm ? 'pill pill-bad' : ''}>{n1(x.l100)}</span>, f: n1(a.l100All) }, { h: 'Tiền dầu thực tế', num: true, r: (x) => n0(x.fuelAmt), f: n0(a.veh.reduce((t, x) => t + x.fuelAmt, 0)) },
        { h: 'Phí ETC', num: true, r: (x) => n0(x.etc), f: n0(a.veh.reduce((t, x) => t + x.etc, 0)) }, { h: 'LN thực tế', num: true, r: (x) => <b>{n0(x.act)}</b>, f: n0(a.veh.reduce((t, x) => t + x.act, 0)) }, { h: 'LN thực tế/km', num: true, r: (x) => n0(x.actPerKm), f: n0(a.fleetActPerKm) }]} />
        <Note>LN thực tế = doanh thu − lương chuyến − tiền dầu thực đổ − ETC thực tế. L/100km tính theo ODO các lần đổ dầu; tô đỏ khi vượt định mức xe.</Note></Sec>
      <Sec title="4. Theo lái xe (lương chuyến)"><DataTable rows={a.drv} foot cols={[
        { h: 'Lái xe', r: (x) => <b>{x.d.name}</b>, f: 'Cộng' }, { h: 'Chuyến', num: true, r: (x) => num(x.n) }, { h: 'Tấn', num: true, r: (x) => tons(x.kg) }, { h: 'Doanh thu', num: true, r: (x) => n0(x.rev) },
        { h: 'Cước lệnh', num: true, r: (x) => n0(x.orderPay), f: n0(a.drv.reduce((t, x) => t + x.orderPay, 0)) }, { h: 'Cước khoán', num: true, r: (x) => n0(x.fixedPay), f: n0(a.drv.reduce((t, x) => t + x.fixedPay, 0)) }, { h: 'Tổng lương chuyến', num: true, r: (x) => <b>{n0(x.pay)}</b>, f: n0(a.drv.reduce((t, x) => t + x.pay, 0)) }, { h: '% lương/DT', num: true, r: (x) => p1(x.pct) }]} /></Sec>
      <Sec title="5. Theo khách hàng (phân loại VIP / Tiềm năng / Thường / Rủi ro nợ / Ngừng mua)"><DataTable rows={a.cus.filter((x) => x.n || x.last)} cols={[
        { h: 'Khách hàng', r: (x) => <b>{x.c.name}</b> }, { h: 'Nhóm', r: (x) => x.c.group ?? '' }, { h: 'Chuyến', num: true, r: (x) => num(x.n) }, { h: 'Tấn', num: true, r: (x) => tons(x.kg) }, { h: 'Doanh thu', num: true, r: (x) => n0(x.rev) }, { h: 'Giá vốn', num: true, r: (x) => n0(x.cost) },
        { h: 'Lợi nhuận', num: true, r: (x) => n0(x.gross) }, { h: 'Tỷ suất', num: true, r: (x) => p1(x.margin) }, { h: 'Tỷ trọng DT', num: true, r: (x) => p1(x.share) }, { h: 'DT BQ/tháng', num: true, r: (x) => n0(x.avg) }, { h: 'Chuyến gần nhất', r: (x) => viDate(x.last) }, { h: 'Phân loại', r: (x) => <Pill v={x.cls} /> }]} /></Sec>
      <Sec title={`6. Công nợ & tuổi nợ (đến ${viDate(a.at)}; tiền thu trừ vào nợ cũ nhất trước)`}><DataTable rows={ag} foot cols={[
        { h: 'Khách hàng', r: (x) => <b>{x.c.name}</b>, f: 'Tổng' }, { h: 'Hạn TT', num: true, r: (x) => x.days }, { h: 'Nợ đầu kỳ', num: true, r: (x) => n0(x.open), f: n0(ag.reduce((t, x) => t + x.open, 0)) }, { h: 'Phát sinh', num: true, r: (x) => n0(x.arising), f: n0(ag.reduce((t, x) => t + x.arising, 0)) },
        { h: 'Đã thu', num: true, r: (x) => n0(x.paid), f: n0(ag.reduce((t, x) => t + x.paid, 0)) }, { h: 'Còn nợ', num: true, r: (x) => <b>{n0(x.bal)}</b>, f: n0(ag.reduce((t, x) => t + x.bal, 0)) },
        ...['0–30 ngày', '31–45', '46–60', '61–90', '> 90'].map((h, i) => ({ h, num: true, r: (x: typeof ag[number]) => (x.buckets[i] ? n0(x.buckets[i]) : ''), f: n0(agS(i)) })),
        { h: 'Quá hạn TT', num: true, r: (x) => (x.overdue ? n0(x.overdue) : ''), f: n0(ag.reduce((t, x) => t + x.overdue, 0)) }, { h: 'Đánh giá', r: (x) => <span className={x.buckets[3] + x.buckets[4] > 0 ? 'pill pill-bad' : x.overdue > 0 ? 'pill pill-warn' : 'text-muted'}>{x.action}</span> }]} /></Sec>
      <Sec title="7. Theo điểm lấy hàng"><DataTable rows={a.pick} cols={[{ h: 'Điểm lấy hàng', r: (x) => <b>{x.p}</b> }, { h: 'Chuyến', num: true, r: (x) => num(x.n) }, { h: 'Tấn', num: true, r: (x) => tons(x.kg) }, { h: 'Doanh thu', num: true, r: (x) => n0(x.rev) }, { h: 'Giá vốn', num: true, r: (x) => n0(x.cost) }, { h: 'Lợi nhuận', num: true, r: (x) => n0(x.gross) }, { h: 'Tỷ suất', num: true, r: (x) => p1(x.margin) }, { h: 'Tỷ trọng DT', num: true, r: (x) => p1(x.share) }]} /></Sec>
      <Sec title="8. Theo tuyến đường"><DataTable rows={a.routes.filter((x) => x.n).sort((p, q) => q.rev - p.rev)} cols={[
        { h: 'Tuyến', r: (x) => <b className="whitespace-normal inline-block min-w-[220px]">{x.label}</b> }, { h: 'Km', num: true, r: (x) => num(x.r.km) }, { h: 'Chuyến', num: true, r: (x) => num(x.n) }, { h: 'Tấn', num: true, r: (x) => tons(x.kg) }, { h: 'Doanh thu', num: true, r: (x) => n0(x.rev) }, { h: 'Giá vốn', num: true, r: (x) => n0(x.cost) }, { h: 'Lợi nhuận', num: true, r: (x) => n0(x.gross) },
        { h: 'Tỷ suất', num: true, r: (x) => p1(x.margin) }, { h: 'LN/chuyến', num: true, r: (x) => n0(x.perTrip) }, { h: 'Giá BQ (đ/kg)', num: true, r: (x) => n1(x.avgKg) }, { h: 'Giá đang bán (đ/kg)', num: true, r: (x) => n1(x.sellKg) }, { h: 'Giá tối thiểu (đ/kg)', num: true, r: (x) => n0(x.minKg) }, { h: 'Đánh giá', r: (x) => <Pill v={x.evalTxt} /> }]} />
        <Note>Giá tối thiểu = giá vốn/chuyến theo bảng giá tuyến ÷ (1 − tỷ suất LN mục tiêu {num(a.cfg.target * 100, 1)}%) ÷ tải chuẩn, làm tròn lên 5 đ/kg. “Lãi thấp” khi tỷ suất &lt; {num(a.cfg.low * 100, 1)}% và đủ {a.cfg.minTrips} chuyến.</Note></Sec>
    </div>
  )
}

// ================= XẾP HẠNG & ĐỀ XUẤT =================
export function Proposals() {
  const { s } = useOwnerCtx(), r = useYearRange()
  const a = useMemo(() => analysis(data(s), r.from, r.to, todayISO()), [s, r.from, r.to])
  const A = a.all, rank = <T,>(rows: T[], name: (x: T) => string, val: (x: T) => number, tot: number, unit: (v: number) => string) => rows.map((x, i) => ({ i: i + 1, name: name(x), v: val(x), share: tot ? val(x) / tot : 0, unit }))
  const Top = ({ title, rows }: { title: string; rows: { i: number; name: string; v: number; share: number; unit: (v: number) => string }[] }) => <DataTable rows={rows} empty="Chưa có dữ liệu" cols={[{ h: '#', r: (x) => x.i }, { h: title, r: (x) => <b className="whitespace-normal inline-block min-w-[160px]">{x.name}</b> }, { h: 'Giá trị', num: true, r: (x) => x.unit(x.v) }, { h: 'Tỷ trọng', num: true, r: (x) => p1(x.share) }]} />
  const big = a.top.cusRev[0], bigG = a.top.cusGross[0], bigV = a.veh[0], debt = a.aging.reduce((t, x) => t + x.bal, 0), over60 = a.aging.reduce((t, x) => t + x.over60, 0)
  const insights = [
    `Kỳ này chạy ${num(A.n)} chuyến, ${num(A.kg / 1000)} tấn; doanh thu ${n0(A.rev)} đ; lợi nhuận gộp ${n0(A.gross)} đ (tỷ suất ${p1(A.margin)}).`,
    big && `Khách lớn nhất: ${big.c.name} chiếm ${p1(big.share)} doanh thu${big.share > 0.5 ? ' → phụ thuộc 1 khách quá lớn, cần phát triển thêm khách ngoài để giảm rủi ro.' : '.'}`,
    bigG && `Khách mang lại lợi nhuận cao nhất: ${bigG.c.name} (${n0(bigG.gross)} đ, tỷ suất ${p1(bigG.margin)}).`,
    bigV && `Xe doanh thu cao nhất: ${bigV.v.plate} (${n0(bigV.rev)} đ, ${num(bigV.n)} chuyến); LN thực tế/km bình quân đội xe ${n0(a.fleetActPerKm)} đ.`,
    `Có ${a.lowCount} tuyến lãi thấp dưới ${num(a.cfg.low * 100)}% (đủ ${a.cfg.minTrips} chuyến trở lên); ${a.goodCount} tuyến đạt LN mục tiêu ${num(a.cfg.target * 100, 1)}%.`,
    `Còn phải thu ${n0(debt)} đ, trong đó nợ trên 60 ngày ${n0(over60)} đ.`,
  ].filter(Boolean) as string[]
  return (
    <div className="space-y-5" data-testid="de-xuat">
      <Toolbar><RangePicker from={r.from} to={r.to} on={r.set} /></Toolbar>
      <Card title="Nhận định tự động"><ul className="list-disc pl-5 space-y-1 text-sm">{insights.map((t) => <li key={t}>{t}</li>)}</ul></Card>
      <Sec title="1. Top 10 khách hàng"><div className="grid xl:grid-cols-3 gap-3"><Top title="Theo doanh thu (đ)" rows={rank(a.top.cusRev, (x) => x.c.name, (x) => x.rev, A.rev, n0)} /><Top title="Theo sản lượng (tấn)" rows={rank(a.top.cusKg, (x) => x.c.name, (x) => x.kg, A.kg, (v) => tons(v))} /><Top title="Theo lợi nhuận (đ)" rows={rank(a.top.cusGross, (x) => x.c.name, (x) => x.gross, A.gross, n0)} /></div></Sec>
      <Sec title="2. Top 10 tuyến đường"><div className="grid xl:grid-cols-3 gap-3"><Top title="Theo doanh thu (đ)" rows={rank(a.top.rtRev, (x) => x.label, (x) => x.rev, A.rev, n0)} /><Top title="Theo sản lượng (tấn)" rows={rank(a.top.rtKg, (x) => x.label, (x) => x.kg, A.kg, (v) => tons(v))} /><Top title="Theo lợi nhuận (đ)" rows={rank(a.top.rtGross, (x) => x.label, (x) => x.gross, A.gross, n0)} /></div></Sec>
      <Sec title="3. Xếp hạng xe (theo doanh thu)"><DataTable rows={a.veh} cols={[
        { h: '#', r: (_x, i) => i + 1 }, { h: 'Xe', r: (x) => <b>{x.v.plate}</b> }, { h: 'Lái xe', r: (x) => x.driver }, { h: 'Chuyến', num: true, r: (x) => num(x.n) }, { h: 'Tấn', num: true, r: (x) => tons(x.kg) }, { h: 'Doanh thu', num: true, r: (x) => n0(x.rev) }, { h: 'LN định mức', num: true, r: (x) => n0(x.gross) }, { h: 'Tỷ suất', num: true, r: (x) => p1(x.margin) },
        { h: 'LN thực tế', num: true, r: (x) => n0(x.act) }, { h: 'LN thực tế/km', num: true, r: (x) => n0(x.actPerKm) }, { h: 'L/100km', num: true, r: (x) => n1(x.l100) }, { h: 'Hạng tấn', num: true, r: (x) => x.rankTons }, { h: 'Hạng LN thực tế', num: true, r: (x) => x.rankAct }, { h: 'Đề xuất', r: (x) => <span className="whitespace-normal inline-block min-w-[240px]">{x.advice}</span> }]} /></Sec>
      <Sec title="4. Đề xuất hành động – 10 khách hàng doanh thu cao nhất"><DataTable rows={a.top.cusRev} cols={[
        { h: '#', r: (_x, i) => i + 1 }, { h: 'Khách hàng', r: (x) => <b>{x.c.name}</b> }, { h: 'Doanh thu', num: true, r: (x) => n0(x.rev) }, { h: 'Tỷ suất LN', num: true, r: (x) => p1(x.margin) }, { h: 'Phân loại', r: (x) => <Pill v={x.cls} /> }, { h: 'Còn nợ', num: true, r: (x) => n0(x.debt) }, { h: 'Nợ > 60 ngày', num: true, r: (x) => (x.over60 ? <b className="text-[var(--bad)]">{n0(x.over60)}</b> : '0') }, { h: 'Đề xuất hành động', r: (x) => <span className="whitespace-normal inline-block min-w-[240px]">{x.action}</span> }]} /></Sec>
      <div className="grid xl:grid-cols-2 gap-4">
        <Sec title={`5. Tuyến cần xem lại giá (tỷ suất thấp nhất, ≥ ${a.cfg.minTrips} chuyến)`}><DataTable rows={a.lowRoutes} cols={[{ h: '#', r: (_x, i) => i + 1 }, { h: 'Tuyến', r: (x) => <b className="whitespace-normal inline-block min-w-[200px]">{x.label}</b> }, { h: 'Chuyến', num: true, r: (x) => x.n }, { h: 'Tỷ suất', num: true, r: (x) => <span className={x.margin < a.cfg.low ? 'pill pill-bad' : ''}>{p1(x.margin)}</span> }, { h: 'Giá BQ (đ/kg)', num: true, r: (x) => n1(x.avgKg) }, { h: 'Giá tối thiểu (đ/kg)', num: true, r: (x) => n0(x.minKg) }]} /></Sec>
        <Sec title="6. Tuyến nên ưu tiên (LN/chuyến cao nhất)"><DataTable rows={a.bestRoutes} cols={[{ h: '#', r: (_x, i) => i + 1 }, { h: 'Tuyến', r: (x) => <b className="whitespace-normal inline-block min-w-[200px]">{x.label}</b> }, { h: 'Chuyến', num: true, r: (x) => x.n }, { h: 'LN/chuyến', num: true, r: (x) => n0(x.perTrip) }, { h: 'Tỷ suất', num: true, r: (x) => p1(x.margin) }, { h: 'Giá BQ (đ/kg)', num: true, r: (x) => n1(x.avgKg) }, { h: 'Doanh thu', num: true, r: (x) => n0(x.rev) }]} /></Sec>
      </div>
    </div>
  )
}

// ================= PHÂN TÍCH GIÁ DẦU =================
export function FuelPriceAnalysis() {
  const { s } = useOwnerCtx(), r = useYearRange()
  const f = useMemo(() => fuelAnalysis(data(s), r.from, r.to), [s, r.from, r.to])
  const Y = f.year, S = f.sens, U = f.sur
  type M = typeof f.M[number]
  const cols = (first: string) => [
    { h: first, r: (m: M) => <b>{m.label}</b> }, { h: 'Lần đổ', num: true, r: (m: M) => num(m.n) }, { h: 'Số lít', num: true, r: (m: M) => n0(m.lit) }, { h: 'Tiền dầu thực tế', num: true, r: (m: M) => n0(m.amt) }, { h: 'Giá BQ (đ/lít)', num: true, r: (m: M) => n0(m.avg) },
    { h: 'Thấp nhất', num: true, r: (m: M) => n0(m.min) }, { h: 'Cao nhất', num: true, r: (m: M) => n0(m.max) }, { h: '± kỳ trước (đ)', num: true, r: (m: M) => n0(m.dPrev) }, { h: '± kỳ trước', num: true, r: (m: M) => p1(m.pPrev) }, { h: '± so kỳ đầu', num: true, r: (m: M) => p1(m.pFirst) },
    { h: 'Dầu trong giá vốn (ĐM)', num: true, r: (m: M) => n0(m.normFuel) }, { h: 'Doanh thu', num: true, r: (m: M) => n0(m.rev) }, { h: 'Dầu / DT', num: true, r: (m: M) => p1(m.ratio) }, { h: 'Tiền dầu tăng do giá', num: true, r: (m: M) => n0(m.extra) }]
  const ins = [
    f.lastM && `Tháng ${f.last.slice(5, 7)}/${f.y}: giá dầu BQ ${n0(f.lastM.avg)} đ/lít${isFinite(f.lastM.pPrev) ? `, ${f.lastM.pPrev >= 0 ? 'tăng' : 'giảm'} ${p1(Math.abs(f.lastM.pPrev))} so tháng trước` : ''}.`,
    f.qi >= 0 && isFinite(f.Q[f.qi].avg) && `Quý ${f.qi + 1}: giá BQ ${n0(f.Q[f.qi].avg)} đ/lít${f.qi > 0 && isFinite(f.Q[f.qi].pPrev) ? `, ${f.Q[f.qi].pPrev >= 0 ? 'tăng' : 'giảm'} ${p1(Math.abs(f.Q[f.qi].pPrev))} so quý trước` : ''}.`,
    f.lastM && isFinite(f.lastM.pFirst) && `Từ tháng 1 đến nay giá dầu ${f.lastM.pFirst >= 0 ? 'tăng' : 'giảm'} ${p1(Math.abs(f.lastM.pFirst))}; riêng phần giá tăng đã làm tiền dầu cả năm tăng ${n0(f.M.reduce((t, m) => t + (isFinite(m.extra) ? m.extra : 0), 0))} đ so với giá tháng 1.`,
    S.n > 0 && `Mỗi 1.000 đ/lít tăng thêm làm giá vốn tăng ~${n0(S.perTripL * 1000)} đ/chuyến (~${num(S.kg ? 1000 * S.L / S.kg : 0, 2)} đ/kg), tương đương ${n0(1000 * S.L)} đ trong kỳ báo cáo.`,
    U.verdict && `Điều chỉnh cước: giá hiện hành ${U.diff >= 0 ? 'cao' : 'thấp'} hơn giá cơ sở ${p1(Math.abs(U.diff))} → ${U.verdict}${U.verdict.startsWith('VƯỢT') ? ` (mức gợi ý ${n1(U.surKg)} đ/kg, ~${n0(U.surTrip)} đ/chuyến).` : '.'}`,
    `Ghi giá vào sổ đổ dầu mỗi lần đổ; theo dõi lịch điều hành giá xăng dầu (thường vào thứ Năm hằng tuần) để chủ động đổ đầy bình trước kỳ dự báo tăng.`,
    `Hợp đồng/báo giá luôn ghi giá dầu cơ sở và biên độ ±${num(U.band * 100)}%; áp phụ phí nhiên liệu theo bảng độ nhạy khi vượt biên độ, đối chiếu cùng khách vào cuối tháng.`,
  ].filter(Boolean) as string[]
  return (
    <div className="space-y-5" data-testid="gia-dau">
      <Toolbar><RangePicker from={r.from} to={r.to} on={r.set} /><div className="ml-auto"><ExportBtn onClick={() => void exportXlsx(`Gia-dau_${f.y}`, [{ name: 'Theo tháng', rows: [['Tháng', 'Lần đổ', 'Lít', 'Tiền dầu', 'Giá BQ', 'Thấp nhất', 'Cao nhất', 'Dầu trong GV', 'Doanh thu'], ...f.M.map((m) => [m.label, m.n, m.lit, Math.round(m.amt), isFinite(m.avg) ? Math.round(m.avg) : '', isFinite(m.min) ? m.min : '', isFinite(m.max) ? m.max : '', Math.round(m.normFuel), Math.round(m.rev)])] }, { name: 'Theo quý', rows: [['Quý', 'Lần đổ', 'Lít', 'Tiền dầu', 'Giá BQ'], ...f.Q.map((m) => [m.label, m.n, m.lit, Math.round(m.amt), isFinite(m.avg) ? Math.round(m.avg) : ''])] }])} /></div></Toolbar>
      <Sec title={`1. Tổng quan giá dầu năm ${f.y}`}><Kpis items={[['Giá hiện hành', `${n0(U.now)} đ/lít`, f.last ? `Đổ gần nhất ${viDate(f.last)}` : undefined], ['Giá BQ năm', `${n0(Y.avg)} đ/lít`], ['Thấp nhất / cao nhất', `${n0(Y.min)} / ${n0(Y.max)}`], ['Biến động đầu năm → nay', f.lastM ? p1(f.lastM.pFirst) : '—'], ['Tổng lít năm', n0(Y.lit)], ['Tổng tiền dầu năm', n0(Y.amt)]]} /></Sec>
      <Sec title="2. So sánh theo tháng"><DataTable rows={f.M} cols={cols('Tháng')} /></Sec>
      <Sec title="3. So sánh theo quý"><DataTable rows={f.Q} cols={cols('Quý')} /></Sec>
      <Sec title="4. Độ nhạy giá dầu & mức điều chỉnh cước (kỳ báo cáo)">
        <Kpis items={[['Số chuyến', num(S.n)], ['Lít dầu tính giá vốn', n0(S.L), `${n1(S.perTripL)} lít/chuyến`], ['Sản lượng (kg)', n0(S.kg)], ['LN gộp (định mức)', n0(S.G)], ['Doanh thu', n0(S.R)], ['Cước BQ (đ/kg)', n1(S.avgKg)]]} />
        <DataTable rows={S.scen} cols={[{ h: 'Kịch bản giá dầu', r: (x) => <b>{x.label}</b> }, { h: 'Giá mới (đ/lít)', num: true, r: (x) => n0(x.price) }, { h: 'Chi phí tăng/giảm', num: true, r: (x) => n0(x.dc) }, { h: 'LN gộp mới', num: true, r: (x) => n0(x.gross) }, { h: 'Tỷ suất mới', num: true, r: (x) => p1(x.margin) }, { h: 'Cước cần đổi (đ/kg)', num: true, r: (x) => num(x.perKg, 2) }, { h: 'Cước cần đổi / chuyến', num: true, r: (x) => n0(x.perTrip) }]} />
      </Sec>
      <Sec title="5. Điều chỉnh cước theo giá dầu"><Kpis items={[['Giá dầu cơ sở', `${n0(U.base)} đ/lít`, 'Giá BQ quý trước'], ['Giá hiện hành', `${n0(U.now)} đ/lít`], ['Chênh lệch', p1(U.diff), `Biên độ ±${num(U.band * 100)}%`], ['Phụ phí đề xuất', `${n1(U.surKg)} đ/kg`, `~${n0(U.surTrip)} đ/chuyến`]]} />
        {U.verdict && <p className={`pill ${U.verdict.startsWith('VƯỢT') ? 'pill-bad' : 'pill-ok'}`}>{U.verdict}</p>}</Sec>
      <Card title="Nhận định & đề xuất"><ul className="list-disc pl-5 space-y-1 text-sm">{ins.map((t) => <li key={t}>{t}</li>)}</ul></Card>
    </div>
  )
}
