import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Building2, Check, FileUp, SlidersHorizontal, UserPlus, Users, Truck, ArrowRightLeft, CircleDollarSign, Wallet, BadgeDollarSign, Layers, Maximize, ListFilter, Info, TriangleAlert, ArrowRight, ChevronDown } from 'lucide-react'
import { useOwnerCtx } from './ctx'
import { getDB } from '../../core/store'
import { Card, Dot, ProfitBars, VehicleRows } from '../../ui/owner'
import { LiveMap } from '../../modules/gps/LiveMap'
import StaticMap from '../../ui/StaticMap'
import { countByStatus, STATUS } from '../../modules/vehicles/service'
import { pnlByVehicle, RANGE_LABEL, totals, type Range } from '../../modules/reports/service'
import { tripsToday } from '../../modules/trips/service'
import { reminders } from '../../modules/ai/reminders'
import { anomalies } from '../../modules/ai/anomaly'
import { num, trieu } from '../../core/format'
import InstallGuide from '../../pwa/InstallGuide'

const OpsOverview = lazy(() => import('../../modules/dashboard/OpsOverview'))
/** Chỉ tải phần kinh doanh khi cuộn tới (giữ trang đầu nhẹ trên điện thoại). */
function WhenVisible({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), [on, setOn] = useState(false)
  useEffect(() => { const el = ref.current; if (!el) return; const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setOn(true); io.disconnect() } }, { rootMargin: '200px' }); io.observe(el); return () => io.disconnect() }, [])
  return <div ref={ref} className="min-h-[200px]">{on ? <Suspense fallback={<div className="py-10 text-center text-muted text-sm">Đang tải số liệu kinh doanh…</div>}>{children}</Suspense> : null}</div>
}

const STEPS = [
  { k: 'cty', t: 'Thông tin công ty', d: 'Tên, MST, địa chỉ, logo – in trên phiếu thu chi, lệnh điều xe', to: '/owner/cai-dat/cong-ty', icon: Building2, btn: 'Cập nhật' },
  { k: 'xe', t: 'Thêm xe', d: 'Biển số, loại xe, định mức dầu, hạn đăng kiểm & bảo hiểm', to: '/owner/xe/danh-sach', icon: Truck, btn: 'Thêm xe' },
  { k: 'lx', t: 'Thêm lái xe & tài khoản', d: 'Số điện thoại + mật khẩu ban đầu để lái xe đăng nhập app', to: '/owner/cai-dat/nguoi-dung', icon: UserPlus, btn: 'Thêm lái xe' },
  { k: 'kh', t: 'Thêm khách hàng & tuyến', d: 'Khách hàng, đơn giá cước theo tuyến, hạn thanh toán', to: '/owner/khach-hang/danh-sach', icon: Users, btn: 'Thêm khách hàng' },
  { k: 'tham-so', t: 'Giá dầu & tham số', d: 'Giá dầu hiện hành, biên lãi tối thiểu, dung sai định mức', to: '/owner/xe/tham-so', icon: SlidersHorizontal, btn: 'Thiết lập' },
] as const
function Onboarding() {
  const { s, user } = useOwnerCtx(), nav = useNavigate()
  const done: Record<string, boolean> = { cty: !!s.tenant.profile?.taxCode, xe: s.vehicles.length > 0, lx: getDB().users.some((u) => u.tenantId === s.tenant.id && u.role === 'driver'), kh: s.customers.length > 0, 'tham-so': (s.tenant.params?.fuelPrice ?? 0) > 0 || s.fuelPrices.length > 0 }
  const n = Object.values(done).filter(Boolean).length
  return (
    <div className="max-w-[880px] mx-auto py-2">
      <div className="card p-5">
        <p className="text-[13px] text-muted">Xin chào {user.name}</p>
        <h1 className="text-[22px] font-bold text-ink mt-0.5">{s.tenant.name}: chưa có dữ liệu</h1>
        <p className="text-[14px] text-muted mt-1">Làm lần lượt các bước dưới đây để bắt đầu. Có sẵn file Excel? Dùng <b className="text-ink">Nhập từ Excel</b> để đưa khách hàng, lái xe, sao kê ngân hàng/ETC vào một lần.</p>
        <div className="flex items-center gap-3 mt-3"><div className="flex-1 h-2 rounded-full bg-[color-mix(in_srgb,var(--color-line)_80%,transparent)] overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: `${(n / STEPS.length) * 100}%` }} /></div><span className="text-[13px] font-semibold text-ink tabular-nums">{n}/{STEPS.length}</span></div>
      </div>
      <ol className="card divide-y divide-line mt-3">{STEPS.map((x, i) => (
        <li key={x.k} className="flex flex-wrap items-center gap-3 p-3.5">
          <span className={`w-10 h-10 rounded-full grid place-items-center shrink-0 ${done[x.k] ? 'bg-[#16a34a] text-white' : 'bg-[color-mix(in_srgb,var(--color-primary)_12%,transparent)] text-primary'}`}>{done[x.k] ? <Check className="w-5 h-5" /> : <x.icon className="w-5 h-5" />}</span>
          <span className="flex-1 min-w-[180px]"><b className="block text-[15px] text-ink">{i + 1}. {x.t}</b><span className="block text-[13px] text-muted">{x.d}</span></span>
          <button type="button" className={`${done[x.k] ? 'btn-ghost' : 'btn-primary'} btn-md`} onClick={() => nav(x.to)}>{done[x.k] ? 'Xem' : x.btn}</button>
        </li>))}
      </ol>
      <div className="flex flex-wrap gap-2 mt-3"><button type="button" className="btn-accent btn-md" onClick={() => nav('/owner/cai-dat/sao-luu')}><FileUp className="w-4 h-4" />Nhập từ Excel</button><button type="button" className="btn-ghost btn-md" onClick={() => nav('/owner/dieu-khien/chuyen')}><ArrowRightLeft className="w-4 h-4" />Tạo lệnh điều xe</button></div>
      <InstallGuide className="mt-4" />
    </div>
  )
}

export default function Overview() {
  const { s } = useOwnerCtx()
  if (!s.vehicles.length) return <Onboarding />
  return <Dashboard />
}
function Dashboard() {
  const { s } = useOwnerCtx()
  const nav = useNavigate()
  const [range, setRange] = useState<Range>('today')
  const [sel, setSel] = useState<string>()
  // Điện thoại/máy tính bảng: hiện bản đồ tĩnh nhẹ, chỉ tải bản đồ trực tiếp khi chạm (giữ trang mượt).
  const [live, setLive] = useState(() => matchMedia('(min-width: 1024px)').matches)
  const c = countByStatus(s.vehicles)
  const tt = tripsToday(s), done = tt.filter((t) => t.status === 'delivered').length
  const today = totals(s, 'today')
  const bars = pnlByVehicle(s, range).slice(0, 8).map((r) => ({ label: r.plate, value: r.profit, muted: s.vehicles.find((v) => v.id === r.vehicleId)?.status === 'offline' }))
  const alerts = [...reminders(s).filter((r) => r.level !== 'info').map((r) => ({ title: r.title, detail: r.detail })), ...anomalies(s).map((a) => ({ title: a.title, detail: a.detail }))]
  const [ai, setAi] = useState(0)
  const alert = alerts[ai % Math.max(1, alerts.length)]

  const KPI = [
    { label: 'Xe đang chạy', value: `${c.running}/${s.vehicles.length}`, sub: `${s.vehicles.length ? Math.round((c.running / s.vehicles.length) * 100) : 0}% hoạt động`, subCls: 'text-[#1d6ff2]', bg: '#1d6ff2', icon: Truck, valCls: 'text-ink' },
    { label: 'Chuyến hôm nay', value: num(tt.length), sub: `Hoàn thành ${done}`, subCls: 'text-[#3b4556]', bg: '#22a447', icon: ArrowRightLeft, valCls: 'text-ink' },
    { label: 'Doanh thu', value: trieu(today.revenue), sub: 'Hôm nay', subCls: 'text-[#b85309]', bg: '#f5891f', icon: CircleDollarSign, valCls: 'text-[#b85309]' },
    { label: 'Chi phí', value: trieu(today.cost), sub: 'Hôm nay', subCls: 'text-[#7b4ddb]', bg: '#7b4ddb', icon: Wallet, valCls: 'text-[#7b4ddb]' },
    { label: 'Lãi gộp', value: trieu(today.profit), sub: 'Hôm nay', subCls: 'text-[#0f766e]', bg: '#0f9f99', icon: BadgeDollarSign, valCls: 'text-[#0f766e]' },
  ]
  return (
    <div className="space-y-[10px]">
      <div className="grid grid-cols-2 md:grid-cols-6 lg:grid-cols-5 gap-[10px]">
        {KPI.map((k, i) => (
          <div key={k.label} className={`${i === 4 ? 'col-span-2 md:col-span-3' : i === 3 ? 'md:col-span-3' : 'md:col-span-2'} lg:col-span-1 bg-white rounded-[10px] border border-line px-2.5 xl:px-3.5 py-2 xl:py-3.5 flex gap-2.5 xl:gap-3 items-start shadow-[0_1px_2px_rgba(16,34,63,.04)]`}>
            <span className="w-[34px] h-[34px] xl:w-11 xl:h-11 rounded-full flex items-center justify-center shrink-0 mt-1" style={{ background: k.bg }}><k.icon className="w-[18px] h-[18px] xl:w-[22px] xl:h-[22px] text-white" strokeWidth={2.1} /></span>
            <div className="min-w-0">
              <div className="text-[12px] xl:text-[14px] leading-4 xl:leading-5 text-ink whitespace-nowrap">{k.label}</div>
              <div className={`text-[20px] xl:text-[26px] leading-7 xl:leading-9 font-bold whitespace-nowrap ${k.valCls}`}>{k.value}</div>
              <div className={`text-[12px] xl:text-[13px] leading-4 ${k.subCls}`}>{k.sub}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.86fr_1fr] gap-[10px]">
        <Card title={<>Bản đồ xe <span className="flex items-center gap-1.5 text-[13px] font-normal text-ink"><Dot color="#22a447" />Trực tiếp</span></>}
          right={<div className="flex gap-2"><button className="w-9 h-9 border border-line rounded-[10px] flex items-center justify-center" title="Lớp bản đồ" aria-label="Lớp bản đồ"><Layers className="w-4 h-4" /></button><button onClick={() => nav('/owner/dieu-khien/ban-do', { viewTransition: true })} className="w-9 h-9 border border-line rounded-[10px] flex items-center justify-center" title="Toàn màn hình" aria-label="Toàn màn hình"><Maximize className="w-4 h-4" /></button></div>}>
          <div className="h-[240px] sm:h-[280px] lg:h-[320px] border-y border-line">{live ? <LiveMap fit vehicles={s.vehicles} center={[106.0, 21.03]} zoom={7.75} selectedId={sel} onSelect={(v) => setSel(v.id)} trackOf={sel} /> : <StaticMap vehicles={s.vehicles} center={[106.0, 21.03]} zoom={8} onOpen={() => setLive(true)} />}</div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 px-4 py-[6px] text-[11.5px] xl:text-[13px] text-ink">
            {(['running', 'stopped', 'warning', 'offline'] as const).map((k) => <span key={k} className="flex items-center gap-2"><Dot color={STATUS[k].color} />{STATUS[k].label} ({c[k]})</span>)}
          </div>
        </Card>
        <div className="relative lg:min-h-[280px]"><Card className="lg:absolute lg:inset-0" title={`Danh sách xe (${s.vehicles.length})`} right={<button onClick={() => nav('/owner/dieu-khien/ban-do', { viewTransition: true })} aria-label="Lọc" className="w-9 h-9 -my-2 -mr-2 flex items-center justify-center rounded-full"><ListFilter className="w-5 h-5 text-ink" /></button>} bodyClass="flex flex-col">
          <div className="border-t border-line overflow-auto scroll-thin max-h-[318px] lg:max-h-none lg:h-0 lg:flex-1 lg:min-h-0"><VehicleRows vehicles={s.vehicles} s={s} selectedId={sel} onSelect={(v) => setSel(v.id)} /></div>
          <button onClick={() => nav('/owner/dieu-khien/ban-do', { viewTransition: true })} className="flex items-center gap-1.5 text-primary text-[12px] xl:text-[13.5px] font-medium px-4 py-2">Xem tất cả xe <ArrowRight className="w-4 h-4" /></button>
        </Card></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.18fr_1fr] gap-[10px]">
        <Card title={<>Lãi lỗ theo xe <Info className="w-4 h-4 text-muted" /></>}
          right={<label className="relative inline-flex items-center min-h-11 -my-1.5"><select aria-label="Khoảng thời gian" value={range} onChange={(e) => setRange(e.target.value as Range)} className="appearance-none border border-line rounded-md text-[13px] pl-3 pr-8 h-8 bg-white">{(['today', 'week', 'month', 'lastMonth'] as Range[]).map((r) => <option key={r} value={r}>{RANGE_LABEL[r]}</option>)}</select><ChevronDown className="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" /></label>}>
          <div className="pb-2"><ProfitBars data={bars} height={window.innerWidth >= 1280 ? 110 : 70} /></div>
        </Card>
        <Card title={<span className="flex items-center gap-2 text-[#d9262c] text-[15px] xl:text-[16px]"><TriangleAlert className="w-5 h-5" />Cảnh báo</span>} right={alerts.length > 1 ? <span className="text-xs text-muted">{(ai % alerts.length) + 1}/{alerts.length} <button onClick={() => setAi(ai + 1)} className="hit px-1 text-primary ml-0.5">Tiếp ›</button></span> : null}>
          <div className="px-3.5 pb-3">
            {alert ? <div className="rounded-lg bg-[#fdeeee] border border-[#f6caca] px-4 py-2.5 flex items-center gap-3.5">
              <TriangleAlert className="w-8 h-8 text-[#d9262c] shrink-0" strokeWidth={1.8} />
              <div className="flex-1 min-w-0"><div className="font-semibold text-[12px] xl:text-[14px] text-ink">{alert.title}</div><div className="text-[10.5px] xl:text-[12.5px] text-[#3b4556] mt-0.5 line-clamp-2">{alert.detail}</div></div>
              <button onClick={() => nav('/owner/dieu-khien/canh-bao', { viewTransition: true })} className="hit text-primary text-[12px] xl:text-[13px] font-medium flex items-center gap-1 shrink-0">Xem chi tiết <ArrowRight className="w-4 h-4" /></button>
            </div> : <div className="text-sm text-muted p-4">Không có cảnh báo.</div>}
            <button onClick={() => nav('/owner/dieu-khien/canh-bao', { viewTransition: true })} className="hit flex items-center gap-1.5 text-primary text-[12px] xl:text-[13.5px] font-medium mt-2.5">Xem tất cả cảnh báo <ArrowRight className="w-4 h-4" /></button>
          </div>
        </Card>
      </div>
      <WhenVisible><OpsOverview /></WhenVisible>
      <InstallGuide variant="compact" showApk className="mt-1" />
    </div>
  )
}
