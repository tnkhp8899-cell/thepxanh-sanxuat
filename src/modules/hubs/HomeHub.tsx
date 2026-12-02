// TỔNG QUAN TẤT CẢ — bảng theo dõi của chủ xe, đọc là hiểu ngay:
// 1) Cần xử lý ngay  2) Ngay lúc này (xe chạy/dừng/sửa, chuyến, sự cố, lái xe đi làm)  3) Bản đồ + xe đang làm gì
// 4) Tiền khách nợ · giấy tờ sắp hết hạn · dầu so định mức  5) Số liệu theo Ngày/Tuần/Tháng/Năm với biểu đồ.
// Xanh = tốt · Vàng = cần để ý · Đỏ = cần làm ngay. Việc thiết lập ban đầu nằm ở từng mục; ở đây chỉ còn 1 dòng gợi ý có thể tắt.
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { AlertOctagon, BadgeDollarSign, CalendarCheck, CheckCircle2, ChevronRight, CircleDollarSign, Droplets, FileWarning, PauseCircle, Route as RouteIcon, Truck, Wallet, Wrench, X, type LucideIcon } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import HubOverview from '../../ui/HubOverview'
import { Card } from '../../ui/owner'
import { MapView } from '../../ui/LazyMaps'
import { Pie } from '../../ui/charts'
import type { Vehicle } from '../../core/types'
import { addDays, num, todayISO, tr, viDate } from '../../core/format'
import { allAlerts, RANK } from '../alerts/rules'
import { debts } from '../finance/calc'
import { docState } from '../fleet/docs'
import { STATUS } from '../vehicles/service'
import { legacyTo } from '../../apps/owner/legacy'
import { by, costGroups, costTotal, customerOf, gross, revenue, tripsIn, driverOf } from './lib'

const GOOD = '#16a34a', WARN = '#d97706', BAD = '#dc2626', INFO = '#1d6ff2', MUTE = '#64748b'

export default function HomeHub() {
  const { s } = useOwnerCtx(), nav = useNavigate(), t = todayISO()
  const d = useMemo(() => {
    const open = [...allAlerts(s).open].sort((a, b) => RANK[a.level] - RANK[b.level])
    const repairIds = new Set(s.workOrders.filter((w) => w.status === 'moi' || w.status === 'dang-sua').map((w) => w.vehicleId))
    const running = s.vehicles.filter((v) => v.status === 'running').length, offline = s.vehicles.filter((v) => v.status === 'offline').length
    const stopped = s.vehicles.filter((v) => v.status !== 'running' && v.status !== 'offline' && !repairIds.has(v.id)).length
    const today = s.trips.filter((x) => x.date === t && x.status !== 'cancelled'), done = today.filter((x) => x.status === 'delivered').length
    const inc = s.incidents.filter((i) => i.date === t)
    const att = s.attendance.filter((a) => a.date === t && a.checkIn), late = att.filter((a) => a.inFlags.includes('late')).length
    const dd = debts(s, t.slice(0, 8) + '01', t), owe = dd.reduce((a, x) => a + x.closing, 0), overdue = dd.reduce((a, x) => a + x.overdue, 0)
    const topDebt = dd.filter((x) => x.closing > 0).sort((a, b) => b.overdue - a.overdue || b.closing - a.closing).slice(0, 4)
    const docs = [...s.vehicles.flatMap((v) => [{ what: `Đăng kiểm ${v.plate}`, d: v.registrationDue }, { what: `Bảo hiểm ${v.plate}`, d: v.insuranceDue }]), ...s.vehicleDocs.map((x) => ({ what: `${x.kind === 'phi-duong-bo' ? 'Phí đường bộ' : x.kind === 'phu-hieu' ? 'Phù hiệu' : 'Giấy tờ'} ${s.vehicles.find((v) => v.id === x.vehicleId)?.plate ?? ''}`, d: x.expires })), ...s.drivers.map((x) => ({ what: `Bằng lái ${x.name}`, d: x.licenseDue }))]
      .filter((x) => x.d && x.d <= addDays(t, 30)).sort((a, b) => a.d!.localeCompare(b.d!))
    const from = addDays(t, -30)
    const fuel = s.vehicles.map((v) => { const tr0 = s.trips.filter((x) => x.vehicleId === v.id && x.status === 'delivered' && x.date >= from), ids = new Set(tr0.map((x) => x.id)), km = tr0.reduce((a, x) => a + x.distanceKm, 0), l = s.costs.filter((c) => c.type === 'fuel' && c.vehicleId === v.id && c.date >= from && (!c.tripId || ids.has(c.tripId))).reduce((a, c) => a + (c.liters ?? 0), 0); return { v, rate: km > 300 && l ? (l / km) * 100 : 0 } }).filter((x) => x.rate)
    return { repairIds, open, urgent: open.filter((a) => a.level === 'urgent' || a.level === 'high'), repair: repairIds.size, running, offline, stopped, today, done, inc, att: att.length, late, owe, overdue, topDebt, docs, fuel }
  }, [s, t])
  const [hideStart, setHideStart] = useState(() => localStorage.getItem('txsx-start-hide') === '1')
  const steps = [
    { done: !!s.tenant.profile?.legalName, l: 'Thông tin công ty', to: '/owner/cai-dat/cong-ty' }, { done: s.vehicles.length > 0, l: 'Thêm xe', to: '/owner/xe/danh-sach' },
    { done: s.drivers.length > 0, l: 'Thêm lái xe', to: '/owner/lai-xe/danh-sach' }, { done: s.customers.length > 0, l: 'Thêm khách hàng', to: '/owner/khach-hang/danh-sach' },
    { done: !!s.tenant.params?.fuelPrice, l: 'Giá dầu', to: '/owner/xe/tham-so' }, { done: s.trips.length > 0, l: 'Tạo lệnh điều xe', to: '/owner/dieu-khien/chuyen' },
  ], left = steps.filter((x) => !x.done)
  const go = (to: string) => nav(to, { viewTransition: true })
  const Big = ({ icon: I, color, label, value, note, to }: { icon: LucideIcon; color: string; label: string; value: string; note?: string; to: string }) => (
    <button type="button" onClick={() => go(to)} className="card p-3 text-left min-w-0 border-l-4" style={{ borderLeftColor: color }}>
      <span className="flex items-center gap-1.5 text-[13px] text-muted"><I className="w-4 h-4 shrink-0" style={{ color }} />{label}</span>
      <span className="block text-[28px] leading-9 font-extrabold tabular-nums" style={{ color }}>{value}</span>
      {note && <span className="block text-[12px] text-muted truncate">{note}</span>}
    </button>)
  return (
    <div className="space-y-3 pt-1">
      {!hideStart && left.length > 0 && <div className="card px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]"><b className="text-ink">Bắt đầu:</b>{left.map((x) => <button key={x.l} type="button" className="text-primary font-semibold min-h-9" onClick={() => go(x.to)}>{x.l}</button>)}<button type="button" className="ml-auto icon-btn !w-9 !h-9" aria-label="Ẩn gợi ý bắt đầu" onClick={() => { localStorage.setItem('txsx-start-hide', '1'); setHideStart(true) }}><X className="w-4 h-4" /></button></div>}

      <Card title={d.urgent.length ? `Cần xử lý ngay (${d.urgent.length})` : 'Cần xử lý ngay'} right={<button type="button" className="text-[12.5px] text-primary font-semibold" onClick={() => go('/owner/dieu-khien')}>Xem tất cả ({d.open.length})</button>}>
        {d.urgent.length ? <ul className="divide-y divide-line/70">{d.urgent.slice(0, 5).map((a) => (
          <li key={a.key}><button type="button" className="w-full text-left py-2 min-h-11 flex items-start gap-2.5" onClick={() => go(legacyTo(a.to))}>
            <span className="w-3 h-3 rounded-full mt-1.5 shrink-0" style={{ background: a.level === 'urgent' ? BAD : WARN }} aria-label={a.level === 'urgent' ? 'Làm ngay' : 'Cần để ý'} />
            <span className="min-w-0 flex-1"><b className="block text-[14px] text-ink leading-snug">{a.title}</b><span className="block text-[12.5px] text-muted leading-snug line-clamp-1">{a.detail}</span></span><ChevronRight className="w-4 h-4 text-muted mt-1 shrink-0" /></button></li>))}</ul>
          : <p className="flex items-center gap-2 py-2 text-[14px]" style={{ color: GOOD }}><CheckCircle2 className="w-5 h-5" />Mọi việc đang ổn, chưa có việc gấp.</p>}
      </Card>

      <section aria-label="Ngay lúc này">
        <h2 className="text-[15px] font-bold text-ink mb-2">Ngay lúc này</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
          <Big icon={Truck} color={GOOD} label="Xe đang chạy" value={`${d.running}/${s.vehicles.length}`} note={s.vehicles.length ? `${Math.round((d.running / s.vehicles.length) * 100)}% đội xe` : 'Chưa có xe'} to="/owner/dieu-khien/ban-do" />
          <Big icon={PauseCircle} color={d.stopped ? WARN : MUTE} label="Xe đang dừng" value={String(d.stopped)} note={d.offline ? `${d.offline} xe mất tín hiệu` : 'đỗ bãi / chờ hàng'} to="/owner/dieu-khien/ban-do" />
          <Big icon={Wrench} color={d.repair ? WARN : MUTE} label="Xe đang sửa" value={String(d.repair)} note="lệnh sửa chữa chưa xong" to="/owner/xe/sua-chua" />
          <Big icon={RouteIcon} color={INFO} label="Chuyến hôm nay" value={`${d.done}/${d.today.length}`} note="đã giao xong / tổng" to="/owner/dieu-khien/chuyen" />
          <Big icon={AlertOctagon} color={d.inc.length ? BAD : GOOD} label="Sự cố hôm nay" value={String(d.inc.length)} note={d.inc[0] ? `${d.inc[0].kind} – ${s.vehicles.find((v) => v.id === d.inc[0].vehicleId)?.plate ?? ''}` : 'không có sự cố'} to="/owner/dieu-khien/canh-bao" />
          <Big icon={CalendarCheck} color={s.drivers.length && d.att < s.drivers.length ? WARN : GOOD} label="Lái xe đi làm" value={`${d.att}/${s.drivers.length}`} note={d.late ? `${d.late} người đi muộn` : 'đúng giờ'} to="/owner/lai-xe/cham-cong" />
        </div>
      </section>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card title="Bản đồ xe" right={<button type="button" className="text-[12.5px] text-primary font-semibold" onClick={() => go('/owner/dieu-khien/ban-do')}>Mở bản đồ lớn</button>} className="min-w-0">
          {s.vehicles.length > 0 && <div className="flex flex-wrap gap-x-3 gap-y-1 mb-2 text-[12px]">{Object.values(STATUS).map((x) => <span key={x.label} className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full" style={{ background: x.color }} />{x.label}</span>)}</div>}
          {s.vehicles.length ? <div className="h-[240px] sm:h-[280px] lg:h-[340px] rounded-xl overflow-hidden"><MapView fit vehicles={s.vehicles} zoom={8} onSelect={(v) => go(`/owner/xe/chi-tiet/${v.id}`)} /></div> : <Empty text="Chưa có xe để hiện trên bản đồ" to="/owner/xe/danh-sach" btn="Thêm xe" />}
        </Card>
        <FleetStatus repairIds={d.repairIds} />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card title="Khách còn nợ" right={<button type="button" className="text-[12.5px] text-primary font-semibold" onClick={() => go('/owner/khach-hang/cong-no')}>Chi tiết</button>}>
          <div className="flex gap-4 mb-2"><div><div className="text-[12px] text-muted">Tổng còn nợ</div><div className="text-[22px] font-extrabold tabular-nums">{tr(d.owe)}</div></div><div><div className="text-[12px] text-muted">Quá hạn</div><div className="text-[22px] font-extrabold tabular-nums" style={{ color: d.overdue > 0 ? BAD : GOOD }}>{tr(d.overdue)}</div></div></div>
          {d.topDebt.length ? <ul className="text-[13px] divide-y divide-line/70">{d.topDebt.map((x) => <li key={x.c.id}><button type="button" className="w-full text-left py-1.5 min-h-10 flex gap-2" onClick={() => go(`/owner/khach-hang/chi-tiet/${x.c.id}`)}><span className="flex-1 truncate">{x.c.name}</span><b style={{ color: x.overdue > 0 ? BAD : undefined }}>{tr(x.closing)}</b></button></li>)}</ul> : <p className="text-[13px]" style={{ color: GOOD }}>Không khách nào còn nợ.</p>}
        </Card>
        <Card title="Giấy tờ hết hạn trong 30 ngày" right={<button type="button" className="text-[12.5px] text-primary font-semibold" onClick={() => go('/owner/xe/giay-to')}>Chi tiết</button>}>
          {d.docs.length ? <ul className="text-[13px] divide-y divide-line/70">{d.docs.slice(0, 6).map((x, i) => { const st = docState(x.d); return <li key={i} className="py-1.5 flex gap-2 items-center"><FileWarning className="w-4 h-4 shrink-0" style={{ color: st.level === 'bad' ? BAD : WARN }} /><span className="flex-1 truncate">{x.what}</span><span className="font-semibold" style={{ color: st.level === 'bad' ? BAD : WARN }}>{(st.days ?? 0) < 0 ? 'đã quá hạn' : `còn ${st.days} ngày`}</span></li> })}</ul> : <p className="text-[13px] flex items-center gap-1.5" style={{ color: GOOD }}><CheckCircle2 className="w-4 h-4" />Không có giấy tờ nào sắp hết hạn.</p>}
        </Card>
        <Card title="Dầu so với định mức (30 ngày)" right={<button type="button" className="text-[12.5px] text-primary font-semibold" onClick={() => go('/owner/xe/nhien-lieu')}>Chi tiết</button>}>
          {d.fuel.length ? <ul className="text-[13px] space-y-2">{d.fuel.slice(0, 6).map((x) => { const over = x.rate / x.v.fuelNormL100 - 1, col = over > 0.1 ? BAD : over > 0.03 ? WARN : GOOD; return (
            <li key={x.v.id}><div className="flex justify-between"><b>{x.v.plate}</b><span style={{ color: col }} className="font-semibold">{num(x.rate, 1)} / {num(x.v.fuelNormL100, 1)} lít/100km</span></div>
              <div className="h-2 rounded-full bg-[color-mix(in_srgb,var(--color-line)_70%,transparent)] mt-1 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.min(100, (x.rate / (x.v.fuelNormL100 * 1.3)) * 100)}%`, background: col }} /></div></li>) })}<li className="text-[11.5px] text-muted">Số trước: thực tế · số sau: định mức. Xanh = đạt, vàng = hơi cao, đỏ = vượt nhiều.</li></ul>
            : <p className="text-[13px] text-muted">Chưa đủ số liệu đổ dầu và km để so sánh.</p>}
        </Card>
      </div>

      <section aria-label="Số liệu theo thời gian">
        <h2 className="text-[15px] font-bold text-ink mb-1">Kết quả kinh doanh</h2>
        <HubOverview id="tong-quan" chartTitle="Doanh thu, chi phí và tiền lãi qua các kỳ" metrics={[
          { k: 'rev', label: 'Doanh thu', unit: 'vnd', icon: CircleDollarSign, better: 'up', chart: true, color: INFO, get: (p) => revenue(s, p), to: '/owner/bao-cao/kinh-doanh' },
          { k: 'cost', label: 'Chi phí xe', unit: 'vnd', icon: Wallet, better: 'down', chart: true, color: '#f59e0b', get: (p) => costTotal(s, p), to: '/owner/xe/chi-phi' },
          { k: 'gross', label: 'Tiền lãi', unit: 'vnd', icon: BadgeDollarSign, better: 'up', chart: true, line: true, color: GOOD, get: (p) => gross(s, p), to: '/owner/bao-cao' },
          { k: 'trips', label: 'Số chuyến', icon: RouteIcon, better: 'up', get: (p) => tripsIn(s, p).length, to: '/owner/dieu-khien/chuyen?tab=list' },
          { k: 'active', label: 'Xe có chạy', icon: Truck, better: 'up', get: (p) => new Set(tripsIn(s, p).map((x) => x.vehicleId)).size, sub: () => `trên ${s.vehicles.length} xe` },
          { k: 'fuel', label: 'Tiền dầu', unit: 'vnd', icon: Droplets, better: 'down', get: (p) => s.costs.filter((c) => c.type === 'fuel' && c.date >= p.from && c.date <= p.to).reduce((a, c) => a + c.amount, 0), to: '/owner/xe/nhien-lieu' },
        ]} donuts={[
          { title: 'Chi phí đi vào đâu', unit: 'vnd', get: (p) => costGroups(s, p), to: '/owner/xe/chi-phi' },
          { title: 'Doanh thu từ khách nào', unit: 'vnd', get: (p) => by(tripsIn(s, p), (x) => customerOf(s, x), (x) => x.revenue), to: '/owner/khach-hang' },
          { title: 'Chấm công lái xe', get: (p) => { const a = s.attendance.filter((x) => x.date >= p.from && x.date <= p.to && x.checkIn); return [{ label: 'Đúng giờ', value: a.filter((x) => !x.inFlags.includes('late')).length }, { label: 'Đi muộn', value: a.filter((x) => x.inFlags.includes('late')).length }, { label: 'Nghỉ có phép', value: s.leaves.filter((l) => l.status === 'duyet' && l.from <= p.to && l.to >= p.from).length }] }, to: '/owner/lai-xe/cham-cong' },
        ]}>
          {d.today.length === 0 && s.trips.length === 0 && <Empty text="Chưa có chuyến nào. Tạo lệnh điều xe đầu tiên để thấy doanh thu, chi phí và tiền lãi ở đây." to="/owner/dieu-khien/chuyen" btn="Tạo lệnh điều xe" />}
        </HubOverview>
      </section>
      <p className="text-[11.5px] text-muted text-center">Cập nhật {viDate(t)} · Xanh = tốt · Vàng = cần để ý · Đỏ = cần làm ngay</p>
    </div>
  )
}
function Empty({ text, to, btn }: { text: string; to: string; btn: string }) {
  const nav = useNavigate()
  return <div className="py-8 px-4 text-center text-muted text-[13.5px] flex flex-col items-center gap-2"><span>{text}</span><button type="button" className="btn-ghost btn-md" onClick={() => nav(to, { viewTransition: true })}>{btn}</button></div>
}

const ago = (ms: number) => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'vừa xong' : m < 60 ? `${m} phút trước` : m < 1440 ? `${Math.round(m / 60)} giờ trước` : `${Math.round(m / 1440)} ngày trước` }
/** Trạng thái toàn bộ đội xe: trực tuyến / mất tín hiệu, biểu đồ tròn theo trạng thái, danh sách từng xe kèm lần cập nhật cuối. */
function FleetStatus({ repairIds }: { repairIds: Set<string> }) {
  const { s } = useOwnerCtx(), nav = useNavigate(), t = todayISO()
  const st = (v: Vehicle) => (repairIds.has(v.id) && v.status !== 'running' ? 'repair' : v.status)
  const LBL: Record<string, [string, string]> = { running: ['Đang chạy', STATUS.running.color], stopped: ['Dừng đỗ', STATUS.stopped.color], warning: ['Cảnh báo', STATUS.warning.color], repair: ['Đang sửa', '#7c3aed'], offline: ['Mất tín hiệu (OFF)', STATUS.offline.color] }
  const online = s.vehicles.filter((v) => v.status !== 'offline').length, off = s.vehicles.length - online
  const groups = Object.keys(LBL).map((k) => ({ k, n: s.vehicles.filter((v) => st(v) === k).length })).filter((x) => x.n)
  const order = ['warning', 'offline', 'repair', 'running', 'stopped']
  const list = [...s.vehicles].sort((a, b) => order.indexOf(st(a)) - order.indexOf(st(b)))
  return (
    <Card title={`Trạng thái đội xe (${s.vehicles.length} xe)`} className="min-w-0">
      {!s.vehicles.length ? <Empty text="Chưa có xe" to="/owner/xe/danh-sach" btn="Thêm xe" /> : <>
        <div className="grid grid-cols-2 gap-2 mb-2">
          <div className="rounded-xl p-2.5 border-l-4" style={{ borderLeftColor: GOOD, background: 'color-mix(in srgb, #16a34a 8%, transparent)' }}><div className="text-[12px] text-muted">Trực tuyến</div><div className="text-[26px] font-extrabold leading-8" style={{ color: GOOD }}>{online}</div></div>
          <div className="rounded-xl p-2.5 border-l-4" style={{ borderLeftColor: off ? BAD : MUTE, background: off ? 'color-mix(in srgb, #dc2626 8%, transparent)' : undefined }}><div className="text-[12px] text-muted">Mất tín hiệu (OFF)</div><div className="text-[26px] font-extrabold leading-8" style={{ color: off ? BAD : MUTE }}>{off}</div></div>
        </div>
        <Pie c={{ kind: 'pie', labels: groups.map((g) => LBL[g.k][0]), series: [{ name: 'Xe', data: groups.map((g) => g.n) }], unit: 'num' }} colors={groups.map((g) => LBL[g.k][1])} count />
        <ul className="divide-y divide-line/70 max-h-[260px] overflow-auto scroll-thin mt-1">{list.map((v) => { const k = st(v), trip = s.trips.find((x) => x.vehicleId === v.id && x.status === 'running') ?? s.trips.find((x) => x.vehicleId === v.id && x.status === 'pending' && x.date === t); return (
          <li key={v.id}><button type="button" className="w-full text-left py-1.5 min-h-11 flex items-center gap-2 text-[13px]" onClick={() => nav(`/owner/xe/chi-tiet/${v.id}`, { viewTransition: true })}>
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: LBL[k][1] }} /><b className="shrink-0 w-[88px]">{v.plate}</b>
            <span className="min-w-0 flex-1"><span className="block truncate">{trip ? `${trip.from} → ${trip.to}` : LBL[k][0]}</span><span className="block text-[11.5px] text-muted truncate">{driverOf(s, trip?.driverId ?? v.driverId)} · {v.status === 'running' ? `${num(v.speed)} km/h · ` : ''}cập nhật {ago(v.updatedAt)}</span></span>
            <span className="pill shrink-0" style={{ color: LBL[k][1], borderColor: LBL[k][1] }}>{LBL[k][0]}</span></button></li>) })}</ul>
      </>}
    </Card>
  )
}
