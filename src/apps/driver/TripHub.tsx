// CHẠY XE: trung tâm chuyến của lái xe – chuyến được giao, nhận (bắt đầu) / đến nơi / giao xong (ảnh + chữ ký),
// khách hàng & người nhận (gọi điện), điểm giao + điểm dừng (dẫn đường Google Maps). Bắt đầu/kết thúc tự ghi ngày công & giờ lái.
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { CircleCheck, MapPin, Navigation, Phone, FileText, Flag, PackageCheck, Clock, ScrollText, Scale } from 'lucide-react'
import SignaturePad from '../../ui/SignaturePad'
import { saveSignature, ShareReceipt } from '../../modules/trips/receipt'
import { getGPS } from '../../modules/hr/service'
import { useDriverCtx } from './ctx'
import { Header } from './parts'
import { tripInfo } from './tripInfo'
import { acceptTrip, saveTripProgress, TRIP_STATUS } from '../../modules/trips/service'
import { addDays, num, todayISO, viDate } from '../../core/format'
import { notify } from '../../core/notify'
import { toast } from '../../ui/kit'
import type { Trip } from '../../core/types'

type Tab = 'now' | 'next' | 'done'
export default function TripHub() {
  const { s, driver } = useDriverCtx(), t0 = todayISO(), [tab, setTab] = useState<Tab>('now')
  const mine = s.trips.filter((t) => t.driverId === driver.id && t.status !== 'cancelled')
  const by = (a: Trip, b: Trip) => (a.date + a.departAt).localeCompare(b.date + b.departAt)
  const now = mine.filter((t) => t.status === 'running' || (t.status === 'pending' && t.date <= t0)).sort((a, b) => (a.status === 'running' ? -1 : 0) - (b.status === 'running' ? -1 : 0) || by(a, b))
  const next = mine.filter((t) => t.status === 'pending' && t.date > t0).sort(by)
  const done = mine.filter((t) => t.status === 'delivered' && t.date >= addDays(t0, -30)).sort((a, b) => by(b, a))
  const list = tab === 'now' ? now : tab === 'next' ? next : done
  const T: [Tab, string, number][] = [['now', 'Hôm nay', now.length], ['next', 'Sắp tới', next.length], ['done', 'Đã giao', done.length]]
  return (<div><Header title="Chạy xe" /><div className="px-3.5 pb-4" data-testid="trip-hub">
    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[color-mix(in_srgb,var(--line)_55%,transparent)]" role="tablist" aria-label="Chuyến">
      {T.map(([k, l, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-10 rounded-lg text-[13.5px] ${tab === k ? 'bg-[var(--surface,#fff)] font-bold text-primary shadow-sm' : 'text-ink'}`}>{l} ({n})</button>)}
    </div>
    <div className="space-y-2.5 mt-3">
      {list.map((t) => <TripItem key={t.id} t={t} />)}
      {!list.length && <div className="card p-6 text-center text-muted text-[13.5px]">{tab === 'now' ? 'Hôm nay chưa có chuyến. Khi điều xe giao lệnh, chuyến hiện ở đây kèm âm báo.' : tab === 'next' ? 'Chưa có chuyến nào được giao cho những ngày tới.' : 'Chưa có chuyến đã giao trong 30 ngày.'}</div>}
    </div>
    <p className="text-[12px] text-muted mt-3 flex gap-1.5"><Clock className="w-3.5 h-3.5 mt-px shrink-0" />Nhận chuyến là bắt đầu chạy xe, giao xong là kết thúc – ngày công và giờ lái tự ghi, không cần chấm công.</p>
  </div></div>)
}

function TripItem({ t }: { t: Trip }) {
  const { s, driver } = useDriverCtx(), nav = useNavigate(), i = tripInfo(s, t), st = TRIP_STATUS[t.status]
  const running = t.status === 'running', pending = t.status === 'pending'
  return (
    <div className="card p-3.5" data-testid="trip-item">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0"><b className="block text-ink text-[16px] leading-tight">{t.from} → {t.to}</b>
          <span className="block text-[12.5px] text-muted mt-0.5">{t.orderNo ?? t.code} · {viDate(t.date)} {t.departAt}{t.etaAt ? ` → ${t.etaAt}` : ''}{t.weightTons ? ` · ${num(t.weightTons, 1)} tấn` : ''}</span></div>
        <span className={`text-[12px] font-medium px-2.5 py-1 rounded-md shrink-0 ${st.cls}`}>{running && t.arrivedAt ? 'Đã đến nơi' : st.label}</span>
      </div>
      <div className="mt-2.5 rounded-xl bg-[color-mix(in_srgb,var(--line)_35%,transparent)] p-2.5 text-[13px] space-y-1">
        <div><span className="text-muted">Khách hàng: </span><b className="text-ink" data-testid="trip-customer">{t.customer}</b></div>
        {(i.receiver || i.phone) && <div><span className="text-muted">Người nhận: </span>{i.receiver}{i.phone ? ` · ${i.phone}` : ''}</div>}
        <div className="flex gap-1.5"><MapPin className="w-4 h-4 text-accent shrink-0 mt-px" /><span data-testid="trip-address">{i.address}</span></div>
        {i.stops.length > 1 && <div className="text-muted" data-testid="trip-stops">Dừng giữa đường: {i.stops.slice(0, -1).join(' → ')}</div>}
      </div>
      <div className="grid grid-cols-3 gap-2 mt-2.5">
        <a className="btn-ghost btn-md !px-2" href={i.nav} target="_blank" rel="noopener" data-testid="trip-nav"><Navigation className="w-4 h-4" />Dẫn đường</a>
        {i.phone ? <a className="btn-ghost btn-md !px-2" href={`tel:${i.phone}`} data-testid="trip-call"><Phone className="w-4 h-4" />Gọi khách</a> : <span className="btn-ghost btn-md !px-2 opacity-50" aria-disabled><Phone className="w-4 h-4" />Chưa có SĐT</span>}
        <button type="button" className="btn-ghost btn-md !px-2" onClick={() => nav(`/driver/lenh/${t.id}`)}><FileText className="w-4 h-4" />Chi tiết</button>
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-2 text-[12.5px]">
        <button type="button" className="btn-ghost btn-sm" data-testid="trip-gvt" onClick={() => nav(`/in/giay-van-tai/${t.id}`)}><ScrollText className="w-4 h-4" />Giấy vận tải</button>
        {t.loadConfirm ? <span className="text-[var(--ok)]" data-testid="trip-loaded">Đã xếp {num(t.loadConfirm.kg)} kg · {t.loadConfirm.name} ký</span> : (running || pending) && <span className="text-muted">Chưa có xác nhận khối lượng xếp hàng</span>}
      </div>
      {running && !t.loadConfirm && <LoadConfirm t={t} />}
      {pending && <button type="button" data-testid="trip-start" className="btn-accent w-full h-12 mt-2.5 text-[16px] flex items-center justify-center gap-2" onClick={() => { if (s.trips.some((x) => x.driverId === driver.id && x.status === 'running') && !confirm('Bạn đang có chuyến đang chạy. Vẫn nhận thêm chuyến?')) return; acceptTrip(t.id); toast(`Đã nhận chuyến – bắt đầu chạy xe`) }}><CircleCheck className="w-5 h-5" />Nhận chuyến & bắt đầu chạy</button>}
      {running && <div className="grid grid-cols-2 gap-2 mt-2.5">
        <button type="button" data-testid="trip-arrive" disabled={!!t.arrivedAt} className="btn-ghost btn-md" onClick={() => { saveTripProgress(t.id, { arrivedAt: Date.now() }); notify({ tenantId: s.tenant.id, role: 'dispatcher', level: 'thuong', title: `${driver.name} đã đến điểm giao`, body: `${t.orderNo ?? t.code} · ${t.to}`, to: '/owner/dieu-khien' }, { local: false }); toast('Đã báo đến nơi') }}><Flag className="w-4 h-4" />{t.arrivedAt ? 'Đã đến nơi' : 'Đã đến nơi'}</button>
        <button type="button" data-testid="trip-deliver" className="btn-primary btn-md" onClick={() => nav(`/driver/giao-hang/${t.id}`)}><PackageCheck className="w-4 h-4" />Giao hàng & ký</button>
      </div>}
      {t.status === 'delivered' && <div className="flex flex-wrap gap-2 mt-2"><button type="button" className="btn-ghost btn-sm" onClick={() => nav(`/driver/giao-hang/${t.id}`)}><PackageCheck className="w-4 h-4" />Xem biên nhận giao hàng</button><ShareReceipt t={t} className="btn-ghost btn-sm" /></div>}
    </div>
  )
}

/** Xác nhận khối lượng đã xếp lên xe – chủ hàng / người xếp hàng ký trên điện thoại lái xe (NĐ 158/2024 Điều 8 khoản 8). */
function LoadConfirm({ t }: { t: Trip }) {
  const [open, setOpen] = useState(false), [name, setName] = useState(''), [kg, setKg] = useState(t.weighKg ? String(t.weighKg) : t.weightTons ? String(Math.round(t.weightTons * 1000)) : ''), [sig, setSig] = useState<string>(), [busy, setBusy] = useState(false)
  if (!open) return <button type="button" data-testid="trip-load" className="btn-ghost btn-md w-full mt-2" onClick={() => setOpen(true)}><Scale className="w-4 h-4" />Xác nhận xếp hàng (chủ hàng ký)</button>
  const save = async () => {
    const K = Number(kg.replace(/\D/g, ''))
    if (!name.trim() || !K || !sig) return toast('Nhập tên người xác nhận, số kg đã xếp và xin chữ ký', 'err')
    setBusy(true)
    const g = await Promise.race([getGPS().catch(() => undefined), new Promise<undefined>((r) => setTimeout(() => r(undefined), 5000))])
    const sid = await saveSignature(sig)
    saveTripProgress(t.id, { loadConfirm: { name: name.trim(), kg: K, signatureId: sid, at: Date.now(), lat: g?.lat, lng: g?.lng } })
    setBusy(false); toast('Đã lưu xác nhận khối lượng – có trên giấy vận tải')
  }
  return (
    <div className="mt-2.5 rounded-xl border border-line p-2.5 space-y-2" data-testid="load-form">
      <b className="text-[13.5px] text-ink">Xác nhận khối lượng hàng đã xếp</b>
      <input className="input" aria-label="Người xác nhận (chủ hàng / người xếp hàng)" placeholder="Họ tên chủ hàng / người xếp hàng" value={name} onChange={(e) => setName(e.target.value)} />
      <input className="input" aria-label="Khối lượng đã xếp (kg)" inputMode="numeric" placeholder="Khối lượng đã xếp (kg)" value={kg} onChange={(e) => setKg(e.target.value)} />
      <SignaturePad value={sig} onChange={setSig} />
      <div className="grid grid-cols-2 gap-2"><button type="button" className="btn-ghost btn-md" onClick={() => setOpen(false)}>Để sau</button><button type="button" className="btn-primary btn-md" disabled={busy} onClick={save}>Lưu xác nhận</button></div>
    </div>
  )
}
