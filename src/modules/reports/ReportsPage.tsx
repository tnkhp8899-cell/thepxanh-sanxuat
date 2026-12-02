// Báo cáo quản trị: KQKD (định mức / thực tế, so kỳ trước / cùng kỳ / kế hoạch, lũy kế), theo xe, giá vốn & giá tối thiểu tuyến, phân bổ, kế hoạch.
import { lazy, Suspense, useMemo, useState } from 'react'
import { Info } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, ExportBtn, exportXlsx, ModeToggle, monthEnd, pct, RangePicker, Select, Tabs, Toolbar, useRange, useTab, type Col } from '../../ui/ops'
import { BarLine } from '../../ui/charts'
import { addDays, daysBetween, num, todayISO, tr, viDate } from '../../core/format'
import { dailyPnl, histPnl, pnl, planFor, shiftYear, type Mode, type PnL, type PnLFilter } from '../finance/calc'
import { ByVehicle, RouteCosting, Allocations, Plans } from './ReportTabs'
import { can } from '../../core/perm'

const QuickReport = lazy(() => import('./QuickReport'))
const TABS = ['kqkd', 'theo-xe', 'gia-von', 'phan-bo', 'ke-hoach', 'nhanh'] as const
type T = typeof TABS[number]

export default function ReportsPage() {
  const [tab, setTab] = useTab<T>('kqkd', TABS)
  return (
    <div className="py-3">
      <Tabs v={tab} on={setTab} label="Loại báo cáo" tabs={[{ k: 'kqkd', label: 'Kết quả kinh doanh' }, { k: 'theo-xe', label: 'Theo xe' }, { k: 'gia-von', label: 'Giá vốn & giá tối thiểu tuyến' }, { k: 'phan-bo', label: 'Phân bổ khấu hao, lãi vay' }, { k: 'ke-hoach', label: 'Kế hoạch' }, { k: 'nhanh', label: 'Xem nhanh & hỏi AI' }]} />
      {tab === 'kqkd' && <Kqkd />}
      {tab === 'theo-xe' && <ByVehicle />}
      {tab === 'gia-von' && <RouteCosting />}
      {tab === 'phan-bo' && <Allocations />}
      {tab === 'ke-hoach' && <Plans />}
      {tab === 'nhanh' && <div className="mt-3"><Suspense fallback={null}><QuickReport /></Suspense></div>}
    </div>
  )
}

const ROWS: { k: keyof PnL | 'h-cost'; label: string; lvl?: 'h' | 'hl' | 'sub'; unit?: 'n' | 't' }[] = [
  { k: 'trips', label: 'Số chuyến', unit: 'n' }, { k: 'tons', label: 'Sản lượng (tấn)', unit: 't' }, { k: 'km', label: 'Km vận hành', unit: 'n' },
  { k: 'revenue', label: 'Doanh thu cước', lvl: 'h' }, { k: 'otherIncome', label: 'Thu nhập khác' },
  { k: 'direct', label: 'Giá vốn trực tiếp', lvl: 'h' },
  { k: 'driverPay', label: 'Lương chuyến', lvl: 'sub' }, { k: 'loading', label: 'Cước khoán bốc xếp', lvl: 'sub' }, { k: 'fuel', label: 'Nhiên liệu', lvl: 'sub' }, { k: 'etc', label: 'Phí ETC / cầu đường', lvl: 'sub' },
  { k: 'repairTyre', label: 'Sửa chữa – bảo dưỡng – lốp', lvl: 'sub' }, { k: 'regIns', label: 'Đăng kiểm – bảo hiểm – khác', lvl: 'sub' }, { k: 'depreciation', label: 'Khấu hao xe', lvl: 'sub' },
  { k: 'gross', label: 'LỢI NHUẬN GỘP', lvl: 'hl' }, { k: 'mgmt', label: 'Chi phí quản lý' }, { k: 'ebit', label: 'LN trước lãi vay', lvl: 'h' }, { k: 'interest', label: 'Lãi vay phân bổ' }, { k: 'ebt', label: 'LỢI NHUẬN TRƯỚC THUẾ', lvl: 'hl' },
]
const PLAN_KEY: Partial<Record<keyof PnL, 'revenue' | 'tons' | 'trips' | 'profit'>> = { revenue: 'revenue', tons: 'tons', trips: 'trips', ebt: 'profit' }

function Kqkd() {
  const { s, user } = useOwnerCtx()
  const r = useRange('m')
  const [mode, setMode] = useState<Mode>('actual')
  const [cmp, setCmp] = useState<'prev' | 'ly'>('prev')
  const [f, setF] = useState<PnLFilter>({})
  const len = daysBetween(r.from, r.to) + 1
  const isMonth = r.from.endsWith('-01') && (r.to === monthEnd(r.from) || r.to === todayISO())
  const pf = isMonth ? addDays(r.from, -1).slice(0, 8) + '01' : addDays(r.from, -len), pt = isMonth ? (r.to === todayISO() ? addDays(pf, len - 1) : monthEnd(pf)) : addDays(r.from, -1)
  const data = useMemo(() => {
    const cur = pnl(s, r.from, r.to, mode, f)
    const prev = cmp === 'prev' ? pnl(s, pf, pt, mode, f) : (pnl(s, shiftYear(r.from), shiftYear(r.to), mode, f).trips ? pnl(s, shiftYear(r.from), shiftYear(r.to), mode, f) : f.vehicleId || f.customerId || f.branch ? null : histPnl(s, shiftYear(r.from), shiftYear(r.to)))
    const plan = !f.vehicleId && !f.customerId ? planFor(s, r.from, r.to) : null
    const ytd = pnl(s, r.to.slice(0, 4) + '-01-01', r.to, mode, f)
    return { cur, prev, plan, ytd }
  }, [s, r.from, r.to, mode, cmp, f, pf, pt])
  const daily = useMemo(() => dailyPnl(s, r.from, r.to, mode, f), [s, r.from, r.to, mode, f])
  const fmt = (v: number | undefined, u?: string) => v == null ? '—' : u === 't' ? num(v, 1) : u === 'n' ? num(v) : num(Math.round(v / 1000)) // nghìn đồng
  const branches = s.tenant.profile?.branches ?? []
  const prevLabel = cmp === 'prev' ? `Kỳ trước (${viDate(pf)}–${viDate(pt)})` : 'Cùng kỳ năm trước'
  const rows = ROWS.map((x) => {
    const k = x.k as keyof PnL, a = data.cur[k], b = data.prev?.[k], pk = PLAN_KEY[k], plan = pk && data.plan ? data.plan[pk] : undefined
    return { ...x, a, b, d: b == null ? undefined : a - b, p: b ? (a - b) / Math.abs(b) : undefined, plan, done: plan ? a / plan : undefined, ytd: data.ytd[k] }
  })
  type R = typeof rows[number]
  const cols: Col<R>[] = [
    { h: 'Chỉ tiêu', r: (x) => <span className={x.lvl === 'sub' ? 'pl-4 text-muted' : x.lvl ? 'font-bold' : ''}>{x.label}</span> },
    { h: 'Kỳ này', num: true, r: (x) => fmt(x.a, x.unit) }, { h: prevLabel, num: true, r: (x) => fmt(x.b, x.unit) },
    { h: '+/−', num: true, r: (x) => x.d == null ? '—' : <span className={x.d < 0 === ['direct', 'driverPay', 'loading', 'fuel', 'etc', 'repairTyre', 'regIns', 'depreciation', 'mgmt', 'interest'].includes(x.k) ? 'text-[var(--ok)]' : 'text-[var(--bad)]'}>{x.d > 0 ? '+' : ''}{fmt(x.d, x.unit)}</span> },
    { h: '%', num: true, r: (x) => x.p == null ? '—' : pct(x.p) }, { h: 'Kế hoạch', num: true, r: (x) => fmt(x.plan, x.unit) },
    { h: '% hoàn thành', num: true, r: (x) => x.done == null ? '' : <span className={`pill ${x.done >= 1 ? 'pill-ok' : x.done >= 0.85 ? 'pill-warn' : 'pill-bad'}`}>{pct(x.done, 0)}</span> },
    { h: 'Lũy kế năm', num: true, r: (x) => fmt(x.ytd, x.unit) },
  ]
  const exp = () => exportXlsx(`KQKD_${r.from}_${r.to}_${mode === 'norm' ? 'dinh-muc' : 'thuc-te'}`, [
    { name: 'KQKD', rows: [[`BÁO CÁO KẾT QUẢ KINH DOANH – ${s.tenant.profile?.legalName ?? s.tenant.name}`], [`Kỳ ${viDate(r.from)} – ${viDate(r.to)} · ${mode === 'norm' ? 'Theo định mức' : 'Theo thực tế'} · đơn vị: đồng`], [], ['Chỉ tiêu', 'Kỳ này', prevLabel, '+/-', '%', 'Kế hoạch', '% hoàn thành', 'Lũy kế năm'], ...rows.map((x) => [x.label, Math.round(x.a), x.b == null ? '' : Math.round(x.b), x.d == null ? '' : Math.round(x.d), x.p == null ? '' : +(x.p * 100).toFixed(1), x.plan == null ? '' : Math.round(x.plan), x.done == null ? '' : +(x.done * 100).toFixed(1), Math.round(x.ytd)])], widths: [34, 16, 18, 14, 8, 16, 12, 16] },
    { name: 'Theo ngày', rows: [['Ngày', 'Chuyến', 'Tấn', 'Doanh thu', 'LN gộp', 'DT cùng kỳ năm trước'], ...daily.map((d) => [viDate(d.date), d.trips, +d.tons.toFixed(1), Math.round(d.revenue), Math.round(d.gross), d.lastYear ?? ''])] },
  ])
  return (
    <>
      <Toolbar>
        <RangePicker from={r.from} to={r.to} on={r.set} />
        <ModeToggle label="Cách tính" v={mode} on={setMode} opts={[['norm', 'Định mức'], ['actual', 'Thực tế']]} />
        <ModeToggle label="So sánh với" v={cmp} on={setCmp} opts={[['prev', 'Kỳ trước'], ['ly', 'Cùng kỳ năm trước']]} />
      </Toolbar>
      <Toolbar>
        {branches.length > 0 && <Select label="Nhánh" value={f.branch ?? ''} on={(v) => setF({ ...f, branch: v || undefined })} all="Tất cả nhánh" opts={branches.map((b) => ({ v: b, l: b }))} />}
        <Select label="Xe" value={f.vehicleId ?? ''} on={(v) => setF({ ...f, vehicleId: v || undefined })} all="Tất cả xe" opts={s.vehicles.map((v) => ({ v: v.id, l: v.plate }))} />
        <Select label="Khách hàng" value={f.customerId ?? ''} on={(v) => setF({ ...f, customerId: v || undefined })} all="Tất cả khách" opts={s.customers.map((c) => ({ v: c.id, l: c.name }))} />
        {can(s.tenant, user, 'a:export') && <div className="ml-auto"><ExportBtn onClick={exp} /></div>}
      </Toolbar>
      <div className="grid xl:grid-cols-[1.25fr_1fr] gap-3 items-start">
        <div className="min-w-0">
          <DataTable cols={cols} rows={rows} rowCls={(x) => (x.lvl === 'hl' ? 'hl' : x.lvl === 'h' ? 'strong' : '')} maxH="none" />
          <p className="text-[12px] text-muted mt-1.5 px-1">Đơn vị tiền: nghìn đồng. Tỷ suất LN gộp kỳ này: <b className="text-ink">{pct(data.cur.revenue ? data.cur.gross / (data.cur.revenue + data.cur.otherIncome) : 0)}</b> · DT bình quân/chuyến <b className="text-ink">{tr(data.cur.trips ? data.cur.revenue / data.cur.trips : 0)}</b></p>
          <div className="card p-3 mt-2 text-[12.5px] text-muted flex gap-2"><Info className="w-4 h-4 shrink-0 mt-0.5 text-primary" /><span><b className="text-ink">Định mức</b>: dầu = km × định mức L/100km × giá dầu hiện hành từng ngày; ETC theo bảng giá tuyến; sửa chữa = km × đơn giá SC/km; chi phí quản lý theo tham số. Dùng để giao khoán, báo giá và đánh giá nhanh. <b className="text-ink">Thực tế</b>: dầu theo phiếu đổ dầu, ETC theo sao kê, sửa chữa theo hoá đơn trong tháng phân bổ theo km; chi phí quản lý theo phiếu chi. Chênh lệch giữa hai cách = tiết kiệm hoặc thất thoát cần kiểm tra.</span></div>
        </div>
        <div className="card p-3 min-w-0">
          <div className="font-semibold text-ink text-[14px] mb-1">Doanh thu theo ngày so với cùng kỳ năm trước</div>
          <BarLine data={daily} height={240} series={[{ key: 'revenue', label: 'Doanh thu', color: '#1d6ff2' }, { key: 'gross', label: 'LN gộp', color: '#16a34a' }, { key: 'lastYear', label: 'DT cùng kỳ năm trước', color: '#f59e0b', type: 'line' }]} xLabel={(d) => String(d.date).slice(8) + '/' + String(d.date).slice(5, 7)} />
        </div>
      </div>
      <h3 className="font-bold text-ink text-[13px] uppercase tracking-wide mt-4 mb-1.5">Chi tiết theo ngày</h3>
      <DataTable rows={[...daily].reverse()} maxH="420px" foot cols={[
        { h: 'Ngày', r: (d) => viDate(d.date), f: 'Cộng' }, { h: 'Chuyến', num: true, r: (d) => d.trips || '—', f: num(daily.reduce((a, d) => a + d.trips, 0)) },
        { h: 'Tấn', num: true, r: (d) => num(d.tons, 1), f: num(daily.reduce((a, d) => a + d.tons, 0), 1) }, { h: 'Doanh thu', num: true, r: (d) => num(d.revenue), f: num(daily.reduce((a, d) => a + d.revenue, 0)) },
        { h: 'LN gộp', num: true, r: (d) => <span className={d.gross < 0 ? 'text-[var(--bad)]' : ''}>{num(d.gross)}</span>, f: num(daily.reduce((a, d) => a + d.gross, 0)) },
        { h: 'Tỷ suất', num: true, r: (d) => d.revenue ? pct(d.gross / d.revenue) : '—' }, { h: 'DT cùng kỳ năm trước', num: true, r: (d) => d.lastYear == null ? '—' : num(d.lastYear), f: num(daily.reduce((a, d) => a + (d.lastYear ?? 0), 0)) },
      ]} />
    </>
  )
}
