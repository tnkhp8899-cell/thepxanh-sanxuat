// Các tab báo cáo: theo xe, giá vốn tuyến, phân bổ khấu hao/lãi vay, kế hoạch.
import { useMemo, useState } from 'react'
import { Calculator, FilePlus2, Wand2 } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, ExportBtn, exportXlsx, Field, ModeToggle, pct, RangePicker, Toolbar, useRange } from '../../ui/ops'
import { Slider, toast } from '../../ui/kit'
import { BarLine } from '../../ui/charts'
import { addDays, num, todayISO, tr } from '../../core/format'
import { monthly, params, pnl, routeCosting, type Mode } from '../finance/calc'
import { add, patch } from '../../core/crud'
import { useNavigate } from 'react-router'
const AL: Record<string, string> = { depreciation: 'Khấu hao', interest: 'Lãi vay', regIns: 'Đăng kiểm – bảo hiểm', other: 'Khác', trips: 'Số chuyến kế hoạch', tons: 'Sản lượng tấn kế hoạch', revenue: 'Doanh thu kế hoạch', profit: 'Lợi nhuận kế hoạch' }

export function ByVehicle() {
  const { s } = useOwnerCtx()
  const r = useRange('m'), [mode, setMode] = useState<Mode>('actual')
  const rows = useMemo(() => s.vehicles.map((v) => {
    const p = pnl(s, r.from, r.to, mode, { vehicleId: v.id }), d = s.drivers.find((x) => x.id === v.driverId), tl = s.trailers.find((x) => x.id === v.trailerId)
    const liters = mode === 'actual' ? s.costs.filter((c) => c.vehicleId === v.id && c.type === 'fuel' && c.date >= r.from && c.date <= r.to).reduce((a, c) => a + (c.liters ?? 0), 0) : p.km * v.fuelNormL100 / 100
    return { v, d, tl, p, l100: p.km ? (liters / p.km) * 100 : 0, margin: p.revenue ? p.gross / (p.revenue + p.otherIncome) : 0 }
  }).sort((a, b) => b.p.gross - a.p.gross), [s, r.from, r.to, mode])
  type R = typeof rows[number]
  const sum = (f: (x: R) => number) => rows.reduce((a, x) => a + f(x), 0)
  return (
    <>
      <Toolbar><RangePicker from={r.from} to={r.to} on={r.set} /><ModeToggle label="Cách tính" v={mode} on={setMode} opts={[['norm', 'Định mức'], ['actual', 'Thực tế']]} />
        <div className="ml-auto"><ExportBtn onClick={() => exportXlsx(`Lai-lo-theo-xe_${r.from}_${r.to}`, [{ name: 'Theo xe', rows: [['Xe', 'Rơ moóc', 'Lái xe chính', 'Chuyến', 'Tấn', 'Km', 'Doanh thu', 'Nhiên liệu', 'L/100km', 'ETC', 'Lương chuyến', 'SC-BD-lốp', 'ĐK-BH', 'Khấu hao', 'LN gộp', 'Tỷ suất %', 'Lãi vay', 'LN sau lãi vay'], ...rows.map((x) => [x.v.plate, x.tl?.plate ?? '', x.d?.name ?? '', x.p.trips, +x.p.tons.toFixed(1), x.p.km, Math.round(x.p.revenue), Math.round(x.p.fuel), +x.l100.toFixed(1), Math.round(x.p.etc), Math.round(x.p.driverPay), Math.round(x.p.repairTyre), Math.round(x.p.regIns), Math.round(x.p.depreciation), Math.round(x.p.gross), +(x.margin * 100).toFixed(1), Math.round(x.p.interest), Math.round(x.p.gross - x.p.interest)])] }])} /></div>
      </Toolbar>
      <div className="card p-3 mb-3"><BarLine data={rows.map((x) => ({ plate: x.v.plate, revenue: x.p.revenue, gross: x.p.gross }))} height={200} series={[{ key: 'revenue', label: 'Doanh thu', color: '#1d6ff2' }, { key: 'gross', label: 'Lãi gộp', color: '#16a34a' }]} xLabel={(d) => String(d.plate).slice(0, 7)} /></div>
      <DataTable rows={rows} foot cols={[
        { h: 'Xe', r: (x) => <b>{x.v.plate}</b>, f: 'Cộng' }, { h: 'Lái xe chính', r: (x) => x.d?.name ?? '—' }, { h: 'Chuyến', num: true, r: (x) => x.p.trips, f: num(sum((x) => x.p.trips)) },
        { h: 'Tấn', num: true, r: (x) => num(x.p.tons, 1), f: num(sum((x) => x.p.tons), 1) }, { h: 'Km', num: true, r: (x) => num(x.p.km), f: num(sum((x) => x.p.km)) },
        { h: 'Doanh thu', num: true, r: (x) => num(x.p.revenue), f: num(sum((x) => x.p.revenue)) }, { h: 'Nhiên liệu', num: true, r: (x) => num(x.p.fuel), f: num(sum((x) => x.p.fuel)) },
        { h: 'L/100km', num: true, r: (x) => <span className={x.l100 > x.v.fuelNormL100 * (1 + params(s).fuelTolerancePct / 100) ? 'pill pill-bad' : ''}>{num(x.l100, 1)}</span> },
        { h: 'ETC', num: true, r: (x) => num(x.p.etc), f: num(sum((x) => x.p.etc)) }, { h: 'Lương chuyến', num: true, r: (x) => num(x.p.driverPay), f: num(sum((x) => x.p.driverPay)) },
        { h: 'SC-BD-lốp', num: true, r: (x) => num(x.p.repairTyre), f: num(sum((x) => x.p.repairTyre)) }, { h: 'Khấu hao + ĐK-BH', num: true, r: (x) => num(x.p.depreciation + x.p.regIns), f: num(sum((x) => x.p.depreciation + x.p.regIns)) },
        { h: 'Lãi gộp', num: true, r: (x) => <b className={x.p.gross < 0 ? 'text-[var(--bad)]' : 'text-[var(--ok)]'}>{num(x.p.gross)}</b>, f: num(sum((x) => x.p.gross)) },
        { h: 'Tỷ suất', num: true, r: (x) => pct(x.margin) }, { h: 'Lãi vay', num: true, r: (x) => num(x.p.interest), f: num(sum((x) => x.p.interest)) },
      ]} />
    </>
  )
}

export function RouteCosting() {
  const { s } = useOwnerCtx()
  const nav = useNavigate()
  const [m, setM] = useState(params(s).minMarginPct)
  const rows = useMemo(() => routeCosting(s, m), [s, m])
  const low = rows.filter((x) => !x.ok).length
  return (
    <>
      <div className="grid lg:grid-cols-[1fr_340px] gap-3 mt-3 items-start">
        <div className="card p-3 text-[13px] text-muted"><b className="text-ink flex items-center gap-2 mb-1"><Calculator className="w-4 h-4 text-primary" />Cách tính giá vốn 1 chuyến (khứ hồi)</b>
          Nhiên liệu (km × định mức TB {num(s.vehicles.reduce((a, v) => a + v.fuelNormL100, 0) / Math.max(1, s.vehicles.length), 1)} L/100km × giá dầu hiện hành) + ETC theo trạm + lương chuyến + khấu hao lốp theo km + sửa chữa theo km + chi phí cố định/km (khấu hao xe, lãi vay, đăng kiểm-bảo hiểm tháng trước ÷ km cả đội) + bốc xếp. <b className="text-ink">Giá tối thiểu/tấn</b> = giá vốn/tấn ÷ (1 − biên LN mong muốn). {low > 0 && <span className="pill pill-bad ml-1">{low} tuyến đang báo giá dưới mức tối thiểu</span>}</div>
        <div className="card p-3"><Slider label="Biên lợi nhuận mong muốn" value={m} min={0} max={25} suffix="%" onChange={setM} /></div>
      </div>
      <Toolbar><div className="ml-auto flex gap-2"><button type="button" className="btn-ghost btn-md" onClick={() => nav('/owner/khach-hang/bao-gia')}><FilePlus2 className="w-4 h-4" />Lập báo giá</button>
        <ExportBtn onClick={() => exportXlsx(`Gia-von-tuyen_bien-${m}pct`, [{ name: 'Giá vốn tuyến', rows: [['Mã tuyến', 'Tuyến', 'Km khứ hồi', 'Tải (tấn)', 'Nhiên liệu', 'ETC', 'Lương chuyến', 'Lốp', 'Sửa chữa', 'Cố định', 'Bốc xếp', 'Giá vốn/chuyến', 'Giá vốn/tấn', `Giá tối thiểu/tấn (biên ${m}%)`, 'Đơn giá đang chạy/tấn', 'Biên LN hiện tại %', 'Chuyến 90 ngày', 'Giá vốn thực tế/chuyến'], ...rows.map((x) => [x.r.code, `${x.r.from} – ${x.r.to}`, x.r.km, x.r.payloadTons, Math.round(x.fuel), x.etc, x.driverPay, Math.round(x.tyre), Math.round(x.repair), Math.round(x.fixed), Math.round(x.loading), Math.round(x.cost), Math.round(x.perTon), x.minPrice, x.r.unitPrice, +(x.marginNow * 100).toFixed(1), x.trips90, x.actualPerTrip == null ? '' : Math.round(x.actualPerTrip)])] }])} /></div></Toolbar>
      <DataTable rows={rows} cols={[
        { h: 'Tuyến', r: (x) => <span><b>{x.r.code}</b> <span className="text-muted">{x.r.from} – {x.r.to}</span></span> }, { h: 'Km', num: true, r: (x) => num(x.r.km) }, { h: 'Tải', num: true, r: (x) => num(x.r.payloadTons) },
        { h: 'Nhiên liệu', num: true, r: (x) => num(x.fuel) }, { h: 'ETC', num: true, r: (x) => num(x.etc) }, { h: 'Lương', num: true, r: (x) => num(x.driverPay) }, { h: 'Lốp', num: true, r: (x) => num(x.tyre) },
        { h: 'Sửa chữa', num: true, r: (x) => num(x.repair) }, { h: 'Cố định', num: true, r: (x) => num(x.fixed) }, { h: 'Bốc xếp', num: true, r: (x) => num(x.loading) },
        { h: 'Giá vốn/chuyến', num: true, r: (x) => <b>{num(x.cost)}</b> }, { h: 'Giá vốn/tấn', num: true, r: (x) => num(x.perTon) },
        { h: 'Giá tối thiểu/tấn', num: true, r: (x) => <b className="text-primary">{num(x.minPrice)}</b> }, { h: 'Đơn giá đang chạy', num: true, r: (x) => <span className={`pill ${x.ok ? 'pill-ok' : 'pill-bad'}`}>{num(x.r.unitPrice)}</span> },
        { h: 'Biên LN', num: true, r: (x) => pct(x.marginNow) }, { h: 'Thực tế 90 ngày/chuyến', num: true, r: (x) => x.actualPerTrip == null ? '—' : `${num(x.actualPerTrip)} (${x.trips90})` },
      ]} />
    </>
  )
}

export function Allocations() {
  const { s, tenantId } = useOwnerCtx()
  const [m, setM] = useState(todayISO().slice(0, 7))
  const rows = s.vehicles.map((v) => ({ v, a: s.allocations.find((x) => x.vehicleId === v.id && x.month === m) }))
  const auto = () => {
    const prevM = addDays(`${m}-01`, -1).slice(0, 7); let n = 0
    for (const { v, a } of rows) if (!a) { const p = s.allocations.find((x) => x.vehicleId === v.id && x.month === prevM), tl = s.trailers.find((t) => t.id === v.trailerId); add('allocations', tenantId, { vehicleId: v.id, month: m, depreciation: p?.depreciation ?? Math.round(((v.purchasePrice ?? 0) / (v.deprMonths || 96) + (tl ? tl.purchasePrice / 96 : 0)) / 1000) * 1000, interest: v.loanMonthlyInterest ?? p?.interest ?? 0, regIns: p?.regIns ?? 0, other: p?.other ?? 0 }); n++ }
    toast(n ? `Đã tạo phân bổ cho ${n} xe` : 'Tất cả xe đã có phân bổ tháng này')
  }
  const cell = (id: string | undefined, vehicleId: string, k: 'depreciation' | 'interest' | 'regIns' | 'other', v: number) => (
    <input aria-label={AL[k]} inputMode="numeric" className="input !min-h-11 !py-1 !w-[130px] text-right" defaultValue={v ? num(v) : ''} key={`${id}-${k}-${v}`}
      onBlur={(e) => { const n = Number(e.target.value.replace(/\D/g, '')) || 0; if (n === v) return; if (id) patch('allocations', id, { [k]: n }); else add('allocations', tenantId, { vehicleId, month: m, depreciation: 0, interest: 0, regIns: 0, other: 0, [k]: n }) }} />
  )
  return (
    <>
      <Toolbar><Field label="Tháng"><input type="month" className="input !w-[170px]" value={m} onChange={(e) => e.target.value && setM(e.target.value)} /></Field>
        <button type="button" className="btn-primary btn-md" onClick={auto}><Wand2 className="w-4 h-4" />Tự tính tháng này</button>
        <p className="text-[12.5px] text-muted max-w-[520px]">Khấu hao = nguyên giá đầu kéo ÷ số tháng + rơ moóc ÷ 96; lãi vay theo khế ước. Phân bổ vào từng chuyến theo km chạy trong tháng.</p></Toolbar>
      <DataTable rows={rows} foot cols={[
        { h: 'Xe', r: (x) => <b>{x.v.plate}</b>, f: 'Cộng' }, { h: 'Nguyên giá', num: true, r: (x) => num(x.v.purchasePrice ?? 0) },
        { h: 'Khấu hao', r: (x) => cell(x.a?.id, x.v.id, 'depreciation', x.a?.depreciation ?? 0), f: num(rows.reduce((a, x) => a + (x.a?.depreciation ?? 0), 0)) },
        { h: 'Lãi vay', r: (x) => cell(x.a?.id, x.v.id, 'interest', x.a?.interest ?? 0), f: num(rows.reduce((a, x) => a + (x.a?.interest ?? 0), 0)) },
        { h: 'Đăng kiểm – BH', r: (x) => cell(x.a?.id, x.v.id, 'regIns', x.a?.regIns ?? 0), f: num(rows.reduce((a, x) => a + (x.a?.regIns ?? 0), 0)) },
        { h: 'Khác (GPS, phí đường bộ…)', r: (x) => cell(x.a?.id, x.v.id, 'other', x.a?.other ?? 0), f: num(rows.reduce((a, x) => a + (x.a?.other ?? 0), 0)) },
        { h: 'Trạng thái', r: (x) => x.a ? <span className="pill pill-ok">Đã phân bổ</span> : <span className="pill pill-warn">Chưa có</span> },
      ]} />
    </>
  )
}

export function Plans() {
  const { s, tenantId } = useOwnerCtx()
  const [y, setY] = useState(todayISO().slice(0, 4))
  const mm = useMemo(() => monthly(s, y, 'actual'), [s, y])
  const cell = (m: string, k: 'revenue' | 'tons' | 'trips' | 'profit', v: number) => {
    const p = s.plans.find((x) => x.month === m)
    return <input aria-label={AL[k]} inputMode="numeric" className="input !min-h-11 !py-1 !w-[120px] text-right" defaultValue={v ? num(v) : ''} key={`${m}-${k}-${v}`} onBlur={(e) => { const n = Number(e.target.value.replace(/\D/g, '')) || 0; if (n === v) return; if (p) patch('plans', p.id, { [k]: n }); else add('plans', tenantId, { month: m, revenue: 0, tons: 0, trips: 0, profit: 0, [k]: n }) }} />
  }
  return (
    <>
      <Toolbar><Field label="Năm"><select className="input !w-[120px]" value={y} onChange={(e) => setY(e.target.value)}>{[0, 1].map((i) => { const v = String(+todayISO().slice(0, 4) + i); return <option key={v}>{v}</option> })}</select></Field>
        <p className="text-[12.5px] text-muted">Nhập kế hoạch tháng (doanh thu & lợi nhuận trước thuế tính bằng đồng). Báo cáo KQKD tự so sánh % hoàn thành.</p></Toolbar>
      <DataTable rows={mm} maxH="none" cols={[
        { h: 'Tháng', r: (x) => <b>{x.m.slice(5)}/{x.m.slice(0, 4)}</b> },
        { h: 'KH chuyến', r: (x) => cell(x.m, 'trips', x.plan ? Math.round(x.plan.trips) : 0) }, { h: 'TH chuyến', num: true, r: (x) => x.p ? num(x.p.trips) : '—' },
        { h: 'KH tấn', r: (x) => cell(x.m, 'tons', x.plan ? Math.round(x.plan.tons) : 0) }, { h: 'TH tấn', num: true, r: (x) => x.p ? num(x.p.tons) : '—' },
        { h: 'KH doanh thu', r: (x) => cell(x.m, 'revenue', x.plan ? Math.round(x.plan.revenue) : 0) }, { h: 'TH doanh thu', num: true, r: (x) => x.p ? tr(x.p.revenue) : '—' },
        { h: '% HT', num: true, r: (x) => x.p && x.plan?.revenue ? <span className={`pill ${x.p.revenue >= x.plan.revenue ? 'pill-ok' : 'pill-warn'}`}>{pct(x.p.revenue / x.plan.revenue, 0)}</span> : '—' },
        { h: 'KH LN trước thuế', r: (x) => cell(x.m, 'profit', x.plan ? Math.round(x.plan.profit) : 0) }, { h: 'TH LN trước thuế', num: true, r: (x) => x.p ? tr(x.p.ebt) : '—' },
      ]} />
    </>
  )
}
