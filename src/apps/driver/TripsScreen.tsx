import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Bell, MapPin, Package, CircleCheck, Truck, ChevronDown, FileText, Ticket, Siren, ClipboardCheck, ChevronRight, FileBadge2, Wallet, Sparkles, KeyRound } from 'lucide-react'
import { acceptVehicle, vehicleAcceptState } from '../../modules/assets/service'
import { toast } from '../../ui/kit'
import { hhmmOf, useQuickTilesExtra } from './homeExtras'
import { DriveCard } from './DriveScreen'
import { docsOf, docState, DOC_KIND } from '../../modules/fleet/docs'
import { useDriverCtx } from './ctx'
import { acceptTrip, TRIP_STATUS } from '../../modules/trips/service'
import { todayISO, num } from '../../core/format'
import { SyncPill, Flash, useFlash } from './parts'
import type { Trip } from '../../core/types'
import { ThemeButton } from '../../ui/kit'
import Notifications, { buildDriverNotes } from '../../ui/Notifications'

export default function TripsScreen() {
  const { s, driver, vehicle } = useDriverCtx()
  const nav = useNavigate()
  const [flash, setFlash] = useFlash()
  const [showDone, setShowDone] = useState(false)
  const [notes, setNotes] = useState(false)
  const mine = s.trips.filter((t) => t.driverId === driver.id && t.date === todayISO()).sort((a, b) => a.departAt.localeCompare(b.departAt))
  const open = mine.filter((t) => t.status === 'running' || t.status === 'pending')
  const done = mine.filter((t) => t.status === 'delivered')
  const pending = open.filter((t) => t.status === 'pending')
  const [sel, setSel] = useState<string | undefined>()
  const target = pending.find((t) => t.id === sel) ?? pending[0]
  const hasRunning = open.some((t) => t.status === 'running')

  return (
    <div className="px-4 safe-top">
      <div className="h-14 flex items-center justify-between">
        <h1 className="text-[23px] font-bold text-ink">Chuyến hôm nay</h1>
        <div className="flex items-center gap-0.5 -mr-2"><span className="mr-1"><SyncPill compact /></span><ThemeButton /><button className="icon-btn" aria-label="Thông báo" onClick={() => setNotes(true)}><Bell className="w-6 h-6 text-ink" /><span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#e0262d]" /></button></div>
      </div>
      <div className="card px-4 py-3.5 flex items-center gap-5">
        <Truck className="w-10 h-10 text-primary" fill="#1d5fe0" strokeWidth={1.4} stroke="#1d5fe0" />
        <div className="flex-1">
          <div className="text-[14px] text-ink">Tổng chuyến hôm nay</div>
          <div className="text-[28px] leading-8 font-bold text-primary">{open.length}</div>
          <div className="text-[13px] text-muted">Chưa hoàn thành</div>
        </div>
      </div>

      <MyVehicleCard />
      <QuickTiles />
      {(() => { const ins = s.inspections.filter((i) => i.driverId === driver.id && i.date === todayISO()).sort((a, b) => b.time.localeCompare(a.time))[0], bad = ins ? ins.items.filter((x) => !x.ok).length : 0
        return <button type="button" onClick={() => nav('/driver/kiem-tra')} className={`card w-full mt-3 p-3 flex items-center gap-3 text-left min-h-[60px] ${!ins ? 'lv-cao' : bad ? 'lv-khan' : ''}`}>
          <ClipboardCheck className={`w-6 h-6 shrink-0 ${ins && !bad ? 'text-[#16a34a]' : 'text-accent'}`} /><span className="flex-1 min-w-0"><b className="block text-ink text-[15px]">Kiểm tra xe trước chuyến</b><span className="text-[13px] text-muted">{!ins ? 'Chưa kiểm tra hôm nay – làm trước khi nhận lệnh' : bad ? `Không đạt ${bad} mục · ${ins.time}` : `Đã đạt lúc ${ins.time}`}</span></span><ChevronRight className="w-5 h-5 text-muted" /></button> })()}
      <DriveCard />
      <DocAlert />
      <div className="grid grid-cols-3 gap-1.5 mt-3">{[['Giấy tờ', '/driver/giay-to', FileBadge2], ['ETC', '/driver/etc', Ticket], ['Sự cố', '/driver/su-co', Siren]].map(([l, to, I]) => { const Ic = I as typeof FileText; return <button key={l as string} type="button" onClick={() => nav(to as string)} className="card min-h-[60px] flex flex-col items-center justify-center gap-1 text-[12.5px] text-ink"><Ic className="w-5 h-5 text-primary" />{l as string}</button> })}</div>
      <h2 className="mt-4 mb-2 text-[15px] font-semibold text-ink">Danh sách chuyến</h2>
      <div className="space-y-2.5">
        {open.map((t) => <TripCard key={t.id} t={t} vehicleModel={vehicle?.model ?? ''} selected={target?.id === t.id && t.status === 'pending'} onClick={() => (t.status === 'running' ? nav(`/driver/giao-hang/${t.id}`, { viewTransition: true }) : setSel(t.id))} />)}
        {open.length === 0 && <div className="card p-6 text-center text-muted text-sm">{done.length ? 'Đã hoàn thành tất cả chuyến hôm nay 🎉' : 'Chưa có chuyến nào. Khi điều độ giao lệnh điều xe, chuyến sẽ hiện ở đây kèm âm báo.'}</div>}
      </div>
      {done.length > 0 && (
        <div className="mt-3">
          <button onClick={() => setShowDone(!showDone)} className="hit text-sm text-muted flex items-center gap-1">Đã hoàn thành ({done.length}) <ChevronDown className={`w-4 h-4 transition ${showDone ? 'rotate-180' : ''}`} /></button>
          {showDone && <div className="space-y-2 mt-2 opacity-80">{done.map((t) => <TripCard key={t.id} t={t} vehicleModel={vehicle?.model ?? ''} />)}</div>}
        </div>
      )}
      <div className="h-20" />
      {target && (
        <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+58px)] left-1/2 -translate-x-1/2 w-full max-w-[440px] px-4 pb-2 pt-2 bg-[linear-gradient(to_top,var(--surface)_65%,transparent)] z-30">
          <button onClick={() => { if (hasRunning && !confirm('Bạn đang có chuyến đang chạy. Vẫn nhận thêm chuyến?')) return; acceptTrip(target.id); setFlash(`Đã nhận chuyến ${target.from} → ${target.to}`) }} className="btn-accent w-full h-[50px] text-[17px] flex items-center justify-center gap-2.5 shadow-[0_4px_12px_rgba(245,124,31,.35)]">
            <CircleCheck className="w-6 h-6" />Nhận chuyến
          </button>
        </div>
      )}
      <Flash msg={flash} />
      <Notifications build={() => buildDriverNotes(s, driver)} open={notes} onClose={() => setNotes(false)} />
    </div>
  )
}

/** Giấy tờ xe hết hạn / sắp hết hạn (≤ 30 ngày). */
function DocAlert() {
  const { s, vehicle } = useDriverCtx(), nav = useNavigate()
  if (!vehicle) return null
  const due = docsOf(s, vehicle).map((d) => ({ d, st: docState(d.expires) })).filter((x) => x.st.level === 'bad' || x.st.level === 'warn')
  if (!due.length) return null
  const bad = due.some((x) => x.st.level === 'bad')
  return <button type="button" onClick={() => nav('/driver/giay-to')} className={`card w-full mt-3 p-3 flex items-center gap-3 text-left min-h-[60px] ${bad ? 'lv-khan' : 'lv-cao'}`}>
    <FileBadge2 className={`w-6 h-6 shrink-0 ${bad ? 'text-[var(--bad)]' : 'text-accent'}`} /><span className="flex-1 min-w-0"><b className="block text-ink text-[15px]">{bad ? 'Giấy tờ xe đã hết hạn' : 'Giấy tờ xe sắp hết hạn'}</b><span className="text-[13px] text-muted">{due.map((x) => `${DOC_KIND[x.d.kind]}: ${x.st.label.toLowerCase()}`).join(' · ')}</span></span><ChevronRight className="w-5 h-5 text-muted" /></button>
}

function TripCard({ t, selected, onClick, vehicleModel }: { t: Trip; selected?: boolean; onClick?: () => void; vehicleModel: string }) {
  const st = TRIP_STATUS[t.status], pending = t.status === 'pending', running = t.status === 'running'
  return (
    <div onClick={onClick} className={`card px-3.5 pt-3 pb-2.5 cursor-pointer transition ${selected ? 'border-accent ring-2 ring-accent/20' : ''}`}>
      <div className="flex items-center gap-2.5">
        <span className={`w-8 h-8 rounded-full flex items-center justify-center ${pending ? 'bg-[#fff0e3]' : 'bg-[#e6eeff]'}`}><MapPin className={`w-[18px] h-[18px] ${pending ? 'text-accent' : 'text-primary'}`} fill={pending ? '#f57c1f' : '#1d5fe0'} stroke="white" strokeWidth={2} /></span>
        <div className="flex-1 text-[16px] font-bold text-ink">{t.from} → {t.to}</div>
        <span className={`text-[12px] font-medium px-2.5 py-1 rounded-md ${st.cls}`}>{st.label}</span>
      </div>
      <div className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 text-[13px] text-ink leading-[19px]">
        <div><div>Khởi hành: {t.departAt}</div><div className="text-[#3b4556]">{t.from}</div></div>
        <div />
        <div className="mt-1.5"><div>Dự kiến đến: {t.etaAt}</div><div className="text-[#3b4556]">{t.to}</div></div>
        <div className="text-right self-center -mt-4">
          {running ? <><div>Cập nhật: {t.lastUpdate ?? t.departAt}</div><div className="flex items-center justify-end gap-1.5 text-[#15803d]"><span className="w-2.5 h-2.5 rounded-full bg-[#22a447]" />Đang chạy</div></>
            : pending ? <><div>Xe: {vehicleModel}</div><div className="flex items-center justify-end gap-1.5 text-[#b85309]"><span className="w-2.5 h-2.5 rounded-full bg-accent" />Sẵn sàng</div></>
            : <div className="flex items-center justify-end gap-1.5 text-[#15803d]"><span className="w-2.5 h-2.5 rounded-full bg-[#22a447]" />Đã giao</div>}
        </div>
      </div>
      {(running || !pending) && (
        <div className="mt-2.5 pt-2 border-t border-line flex items-center gap-2 text-[13px] text-ink">
          <Package className="w-4 h-4 text-primary" /><span className="flex-1">Đơn hàng: {t.code}</span><span>KL: {num(t.weightTons, 1)} tấn</span>
        </div>
      )}
    </div>
  )
}

/** Xe được giao + nút "Nhận xe" (lái xe xác nhận đã nhận xe; chủ / điều xe nhận thông báo). */
function MyVehicleCard() {
  const { s, driver, vehicle, user } = useDriverCtx(), nav = useNavigate()
  if (!vehicle) return <div className="card mt-3 p-3.5 flex items-center gap-3" data-testid="no-vehicle"><KeyRound className="w-6 h-6 text-muted shrink-0" /><span className="flex-1 min-w-0"><b className="block text-ink text-[15px]">Chưa được giao xe</b><span className="text-[13px] text-muted">Khi chủ / điều xe giao xe, xe hiện ở đây kèm nút "Nhận xe".</span></span></div>
  const st = vehicleAcceptState(s, vehicle.id, driver.id)
  return <div className={`card mt-3 p-3.5 ${!st.done ? 'lv-cao' : ''}`} data-testid="my-vehicle">
    <div className="flex items-center gap-3"><Truck className="w-7 h-7 text-primary shrink-0" /><span className="flex-1 min-w-0"><span className="block text-[12.5px] text-muted">Xe được giao cho bạn</span><b className="block text-ink text-[18px] leading-6" data-testid="my-plate">{vehicle.plate}</b><span className="block text-[12.5px] text-muted truncate">{[vehicle.model, vehicle.capacityTons ? `${num(vehicle.capacityTons)} tấn` : '', vehicle.fuelNormL100 ? `định mức ${num(vehicle.fuelNormL100, 1)} L/100km` : ''].filter(Boolean).join(' · ')}</span></span></div>
    {st.pending ? <button type="button" className="btn-accent w-full h-12 mt-3 text-[16px] flex items-center justify-center gap-2" onClick={() => nav('/driver/tai-san')}><CircleCheck className="w-5 h-5" />Nhận xe – ký biên bản {st.pending.code}</button>
      : st.done ? <div className="mt-2.5 text-[13px] text-[#15803d] flex items-center gap-1.5" data-testid="accepted"><CircleCheck className="w-4 h-4" />Đã nhận xe lúc {hhmmOf(st.done.confirmedAt!)}</div>
      : <button type="button" data-testid="accept-vehicle" className="btn-accent w-full h-12 mt-3 text-[16px] flex items-center justify-center gap-2" onClick={() => { acceptVehicle(s, vehicle.id, driver.id, user.name || driver.name); toast(`Đã nhận xe ${vehicle.plate} – chủ đã được báo`) }}><CircleCheck className="w-5 h-5" />Nhận xe</button>}
  </div>
}
/** Lối tắt lớn: yêu cầu ứng / hoàn chi / lương, báo cáo của tôi, chat với chủ, trợ lý AI. */
function QuickTiles() {
  const nav = useNavigate(), extra = useQuickTilesExtra()
  const T = [
    extra[0],
    { l: 'Yêu cầu ứng / chi / lương', to: '/driver/tam-ung', I: Wallet, c: '#16a34a' },
    ...extra.slice(1),
    { l: 'Trợ lý AI', to: '', I: Sparkles, c: '#7b4ddb' },
  ]
  return <div className="grid grid-cols-4 gap-1.5 mt-3" data-testid="quick-tiles">{T.map((t) => <button key={t.l} type="button" onClick={() => (t.to ? nav(t.to) : window.dispatchEvent(new Event('fp-open-ai')))} className="card relative p-1.5 min-h-[78px] text-center flex flex-col items-center justify-center gap-1.5 active:scale-[.98]">
    <span className="w-9 h-9 rounded-xl grid place-items-center shrink-0" style={{ background: t.c + '1a' }}><t.I className="w-5 h-5" style={{ color: t.c }} /></span><b className="text-ink text-[11.5px] leading-tight">{t.l}</b>
    {'badge' in t && (t as { badge?: number }).badge ? <span className="absolute top-1.5 right-2 min-w-5 h-5 px-1 rounded-full bg-[var(--bad)] text-white text-[11px] font-bold grid place-items-center">{(t as { badge?: number }).badge}</span> : null}
  </button>)}</div>
}
