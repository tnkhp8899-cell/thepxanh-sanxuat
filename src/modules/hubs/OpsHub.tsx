// ĐIỀU KHIỂN: bản đồ xe & chuyến đang chạy + danh sách cảnh báo hợp nhất + nhắc việc từng lái xe;
// các mục con: điều khiển chuyến, lịch chuyến, nhắc việc, giờ lái, bản đồ, kiểm tra xe đầu ngày, duyệt chi phí/tạm ứng, mọi cảnh báo.
import { PrevRow, Studio } from '../../ui/Studio'
import { lazy, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { AlarmClock, CalendarDays, CheckCircle2, ClipboardCheck, Clock, FileWarning, HandCoins, LayoutDashboard, ListChecks, Map as MapIcon, Plus, Route as RouteIcon, Siren, Timer, TriangleAlert, Truck, Undo2, Wallet, LayoutGrid } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import Hub from '../../ui/Hub'
import HubOverview from '../../ui/HubOverview'
import { Card } from '../../ui/owner'
import { Field, Only } from '../../ui/ops'
import { LiveMap } from '../gps/LiveMap'
import { HoldButton, toast } from '../../ui/kit'
import { allAlerts, LEVELS, RANK, setAlertStatus, type Alert } from '../alerts/rules'
import { STATUS } from '../vehicles/service'
import { can } from '../../core/perm'
import { update } from '../../core/store'
import { notify } from '../../core/notify'
import { todayISO, uid, viDate } from '../../core/format'
import type { Task } from '../../core/types'
import { driveMs, km, onTimePct, plateOf, driverOf, tripsIn } from './lib'
import { legacyTo } from '../../apps/owner/legacy'

const TripsPage = lazy(() => import('../trips/TripsPage'))
const AlertsPage = lazy(() => import('../alerts/AlertsPage'))
const FleetPage = lazy(() => import('../fleet/FleetPage'))
const HrPage = lazy(() => import('../hr/HrPage'))
const CashPage = lazy(() => import('../finance/CashPage'))
const MapPage = lazy(() => import('../vehicles/MapPage'))
const IncidentsPage = lazy(() => import('../incidents/IncidentsPage'))

export default function OpsHub() {
  const { s, user } = useOwnerCtx(), c = (k: string) => can(s.tenant, user, k)
  const open = allAlerts(s).open, tasks = s.tasks.filter((t) => t.driverId && t.status === 'open').length
  const wait = s.advances.filter((a) => a.status === 'cho' || a.status === 'cho_qt').length
  return <Hub base="/owner/dieu-khien" label="Điều khiển" sections={[
    { k: 'tong-quan', label: 'Tổng quan', icon: LayoutDashboard, el: () => <OpsOverview /> },
    { k: 'chuyen', label: 'Điều khiển chuyến', icon: RouteIcon, hidden: !c('m:chuyen'), cnt: s.trips.filter((t) => t.status === 'running').length || undefined, el: () => <Only k={['timeline', 'list', 'nhat-ky']}><TripsPage /></Only> },
    { k: 'dieu-xe', label: 'Bảng điều xe', icon: LayoutGrid, hidden: !c('a:trip'), el: () => <Only k={['bang']}><TripsPage /></Only> },
    { k: 'lich', label: 'Lịch chuyến', icon: CalendarDays, hidden: !c('m:chuyen'), el: () => <Only k={['lich']}><TripsPage /></Only> },
    { k: 'su-co', label: 'Sự cố', icon: TriangleAlert, cnt: s.incidents.filter((i) => i.status !== 'resolved').length || undefined, el: () => <IncidentsPage /> },
    { k: 'nhac-viec', label: 'Nhắc nhở lái xe', icon: ListChecks, cnt: tasks || undefined, el: () => <DriverTasks /> },
    { k: 'gio-lai', label: 'Cảnh báo giờ lái', icon: Timer, hidden: !c('m:nhan-su'), cnt: open.filter((a) => a.rule.startsWith('drive')).length || undefined, el: () => <Only k={['gio-lai']}><HrPage /></Only> },
    { k: 'ban-do', label: 'Bản đồ', icon: MapIcon, hidden: !c('m:ban-do'), el: () => <MapPage /> },
    { k: 'kiem-tra', label: 'Kiểm tra xe đầu ngày', icon: ClipboardCheck, hidden: !c('m:xe'), el: () => <Only k={['kiem-tra']}><FleetPage /></Only> },
    { k: 'duyet', label: 'Duyệt chi phí & tạm ứng', icon: HandCoins, hidden: !c('m:so-quy'), cnt: wait || undefined, el: () => <Only k={['tam-ung']}><CashPage /></Only> },
    { k: 'canh-bao', label: 'Mọi cảnh báo', icon: Siren, hidden: !c('m:canh-bao'), cnt: open.filter((a) => a.level === 'urgent' || a.level === 'high').length || undefined, el: () => <AlertsPage /> },
  ]} />
}

function OpsOverview() {
  const { s } = useOwnerCtx(), nav = useNavigate(), [sel, setSel] = useState<string>()
  const running = s.trips.filter((t) => t.status === 'running'), pending = s.trips.filter((t) => t.status === 'pending' && t.date <= todayISO())
  return (
    <div className="space-y-3">
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Card title={`Bản đồ xe & chuyến đang chạy (${running.length})`} right={<button type="button" className="text-[12.5px] text-primary font-semibold" onClick={() => nav('/owner/dieu-khien/ban-do', { viewTransition: true })}>Mở bản đồ lớn</button>} className="min-w-0">
          {s.vehicles.length ? <div className="h-[240px] sm:h-[280px] lg:h-[340px] rounded-xl overflow-hidden"><LiveMap fit vehicles={s.vehicles} zoom={8} selectedId={sel} onSelect={(v) => setSel(v.id)} trackOf={sel} /></div> : <div className="py-10 text-center text-muted text-[13px]">Chưa có xe – thêm xe ở mục Quản lý xe</div>}
          <ul className="mt-2 divide-y divide-line/70 max-h-[190px] overflow-auto scroll-thin">
            {[...running, ...pending].slice(0, 30).map((t) => { const v = s.vehicles.find((x) => x.id === t.vehicleId); return (
              <li key={t.id}><button type="button" onClick={() => { setSel(t.vehicleId); nav(`/owner/dieu-khien/chuyen?tab=timeline`, { viewTransition: true }) }} className="w-full text-left flex items-center gap-2 py-2 min-h-11 text-[13px]">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: t.status === 'running' ? (v ? STATUS[v.status].color : '#1d6ff2') : '#94a3b8' }} />
                <b className="shrink-0">{plateOf(s, t.vehicleId)}</b><span className="truncate flex-1 text-muted">{t.from} → {t.to} · {driverOf(s, t.driverId)}</span>
                <span className={`pill ${t.status === 'running' ? 'pill-info' : 'pill-mute'}`}>{t.status === 'running' ? 'Đang chạy' : 'Chờ chạy'}</span></button></li>) })}
            {!running.length && !pending.length && <li className="py-3 text-center text-muted text-[13px]">Không có chuyến đang chạy</li>}
          </ul>
        </Card>
        <AlertFeed />
      </div>
      <DriverTasks compact />
      <HubOverview id="dieu-khien" chartTitle="Chuyến & km theo thời gian" metrics={[
        { k: 'trips', label: 'Chuyến hoàn thành', icon: Truck, better: 'up', chart: true, get: (p) => tripsIn(s, p).length, to: '/owner/dieu-khien/chuyen?tab=list' },
        { k: 'km', label: 'Km chạy', unit: 'km', icon: RouteIcon, better: 'up', get: (p) => km(s, p) },
        { k: 'ontime', label: 'Đúng giờ', unit: 'pct', icon: Clock, better: 'up', get: (p) => onTimePct(s, p) },
        { k: 'hours', label: 'Giờ lái', unit: 'h', icon: Timer, get: (p) => driveMs(s, p) / 3.6e6, to: '/owner/dieu-khien/gio-lai' },
        { k: 'insp', label: 'Kiểm tra không đạt', icon: FileWarning, better: 'down', chart: true, line: true, get: (p) => s.inspections.filter((i) => !i.passed && i.date >= p.from && i.date <= p.to).length, to: '/owner/dieu-khien/kiem-tra' },
        { k: 'adv', label: 'Tạm ứng đã chi', unit: 'vnd', icon: Wallet, get: (p) => s.advances.filter((a) => a.date >= p.from && a.date <= p.to && a.status !== 'cho' && a.status !== 'tu_choi' && a.status !== 'huy').reduce((x, a) => x + a.amount, 0), to: '/owner/dieu-khien/duyet' },
      ]} donuts={[
        { title: 'Chuyến theo lái xe', get: (p) => { const m = new Map<string, number>(); for (const t of tripsIn(s, p)) m.set(driverOf(s, t.driverId), (m.get(driverOf(s, t.driverId)) ?? 0) + 1); return [...m].map(([label, value]) => ({ label, value })) } },
        { title: 'Trạng thái xe hiện tại', get: () => Object.entries(STATUS).map(([k, v]) => ({ label: v.label, value: s.vehicles.filter((x) => x.status === k).length })) },
      ]} />
    </div>
  )
}

/** Nhóm cảnh báo cho danh sách hợp nhất ở Điều khiển. */
const GROUPS: { k: string; label: string; test: (a: Alert) => boolean }[] = [
  { k: 'all', label: 'Tất cả', test: () => true },
  { k: 'drive', label: 'Giờ lái', test: (a) => a.rule.startsWith('drive') },
  { k: 'doc', label: 'Giấy tờ & phí', test: (a) => a.rule === 'doc' || a.rule === 'service' },
  { k: 'insp', label: 'Kiểm tra xe', test: (a) => a.rule === 'repair' },
  { k: 'wait', label: 'Chờ duyệt', test: (a) => a.rule === 'advance' },
  { k: 'debt', label: 'Công nợ', test: (a) => a.rule === 'debt' },
  { k: 'other', label: 'Khác', test: (a) => !['drive-cont', 'drive-day', 'drive-week', 'doc', 'service', 'repair', 'advance', 'debt'].includes(a.rule) },
]
export function AlertFeed({ max = 60 }: { max?: number }) {
  const { s } = useOwnerCtx(), nav = useNavigate(), [g, setG] = useState('all')
  const open = useMemo(() => [...allAlerts(s).open].sort((a, b) => RANK[a.level] - RANK[b.level]), [s])
  const cur = GROUPS.find((x) => x.k === g)!, list = open.filter(cur.test)
  return (
    <Card title={`Cảnh báo cần xử lý (${open.length})`} right={<button type="button" className="text-[12.5px] text-primary font-semibold" onClick={() => nav('/owner/dieu-khien/canh-bao', { viewTransition: true })}>Xem tất cả</button>} className="min-w-0">
      <div className="flex gap-1.5 overflow-x-auto scroll-thin pb-1.5" role="radiogroup" aria-label="Lọc cảnh báo">{GROUPS.map((x) => { const n = open.filter(x.test).length; return (
        <button key={x.k} type="button" role="radio" aria-checked={g === x.k} onClick={() => setG(x.k)} className={`shrink-0 min-h-9 px-2.5 rounded-full text-[12.5px] font-semibold border ${g === x.k ? 'bg-primary text-white border-primary' : 'border-line text-ink'}`}>{x.label}{n > 0 && <span className="ml-1 opacity-80">{n}</span>}</button>) })}</div>
      <ul className="mt-1 divide-y divide-line/70 max-h-[430px] overflow-auto scroll-thin">
        {list.slice(0, max).map((a) => (
          <li key={a.key} className="py-2 flex items-start gap-2">
            <span className={`pill ${LEVELS[a.level].pill} shrink-0 mt-0.5`}>{LEVELS[a.level].label}</span>
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => nav(legacyTo(a.to), { viewTransition: true })}><b className="block text-[13px] leading-snug text-ink">{a.title}</b><span className="block text-[12px] text-muted leading-snug line-clamp-2">{a.detail}</span></button>
            <button type="button" className="icon-btn !w-9 !h-9 shrink-0" aria-label="Đánh dấu đã xử lý" title="Đã xử lý" onClick={() => { setAlertStatus(s, a, 'done'); toast('Đã xử lý') }}><CheckCircle2 className="w-[18px] h-[18px] text-[#16a34a]" /></button>
            <button type="button" className="icon-btn !w-9 !h-9 shrink-0" aria-label="Hoãn 3 ngày" title="Hoãn 3 ngày" onClick={() => { setAlertStatus(s, a, 'snoozed', 3); toast('Đã hoãn 3 ngày') }}><AlarmClock className="w-[18px] h-[18px] text-muted" /></button>
          </li>))}
        {!list.length && <li className="py-8 text-center text-muted text-[13px]">Không có cảnh báo trong nhóm này</li>}
      </ul>
    </Card>
  )
}

/** Nhắc việc giao cho từng lái xe: tạo · giao · đánh dấu xong. Lái xe nhận thông báo và tự đánh dấu xong trên máy. */
export function DriverTasks({ compact = false, driverId }: { compact?: boolean; driverId?: string }) {
  const { s, user } = useOwnerCtx(), [open, setOpen] = useState(false), [showDone, setShowDone] = useState(false)
  const [f, setF] = useState({ driverId: driverId ?? '', title: '', detail: '', due: todayISO(), level: 'todo' as Task['level'] })
  const all = s.tasks.filter((t) => t.driverId && (!driverId || t.driverId === driverId)).sort((a, b) => (a.status === b.status ? (a.due ?? '').localeCompare(b.due ?? '') : a.status === 'open' ? -1 : 1))
  const list = all.filter((t) => showDone || t.status === 'open'), late = (t: Task) => t.status === 'open' && !!t.due && t.due < todayISO()
  const save = () => {
    if (!f.driverId) return toast('Chọn lái xe', 'err'); if (!f.title.trim()) return toast('Nhập việc cần làm', 'err')
    const id = uid('task')
    update((d) => { d.tasks.push({ id, tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, driverId: f.driverId, title: f.title.trim(), detail: f.detail.trim(), level: f.level, due: f.due || undefined, status: 'open', source: 'manual', to: '/owner/dieu-khien/nhac-viec' }) })
    notify({ tenantId: s.tenant.id, driverId: f.driverId, level: f.level === 'urgent' ? 'khan' : f.level === 'high' ? 'cao' : 'thuong', title: `Việc mới: ${f.title.trim()}`, body: `${f.detail.trim()}${f.due ? ` · Hạn ${viDate(f.due)}` : ''} · Giao bởi ${user.name}`, to: '/driver/viec' })
    toast(`Đã giao cho ${driverOf(s, f.driverId)}`); setF({ ...f, title: '', detail: '' }); setOpen(false)
  }
  const setSt = (t: Task, st: Task['status']) => update((d) => { const x = d.tasks.find((y) => y.id === t.id); if (x) { x.status = st; x.updatedAt = Date.now(); x.synced = false } })
  const rows = compact ? list.slice(0, 6) : list
  return (
    <Card title={`Nhắc việc lái xe (${all.filter((t) => t.status === 'open').length} đang mở)`} right={<div className="flex gap-2">{!compact && <label className="flex items-center gap-1.5 text-[12.5px] min-h-9"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />Hiện việc đã xong</label>}<button type="button" className="btn-primary btn-sm" onClick={() => setOpen(true)}><Plus className="w-4 h-4" />Giao việc</button></div>}>
      <ul className="divide-y divide-line/70">
        {rows.map((t) => (
          <li key={t.id} className="py-2 flex items-start gap-2 text-[13px]">
            <span className={`pill ${LEVELS[t.level].pill} shrink-0 mt-0.5`}>{LEVELS[t.level].label}</span>
            <div className="min-w-0 flex-1"><b className={`block leading-snug ${t.status === 'done' ? 'line-through text-muted' : 'text-ink'}`}>{t.title}</b>
              <span className="block text-[12px] text-muted">{driverOf(s, t.driverId)}{t.due ? ` · hạn ${viDate(t.due)}` : ''}{late(t) ? ' · quá hạn' : ''}{t.detail ? ` · ${t.detail}` : ''}</span></div>
            {t.status === 'open' ? <button type="button" className="btn-ghost btn-sm shrink-0" onClick={() => { setSt(t, 'done'); toast('Đã xong') }}><CheckCircle2 className="w-4 h-4 text-[#16a34a]" />Xong</button>
              : <button type="button" className="btn-ghost btn-sm shrink-0" onClick={() => setSt(t, 'open')}><Undo2 className="w-4 h-4" />Mở lại</button>}
            {!compact && <HoldButton label="Giữ để xoá" className="btn-ghost btn-sm shrink-0 text-[var(--bad)]" onConfirm={() => update((d) => { d.tasks = d.tasks.filter((x) => x.id !== t.id) })}>Xoá</HoldButton>}
          </li>))}
        {!rows.length && <li className="py-6 text-center text-muted text-[13px]">Chưa có việc nào – bấm “Giao việc” để nhắc lái xe</li>}
      </ul>
      {open && <Studio title="Giao việc cho lái xe" onClose={() => setOpen(false)} onSubmit={save} testId="studio-giao-viec"
        steps={[
          { k: 'viec', label: 'Việc cần làm', groups: [{ k: 'nguoi-viec', label: 'Lái xe & nội dung', body: <><div className="span-all"><Field label="Lái xe"><select className="input" value={f.driverId} onChange={(e) => setF({ ...f, driverId: e.target.value })}><option value="">— chọn —</option>{s.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field></div><div className="span-all"><Field label="Việc cần làm"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="VD: Nộp hoá đơn dầu tuần này" /></Field></div><div className="span-all"><Field label="Ghi chú"><textarea className="input" rows={2} value={f.detail} onChange={(e) => setF({ ...f, detail: e.target.value })} /></Field></div></> }] },
          { k: 'han', label: 'Hạn & mức độ', groups: [{ k: 'han-muc', label: 'Hạn & mức độ', hint: 'Lái xe nhận thông báo ngay khi giao', body: <><Field label="Hạn"><input type="date" className="input" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field><Field label="Mức độ"><select className="input" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value as Task['level'] })}>{(['urgent', 'high', 'todo'] as const).map((l) => <option key={l} value={l}>{LEVELS[l].label}</option>)}</select></Field></> }] },
        ]}
        preview={<div className="space-y-3" data-preview="giao-viec"><div className="flex items-center gap-2"><span className="eyebrow flex-1">Việc giao</span><span className={`pill ${f.level === 'urgent' ? 'pill-bad' : f.level === 'high' ? 'pill-warn' : 'pill-mute'}`}>{LEVELS[f.level].label}</span></div>
          <div className="text-[17px] font-bold text-ink leading-snug">{f.title || 'Chưa nhập việc'}</div>{f.detail && <p className="text-[13px] text-muted whitespace-pre-line">{f.detail}</p>}
          <div><PrevRow l="Lái xe" v={s.drivers.find((d) => d.id === f.driverId)?.name ?? '—'} /><PrevRow l="Hạn" v={f.due ? viDate(f.due) : '—'} /></div></div>}
        footer={<><button type="button" className="btn-ghost btn-md" onClick={() => setOpen(false)}>Huỷ</button><button className="btn-primary btn-md">Giao việc & báo lái xe</button></>} />}
    </Card>
  )
}
