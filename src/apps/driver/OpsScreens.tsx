// Màn hình nghiệp vụ trong app lái xe: lệnh điều xe, chấm công selfie + GPS, tạm ứng/ứng lương, tài sản theo xe, lương, nghỉ phép, ETC, báo cáo cá nhân, thông báo.
import { mapsDir, tripInfo } from './tripInfo'
import { workDays } from '../../modules/drive/hours'
import { driveMs } from '../../modules/hubs/lib'
import { PrevRow, Studio } from '../../ui/Studio'
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { AlertTriangle, CalendarDays, Camera, CheckCircle2, ClipboardSignature, FileText, MapPin, Plus, Printer, Receipt, Send, Ticket, Wallet } from 'lucide-react'
import { useDriverCtx } from './ctx'
import { Header } from './parts'
import { addDays, hhmm, num, todayISO, viDate, vnd } from '../../core/format'
import { update } from '../../core/store'
import { uid } from '../../core/format'
import { HoldButton, Photo, Sheet, toast } from '../../ui/kit'
import PhotoPicker from '../../ui/PhotoPicker'
import SignaturePad from '../../ui/SignaturePad'
import { BarLine } from '../../ui/charts'
import { openPrint } from '../../ui/ops'
import { acceptTrip, TRIP_STATUS } from '../../modules/trips/service'
import { ADV_KIND, ADV_STATUS, cancelAdvance, requestAdvance, submitSettle } from '../../modules/finance/service'
import { LEAVE_ST, LEAVE_TYPE, cancelLeave, requestLeave } from '../../modules/hr/service'
import { COND, GROUP, KIND, vehicleAssets, confirmHandover } from '../../modules/assets/service'
import PayslipView from '../../modules/hr/Payslip'
import BankTab from '../../modules/hr/BankTab'
import { ReqTimeline } from '../../modules/hr/Requests'
import { SlipBody } from '../../modules/hr/PayrollBoard'
import { complainSlip, confirmSlip, maskAcc, payBank, PS_ST, slipOf } from '../../modules/hr/payroll'
import { noticeNotes } from '../../ui/Notifications'
import { LEVEL, enablePush } from '../../core/notify'
import { getPrefs, setPrefs } from '../../core/prefs'
import type { Advance, Leave } from '../../core/types'

const money = (v: string) => Number(v.replace(/\D/g, '')) || 0
const fmt = (v: string) => { const d = v.replace(/\D/g, ''); return d ? num(Number(d)) : '' }
const Sec = ({ t, children }: { t: string; children: React.ReactNode }) => <section><h2 className="text-[13px] font-bold uppercase tracking-wide text-muted mt-4 mb-1.5">{t}</h2>{children}</section>

/* ---------------- Lệnh điều xe ---------------- */
export function OrdersScreen() {
  const { s, driver } = useDriverCtx(), { id } = useParams(), nav = useNavigate(), t0 = todayISO()
  const list = s.trips.filter((t) => t.driverId === driver.id && t.date >= addDays(t0, -7) && t.status !== 'cancelled').sort((a, b) => (b.date + b.departAt).localeCompare(a.date + a.departAt))
  const t = list.find((x) => x.id === id)
  if (t) {
    const rt = s.routes.find((r) => r.id === t.routeId), v = s.vehicles.find((x) => x.id === t.vehicleId), tl = s.trailers.find((x) => x.id === t.trailerId), cg = s.cargoTypes.find((c) => c.id === t.cargoTypeId)
    const R = ({ l, v: val }: { l: string; v: React.ReactNode }) => <div className="flex justify-between gap-3 py-2 border-b border-line last:border-0 text-[14px]"><span className="text-muted shrink-0">{l}</span><b className="text-ink text-right">{val}</b></div>
    return (<div><Header title={t.orderNo ?? t.code} back /><div className="px-3.5 pb-4">
      <div className="card p-3.5 mt-1"><div className="flex items-center justify-between"><span className={`pill ${TRIP_STATUS[t.status].cls}`}>{TRIP_STATUS[t.status].label}</span><span className="text-[13px] text-muted">{viDate(t.date)} · xuất phát {t.departAt}</span></div>
        <div className="text-[18px] font-bold text-ink mt-2">{t.from} → {t.to}</div><div className="text-[13.5px] text-muted">{t.customer}</div></div>
      {(() => { const i = tripInfo(s, t); return <div className="card p-3.5 mt-3 text-[14px] space-y-1.5" data-testid="order-customer"><b className="block text-ink">Khách hàng & giao hàng</b>
        <div><span className="text-muted">Khách: </span>{t.customer}{i.cu?.address ? <span className="text-muted"> · {i.cu.address}</span> : null}</div>
        {(i.receiver || i.phone) && <div><span className="text-muted">Người nhận: </span>{i.receiver} {i.phone}</div>}
        <div><span className="text-muted">Lấy hàng: </span>{t.from} <a className="text-primary font-semibold" href={i.pickupNav} target="_blank" rel="noopener">Dẫn đường</a></div>
        <ol className="list-decimal pl-5">{i.stops.map((x, k) => <li key={k}>{x}{k === i.stops.length - 1 ? ' (giao hàng)' : ''} <a className="text-primary font-semibold" href={mapsDir(x)} target="_blank" rel="noopener">Dẫn đường</a></li>)}</ol>
        {i.phone && <a className="btn-ghost btn-md w-full mt-1" href={`tel:${i.phone}`}>Gọi {i.receiver || 'khách'} {i.phone}</a>}
      </div> })()}
      <div className="card px-3.5 py-1 mt-3"><R l="Xe / rơ moóc" v={`${v?.plate ?? ''} / ${tl?.plate ?? '—'}`} /><R l="Hàng" v={`${cg?.name ?? 'Thép'} · ${num(t.weightTons, 1)} tấn`} /><R l="Cự ly" v={`${num(t.distanceKm)} km`} /><R l="Định mức dầu" v={t.fuelQuotaL ? `${num(t.fuelQuotaL)} lít` : '—'} /><R l="Trạm ETC" v={rt?.stationIds.map((x) => s.etcStations.find((e) => e.id === x)?.name).filter(Boolean).join(', ') || '—'} /><R l="Tạm ứng kèm lệnh" v={t.advance ? vnd(t.advance) : 'Không'} /><R l="Lương chuyến" v={t.driverPay ? vnd(t.driverPay) : '—'} />{t.note && <R l="Ghi chú" v={t.note} />}</div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        {t.status === 'pending' && <button type="button" className="btn-primary btn-md col-span-2" onClick={() => { acceptTrip(t.id); toast('Đã nhận lệnh') }}><CheckCircle2 className="w-5 h-5" />Nhận lệnh</button>}
        {t.status === 'running' && <button type="button" className="btn-primary btn-md col-span-2" onClick={() => nav(`/driver/giao-hang/${t.id}`)}><MapPin className="w-5 h-5" />Dẫn đường & giao hàng</button>}
        <button type="button" className="btn-ghost btn-md" onClick={() => openPrint('lenh', t.id)}><Printer className="w-4 h-4" />Xem bản in</button>
        <button type="button" className="btn-ghost btn-md" onClick={() => nav('/driver/chi-phi')}><Receipt className="w-4 h-4" />Ghi dầu / phí</button></div>
    </div></div>)
  }
  return (<div><Header title="Lệnh điều xe" back /><div className="px-3.5 pb-4 space-y-2">
    {list.length === 0 && <div className="card p-6 text-center text-muted">Chưa có lệnh trong 7 ngày qua</div>}
    {list.map((x) => <button key={x.id} type="button" onClick={() => nav(`/driver/lenh/${x.id}`)} className="card p-3 w-full text-left flex gap-3 items-center"><FileText className="w-7 h-7 text-primary shrink-0" /><span className="flex-1 min-w-0"><b className="block text-ink text-[14.5px] truncate">{x.from} → {x.to}</b><span className="block text-[12.5px] text-muted">{x.orderNo ?? x.code} · {viDate(x.date)} {x.departAt} · {num(x.weightTons, 1)} tấn</span></span><span className={`pill ${TRIP_STATUS[x.status].cls}`}>{TRIP_STATUS[x.status].label}</span></button>)}
  </div></div>)
}

/* ---------------- Tạm ứng & ứng lương ---------------- */
export function AdvanceScreen() {
  const nav = useNavigate()
  const { s, driver, vehicle } = useDriverCtx(), [form, setForm] = useState<Advance['kind'] | null>(null), [settle, setSettle] = useState<Advance | null>(null), [open, setOpen] = useState<string[]>([])
  const mine = s.advances.filter((a) => a.driverId === driver.id).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0) || b.date.localeCompare(a.date) || b.code.localeCompare(a.code))
  const held = mine.filter((a) => a.kind === 'chi-phi' && (a.status === 'da_ung' || a.status === 'cho_qt')).reduce((x, a) => x + a.amount, 0)
  const wait = mine.filter((a) => a.status === 'cho' || a.status === 'duyet').reduce((x, a) => x + a.amount, 0)
  const KINDS: { k: Advance['kind']; t: string; d: string; icon: typeof Wallet; c: string }[] = [
    { k: 'ung-luong', t: 'Ứng tiền', d: 'Trừ vào lương tháng', icon: Wallet, c: '#16a34a' }, { k: 'hoan-chi', t: 'Mua đồ / hoàn chi', d: 'Kèm ảnh hoá đơn', icon: Receipt, c: '#ea580c' },
    { k: 'luong', t: 'Thanh toán lương', d: 'Đề nghị chuyển lương', icon: FileText, c: '#1d5fe0' }, { k: 'chi-phi', t: 'Tạm ứng chi phí chuyến', d: 'Quyết toán trong 7 ngày', icon: Ticket, c: '#7c3aed' },
  ]
  return (<div><Header title="Yêu cầu chi tiền" /><div className="px-3.5 pb-4">
    <div className="grid grid-cols-2 gap-2 mt-1"><div className="card p-3"><div className="text-[12px] text-muted">Đang chờ xử lý</div><div className="text-[19px] font-bold text-ink">{vnd(wait)}</div></div><div className="card p-3"><div className="text-[12px] text-muted">Đang giữ tạm ứng</div><div className="text-[19px] font-bold text-ink">{vnd(held)}</div></div></div>
    <div className="grid grid-cols-2 gap-2 mt-2">{KINDS.map((x) => <button key={x.k} type="button" className="card p-3 text-left min-h-[76px] active:scale-[.98]" onClick={() => setForm(x.k)}><x.icon className="w-5 h-5" style={{ color: x.c }} /><b className="block text-ink text-[14px] mt-1">{x.t}</b><span className="block text-[11.5px] text-muted">{x.d}</span></button>)}</div>
    {!payBank(s, driver.id) && <button type="button" className="card p-3 mt-2 w-full text-left text-[13px] border-l-4" style={{ borderLeftColor: '#d97706' }} onClick={() => nav('/driver/ngan-hang')}><b className="block text-ink">Chưa có tài khoản ngân hàng đã xác minh</b>Bấm để khai tài khoản nhận tiền (công ty quét VietQR chuyển cho bạn).</button>}
    <Sec t="Yêu cầu của tôi"><div className="space-y-2">{mine.length === 0 && <div className="card p-5 text-center text-muted">Chưa có yêu cầu</div>}{mine.map((a) => { const over = a.status === 'da_ung' && a.settleDue && a.settleDue < todayISO(); return (
      <div key={a.id} className="card p-3"><button type="button" className="w-full text-left" aria-expanded={open.includes(a.id)} onClick={() => setOpen(open.includes(a.id) ? open.filter((x) => x !== a.id) : [...open, a.id])}><div className="flex items-center gap-2"><b className="text-ink text-[14.5px] flex-1">{ADV_KIND[a.kind]} {vnd(a.amount)}</b><span className={`pill ${over ? 'pill-bad' : ADV_STATUS[a.status].cls}`}>{over ? 'Quá hạn quyết toán' : ADV_STATUS[a.status].label}</span></div>
        <div className="text-[12.5px] text-muted">{[a.code, viDate(a.date), a.purpose, a.settleDue && a.status === 'da_ung' ? `hạn QT ${viDate(a.settleDue)}` : '', a.spent != null ? `thực chi ${vnd(a.spent)}` : '', a.decideNote].filter(Boolean).join(' · ')}</div></button>
        {open.includes(a.id) && <div className="mt-2 space-y-2">{!!a.receiptPhotoIds?.length && <div className="grid grid-cols-4 gap-1.5">{a.receiptPhotoIds.map((p) => <Photo key={p} id={p} className="w-full aspect-square rounded-lg" alt="Hoá đơn" />)}</div>}<ReqTimeline a={a} /></div>}
        {a.status === 'da_ung' && <button type="button" className="btn-primary btn-sm mt-2" onClick={() => setSettle(a)}><Receipt className="w-4 h-4" />Nộp quyết toán</button>}
        {a.status === 'cho' && <HoldButton className="btn-ghost btn-sm mt-2" label={`Huỷ yêu cầu ${a.code}`} onConfirm={() => cancelAdvance(a.id)}>Giữ để huỷ</HoldButton>}</div>) })}</div></Sec>
    <AdvForm kind={form} net={(m) => slipOf(s, driver.id, m)?.net ?? 0} onClose={() => setForm(null)} onSend={(p) => { requestAdvance(s, driver.id, { ...p, vehicleId: vehicle?.id }); toast('Đã gửi yêu cầu – chủ / kế toán đã được báo'); setForm(null) }} />
    <SettleSheet a={settle} onClose={() => setSettle(null)} onSend={(spent, photos, note) => { submitSettle(s, settle!, spent, photos, note); toast('Đã nộp quyết toán'); setSettle(null) }} />
  </div></div>)
}
function AdvForm({ kind, net, onClose, onSend }: { kind: Advance['kind'] | null; net: (m: string) => number; onClose: () => void; onSend: (p: Pick<Advance, 'kind' | 'amount' | 'purpose' | 'target'> & { receiptPhotoIds?: string[]; month?: string }) => void }) {
  const cm = todayISO().slice(0, 7), pm = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 7) })()
  const [amt, setAmt] = useState(''), [purpose, setPurpose] = useState(''), [target, setTarget] = useState<Advance['target']>('trip'), [ph, setPh] = useState<string[]>([]), [month, setMonth] = useState(pm)
  const needPhoto = kind === 'hoan-chi', ready = money(amt) > 0 && purpose.trim().length > 1 && (!needPhoto || ph.length > 0)
  const T: Record<Advance['kind'], string> = { 'chi-phi': 'Đề nghị tạm ứng chi phí chuyến', 'ung-luong': 'Yêu cầu ứng tiền', 'hoan-chi': 'Mua đồ / hoàn chi', luong: 'Đề nghị thanh toán lương' }
  if (!kind) return null
  const TG: Record<Advance['target'], string> = { trip: 'Chuyến hàng', repair: 'Sửa chữa dọc đường', vehicle: 'Xe', other: 'Khác' }
  return <Studio title={T[kind]} onClose={onClose} testId="studio-yeu-cau"
    steps={[
      { k: 'so-tien', label: 'Số tiền', groups: [{ k: 'tien', label: 'Số tiền & mục đích', hint: 'Chủ / kế toán nhận thông báo ngay', body: <><div className="span-all space-y-2.5">{kind === 'luong' && <label className="field">Lương tháng<select className="input" value={month} onChange={(e) => { setMonth(e.target.value); const n = net(e.target.value); if (n > 0) setAmt(num(n)) }}>{[pm, cm].map((m) => <option key={m} value={m}>Tháng {+m.slice(5)}/{m.slice(0, 4)}{net(m) ? ` – thực lĩnh ${num(net(m))}đ` : ''}</option>)}</select></label>}<label className="field">Số tiền<input className="input text-[20px] font-bold" inputMode="numeric" value={amt} onChange={(e) => setAmt(fmt(e.target.value))} placeholder={kind === 'luong' && net(month) ? num(net(month)) : '0'} /></label>{kind === 'chi-phi' && <label className="field">Dùng cho<select className="input" value={target} onChange={(e) => setTarget(e.target.value as Advance['target'])}><option value="trip">Chuyến hàng (dầu, vé, bốc xếp)</option><option value="repair">Sửa chữa dọc đường</option><option value="vehicle">Xe (đăng kiểm, phụ tùng…)</option><option value="other">Khác</option></select></label>}<label className="field">Lý do<input className="input" value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder={kind === 'chi-phi' ? 'VD: dầu + vé chuyến Lào Cai' : kind === 'hoan-chi' ? 'VD: mua dây chằng hàng, bóng đèn xe' : kind === 'luong' ? 'VD: lương tháng trước' : 'VD: việc gia đình'} /></label></div></> }] },
      { k: 'anh', label: 'Ảnh kèm', groups: [{ k: 'anh-hd', label: needPhoto ? 'Ảnh hoá đơn (bắt buộc)' : 'Ảnh kèm theo', hidden: !(needPhoto || kind === 'ung-luong'), body: <div className="span-all">{(needPhoto || kind === 'ung-luong') && <div><span className="text-[13px] font-semibold">{needPhoto ? 'Ảnh hoá đơn (bắt buộc)' : 'Ảnh kèm theo (tuỳ chọn)'}</span><PhotoPicker ids={ph} onChange={setPh} label="Chụp hoá đơn" max={6} /></div>}</div> }] },
    ]}
    preview={<div className="space-y-3" data-preview="yeu-cau"><div className="eyebrow">{T[kind]}</div><div className="text-[26px] font-bold text-ink tabular-nums leading-none">{num(money(amt))}đ</div>
      <div><PrevRow l="Lý do" v={purpose.trim() || '—'} />{kind === 'chi-phi' && <PrevRow l="Dùng cho" v={TG[target]} />}{kind === 'luong' && <PrevRow l="Tháng" v={`${+month.slice(5)}/${month.slice(0, 4)}`} />}{(needPhoto || kind === 'ung-luong') && <PrevRow l="Ảnh" v={`${ph.length} ảnh`} tone={needPhoto && !ph.length ? 'bad' : undefined} />}</div>
      <p className={`pill ${ready ? 'pill-ok' : 'pill-mute'} !whitespace-normal`}>{ready ? 'Sẵn sàng gửi' : needPhoto && !ph.length ? 'Cần ảnh hoá đơn' : 'Nhập số tiền và lý do'}</p></div>}
    footer={<><button type="button" className="btn-ghost btn-md" onClick={onClose}>Huỷ</button><button type="button" className="btn-primary btn-md min-w-[150px]" disabled={!ready} onClick={() => { onSend({ kind: kind!, amount: money(amt), purpose: purpose.trim(), target: kind === 'chi-phi' ? target : 'other', receiptPhotoIds: ph.length ? ph : undefined, month: kind === 'luong' ? month : undefined }); setAmt(''); setPurpose(''); setPh([]) }}><Send className="w-4 h-4" />Gửi yêu cầu</button></>} />
}
function SettleSheet({ a, onClose, onSend }: { a: Advance | null; onClose: () => void; onSend: (spent: number, photos: string[], note: string) => void }) {
  const [spent, setSpent] = useState(''), [ph, setPh] = useState<string[]>([]), [note, setNote] = useState(''), diff = (a?.amount ?? 0) - money(spent)
  return (<Sheet open={!!a} onClose={onClose} title={`Quyết toán ${a?.code ?? ''}`}><div className="space-y-2.5">
    <p className="text-[13.5px]">Đã ứng: <b>{vnd(a?.amount ?? 0)}</b></p>
    <label className="field">Tổng thực chi theo hoá đơn<input className="input text-[18px] font-bold" inputMode="numeric" value={spent} onChange={(e) => setSpent(fmt(e.target.value))} /></label>
    {spent && <p className={`text-[13.5px] font-semibold ${diff >= 0 ? 'text-[var(--ok)]' : 'text-[var(--bad)]'}`}>{diff > 0 ? `Hoàn lại công ty ${vnd(diff)}` : diff < 0 ? `Công ty bù cho bạn ${vnd(-diff)}` : 'Khớp tạm ứng'}</p>}
    <PhotoPicker ids={ph} onChange={setPh} label="Chụp hoá đơn" max={8} />
    <label className="field">Ghi chú<input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></label>
    <button type="button" className="btn-primary btn-md w-full" disabled={!spent || !ph.length} onClick={() => { onSend(money(spent), ph, note); setSpent(''); setPh([]); setNote('') }}><Send className="w-4 h-4" />Nộp quyết toán</button>
    {!ph.length && <p className="text-[12px] text-muted">Cần ít nhất 1 ảnh hoá đơn.</p>}</div></Sheet>)
}

/* ---------------- Tài sản theo xe ---------------- */
export function AssetScreen() {
  const { s, driver, vehicle } = useDriverCtx(), [sig, setSig] = useState<string>(), [note, setNote] = useState(''), [open, setOpen] = useState<string | null>(null)
  const pend = s.handovers.filter((h) => h.driverId === driver.id && !h.confirmedAt).sort((a, b) => b.date.localeCompare(a.date))
  const h = pend.find((x) => x.id === open), items = vehicle ? vehicleAssets(s, vehicle.id) : []
  return (<div><Header title="Tài sản trên xe" back /><div className="px-3.5 pb-4">
    {pend.length > 0 && <div className="card p-3 mt-1 !border-[var(--warn)]"><b className="flex items-center gap-1.5 text-ink"><ClipboardSignature className="w-5 h-5 text-[var(--warn)]" />{pend.length} biên bản chờ bạn ký</b>
      {pend.map((x) => <button key={x.id} type="button" className="w-full text-left mt-2 rounded-xl border border-line p-2.5 min-h-11 flex flex-wrap justify-between gap-x-2 text-[13.5px] text-ink" onClick={() => setOpen(x.id)}><span className="min-w-0">{x.code} · {KIND[x.kind]}</span><span className="text-muted">{viDate(x.date)}</span></button>)}</div>}
    <Sec t={`Xe ${vehicle?.plate ?? ''} · ${items.length} mục`}><div className="space-y-2">{!items.length && <p className="card p-4 text-center text-muted text-[13.5px]">Chưa có tài sản nào được giao theo xe. Khi điều độ lập biên bản giao nhận, danh sách dụng cụ, phụ tùng sẽ hiện ở đây để bạn ký xác nhận.</p>}{items.map(({ a: it, last }) => (
      <div key={it.id} className="card p-2.5 flex gap-2.5 items-center">{last?.l.photoIds[0] ? <Photo id={last.l.photoIds[0]} className="w-14 h-14 rounded-lg object-cover" alt="" /> : <span className="w-14 h-14 rounded-lg photo-ph" />}
        <span className="flex-1 min-w-0"><b className="block text-[14px] text-ink truncate">{it.name}</b><span className="block text-[12px] text-muted">{GROUP[it.group]} · SL {it.qty}{it.serial ? ` · ${it.serial}` : ''}</span></span>{last && <span className={`pill ${COND[last.l.condition].cls}`}>{COND[last.l.condition].label}</span>}</div>))}</div></Sec>
    <Sheet open={!!h} onClose={() => setOpen(null)} title={`Xác nhận ${h?.code ?? ''}`}>{h && <div className="space-y-2.5">
      <p className="text-[13px] text-muted">{KIND[h.kind]} · {viDate(h.date)} {h.time} · lập bởi {h.createdBy}</p>
      <div className="space-y-1.5 max-h-[38vh] overflow-auto">{h.lines.map((l, i) => { const it = s.assets.find((x) => x.id === l.itemId); return <div key={i} className="flex gap-2 items-center text-[13.5px]">{l.photoIds[0] ? <Photo id={l.photoIds[0]} className="w-12 h-12 rounded-md object-cover" alt="" /> : <span className="w-12 h-12 rounded-md photo-ph" />}<span className="flex-1 min-w-0 truncate">{it?.name} × {l.qty}</span><span className={`pill ${COND[l.condition].cls}`}>{COND[l.condition].label}</span></div> })}</div>
      <label className="field">Ý kiến (nếu thấy sai)<input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <div><div className="text-[13px] text-muted mb-1">Ký xác nhận</div><SignaturePad value={sig} onChange={setSig} /></div>
      <button type="button" className="btn-primary btn-md w-full" disabled={!sig} onClick={() => { confirmHandover(s, h.id, sig!, note); toast('Đã ký xác nhận'); setOpen(null); setSig(undefined); setNote('') }}><CheckCircle2 className="w-5 h-5" />Xác nhận đúng & ký</button>
      <button type="button" className="btn-ghost btn-md w-full" onClick={() => openPrint('giao-nhan', h.id)}><Printer className="w-4 h-4" />Xem bản in</button></div>}</Sheet>
  </div></div>)
}

/* ---------------- Lương ---------------- */
export function PayScreen() {
  const { s, driver } = useDriverCtx(), [qs] = useSearchParams(), nav = useNavigate()
  const months = [0, 1, 2].map((i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return d.toISOString().slice(0, 7) })
  const [m, setM] = useState(qs.get('m') && /^\d{4}-\d{2}$/.test(qs.get('m')!) ? qs.get('m')! : months[0]), [cmp, setCmp] = useState(false), [txt, setTxt] = useState('')
  const paid = s.payPaid.find((p) => p.driverId === driver.id && p.month === m), ps = slipOf(s, driver.id, m), bank = payBank(s, driver.id)
  const tabs = Array.from(new Set([...months, ...(m && !months.includes(m) ? [m] : [])]))
  return (<div><Header title="Lương của tôi" back /><div className="px-3.5 pb-4">
    <div className="tabs mt-1" role="tablist" aria-label="Tháng">{tabs.map((x) => <button key={x} type="button" role="tab" aria-selected={m === x} onClick={() => setM(x)}>T{+x.slice(5)}/{x.slice(0, 4)}</button>)}</div>
    {ps ? <div className="mt-3 space-y-2">
      <div className="flex items-center gap-2 flex-wrap"><b className="text-ink text-[15px] flex-1">Phiếu lương tháng {+m.slice(5)}</b><span className={`pill ${PS_ST[ps.status].cls}`}>{PS_ST[ps.status].label}</span></div>
      <SlipBody p={ps} />
      {ps.reply && <div className="card p-3 text-[13px]"><b className="block">Công ty trả lời</b>{ps.reply}</div>}
      {ps.complaint && <div className="card p-3 text-[13px]"><b className="block">Khiếu nại của bạn</b>{ps.complaint}</div>}
      {(ps.status === 'gui' || ps.status === 'khieu-nai') && <div className="grid grid-cols-2 gap-2"><HoldButton label="Giữ để xác nhận phiếu lương" className="btn-primary btn-md" onConfirm={() => { confirmSlip(s, ps); toast('Đã xác nhận phiếu lương') }}><CheckCircle2 className="w-4 h-4" />Xác nhận đúng</HoldButton><button type="button" className="btn-ghost btn-md" onClick={() => setCmp(true)}><AlertTriangle className="w-4 h-4" />Khiếu nại</button></div>}
      {ps.status === 'khoa' && <p className="text-[13px] text-muted">Đã duyệt – công ty sẽ chuyển khoản vào {bank ? `tài khoản ${maskAcc(bank.account)}` : 'tài khoản đã xác minh (bạn chưa có – hãy khai báo)'}.</p>}
    </div> : <div className="mt-3"><p className="text-[12.5px] text-muted mb-2">Công ty chưa gửi phiếu lương tháng này – dưới đây là số tạm tính.</p><PayslipView s={s} driverId={driver.id} month={m} qr={false} /></div>}
    <p className={`mt-2 text-[13.5px] font-semibold ${paid ? 'text-[var(--ok)]' : 'text-muted'}`}>{paid ? `Đã chi trả ${vnd(paid.amount)} ngày ${viDate(paid.paidAt.slice(0, 10))}` : 'Chưa chi trả – công ty chuyển khoản qua VietQR vào tài khoản đã xác minh.'}</p>
    <div className="flex flex-wrap gap-2 mt-2"><button type="button" className="btn-ghost btn-md" onClick={() => nav('/driver/ngan-hang')}>Tài khoản ngân hàng{bank ? ` (${maskAcc(bank.account)})` : ''}</button><button type="button" className="btn-ghost btn-md" onClick={() => openPrint('phieu-luong', driver.id, `m=${m}`)}><Printer className="w-4 h-4" />Phiếu lương (in/PDF)</button></div>
    <Sheet open={cmp} onClose={() => setCmp(false)} title={`Khiếu nại lương tháng ${+m.slice(5)}`}><div className="space-y-2.5">
      <label className="field">Nội dung chưa đúng<textarea className="input min-h-[110px]" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="VD: Thiếu chuyến ngày 12, chưa tính phụ cấp ăn ca…" /></label>
      <button type="button" className="btn-primary btn-md w-full" onClick={() => { if (!ps || txt.trim().length < 3) return toast('Nhập nội dung khiếu nại', 'err'); complainSlip(s, ps, txt); setTxt(''); setCmp(false); toast('Đã gửi khiếu nại – chờ công ty trả lời') }}><Send className="w-4 h-4" />Gửi khiếu nại</button></div></Sheet>
  </div></div>)
}
export function BankScreen() {
  const { s, driver } = useDriverCtx()
  return (<div><Header title="Tài khoản ngân hàng" back /><div className="px-3.5 pb-4 pt-1"><BankTab s={s} driverId={driver.id} by={driver.name} canVerify={false} fromDriver /></div></div>)
}

/* ---------------- Nghỉ phép ---------------- */
export function LeaveScreen() {
  const { s, driver } = useDriverCtx(), t = todayISO(), [f, setF] = useState<Pick<Leave, 'type' | 'from' | 'to' | 'reason'> & { half: '' | 'sang' | 'chieu' }>({ type: 'phep', from: addDays(t, 1), to: addDays(t, 1), reason: '', half: '' }), [open, setOpen] = useState(false)
  const mine = s.leaves.filter((l) => l.driverId === driver.id).sort((a, b) => b.from.localeCompare(a.from)), used = mine.filter((l) => l.status === 'duyet' && l.type === 'phep' && l.from.slice(0, 4) === t.slice(0, 4)).reduce((a, l) => a + l.days, 0)
  return (<div><Header title="Nghỉ phép" back /><div className="px-3.5 pb-4">
    <div className="card p-3 mt-1 flex items-center gap-3"><CalendarDays className="w-8 h-8 text-primary" /><span className="flex-1"><b className="block text-ink">Phép năm {t.slice(0, 4)}: đã dùng {used}/12 ngày</b><span className="text-[12.5px] text-muted">Đơn được duyệt sẽ hiện trên lịch điều xe, không bị xếp lệnh.</span></span></div>
    <button type="button" className="btn-primary btn-md w-full mt-2" onClick={() => setOpen(true)}><Plus className="w-4 h-4" />Xin nghỉ</button>
    <Sec t="Đơn của tôi"><div className="space-y-2">{mine.map((l) => <div key={l.id} className="card p-3"><div className="flex items-center gap-2"><b className="flex-1 text-ink text-[14px]">{LEAVE_TYPE[l.type] ?? "Nghỉ"} · {l.days} ngày</b><span className={`pill ${LEAVE_ST[l.status].cls}`}>{LEAVE_ST[l.status].label}</span></div><div className="text-[12.5px] text-muted">{viDate(l.from)}{l.to !== l.from ? ` → ${viDate(l.to)}` : ''}{l.half ? ` (buổi ${l.half})` : ''} · {l.reason}{l.decideNote ? ` · ${l.decideNote}` : ''}</div>{l.status === 'cho' && <HoldButton className="btn-ghost btn-sm mt-2" label="Huỷ đơn" onConfirm={() => cancelLeave(l.id)}>Giữ để huỷ</HoldButton>}</div>)}{!mine.length && <div className="card p-5 text-center text-muted">Chưa có đơn</div>}</div></Sec>
    <Sheet open={open} onClose={() => setOpen(false)} title="Đơn xin nghỉ"><div className="space-y-2.5">
      <label className="field">Loại<select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Leave['type'] })}>{Object.entries(LEAVE_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <div className="grid grid-cols-2 gap-2"><label className="field">Từ ngày<input type="date" className="input" value={f.from} min={t} onChange={(e) => setF({ ...f, from: e.target.value, to: e.target.value > f.to ? e.target.value : f.to })} /></label><label className="field">Đến ngày<input type="date" className="input" value={f.to} min={f.from} onChange={(e) => setF({ ...f, to: e.target.value })} /></label></div>
      {f.from === f.to && <label className="field">Nghỉ nửa ngày?<select className="input" value={f.half} onChange={(e) => setF({ ...f, half: e.target.value as '' })}><option value="">Cả ngày</option><option value="sang">Buổi sáng</option><option value="chieu">Buổi chiều</option></select></label>}
      <label className="field">Lý do<input className="input" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></label>
      <button type="button" className="btn-primary btn-md w-full" disabled={!f.reason} onClick={() => { requestLeave(s, driver.id, { type: f.type, from: f.from, to: f.to, reason: f.reason, half: f.half || undefined }); toast('Đã gửi đơn'); setOpen(false) }}><Send className="w-4 h-4" />Gửi đơn</button></div></Sheet>
  </div></div>)
}

/* ---------------- ETC ---------------- */
export function EtcScreen() {
  const { s, vehicle, driver } = useDriverCtx(), t = todayISO(), [open, setOpen] = useState(false), [st, setSt] = useState(''), [amt, setAmt] = useState('')
  const list = s.etcTxns.filter((e) => e.vehicleId === vehicle?.id && e.date >= addDays(t, -14)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
  return (<div><Header title="Phí đường bộ ETC" back /><div className="px-3.5 pb-4">
    <div className="card p-3 mt-1 text-[13.5px]">Xe <b>{vehicle?.plate}</b> · 14 ngày: <b>{list.length}</b> lượt · <b>{vnd(list.reduce((a, e) => a + e.amount, 0))}</b><p className="text-[12px] text-muted mt-0.5">Lượt ETC tự động lấy từ sao kê; nếu qua trạm thu tiền mặt hoặc thấy thiếu lượt, ghi thêm ở đây.</p></div>
    <button type="button" className="btn-primary btn-md w-full mt-2" onClick={() => setOpen(true)}><Ticket className="w-4 h-4" />Ghi lượt qua trạm</button>
    <div className="card divide-y divide-line mt-3">{!list.length && <p className="p-4 text-center text-muted text-[13.5px]">Chưa có lượt qua trạm nào trong 14 ngày.</p>}{list.map((e) => <div key={e.id} className="flex items-center gap-2 p-2.5 text-[13.5px]"><span className="flex-1 min-w-0"><b className="block text-ink truncate">{e.stationName}</b><span className="text-[12px] text-muted">{viDate(e.date)} {e.time} · {e.source === 'driver' ? 'lái xe ghi' : e.source === 'import' ? 'sao kê' : 'tự động'}{e.tripId ? '' : ' · chưa gắn chuyến'}</span></span><b className="text-ink">{num(e.amount)}</b></div>)}</div>
    <Sheet open={open} onClose={() => setOpen(false)} title="Ghi lượt qua trạm"><div className="space-y-2.5">
      <label className="field">Trạm<select className="input" value={st} onChange={(e) => { setSt(e.target.value); const x = s.etcStations.find((y) => y.id === e.target.value); if (x) setAmt(num(x.fee5)) }}><option value="">— chọn trạm —</option>{s.etcStations.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label className="field">Số tiền<input className="input" inputMode="numeric" value={amt} onChange={(e) => setAmt(fmt(e.target.value))} /></label>
      <button type="button" className="btn-primary btn-md w-full" disabled={!st || !money(amt)} onClick={() => { const x = s.etcStations.find((y) => y.id === st)!, trip = s.trips.find((tr) => tr.driverId === driver.id && tr.date === t && tr.status !== 'cancelled'); update((d) => { d.etcTxns.push({ id: uid('et'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, vehicleId: vehicle!.id, stationId: x.id, stationName: x.name, date: t, time: hhmm(), amount: money(amt), tripId: trip?.id, source: 'driver' }) }); toast('Đã ghi'); setOpen(false); setSt(''); setAmt('') }}>Lưu</button></div></Sheet>
  </div></div>)
}

/* ---------------- Báo cáo cá nhân ---------------- */
export function MyReportScreen() {
  const { s, driver, vehicle } = useDriverCtx(), t = todayISO(), nav = useNavigate()
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return d.toISOString().slice(0, 7) })
  const stat = (m: string) => { const tr = s.trips.filter((x) => x.driverId === driver.id && x.status === 'delivered' && x.date.slice(0, 7) === m), km = tr.reduce((a, x) => a + x.distanceKm, 0), fuel = s.costs.filter((c) => c.driverId === driver.id && c.type === 'fuel' && c.date.slice(0, 7) === m).reduce((a, c) => a + (c.liters ?? 0), 0); return { m, n: tr.length, km, tons: tr.reduce((a, x) => a + x.weightTons, 0), pay: tr.reduce((a, x) => a + (x.driverPay ?? 0), 0), l100: km ? (fuel / km) * 100 : 0 } }
  const rows = months.map(stat), cur = rows[rows.length - 1]
  const norm = vehicle?.fuelNormL100 ?? 0, inc = s.incidents.filter((i) => i.driverId === driver.id && i.date.slice(0, 7) === t.slice(0, 7)).length
  const loss = s.handovers.filter((h) => h.driverId === driver.id).reduce((a, h) => a + h.lines.reduce((x, l) => x + (l.lossValue ?? 0), 0), 0)
  const K = ({ l, v, warn }: { l: string; v: React.ReactNode; warn?: boolean }) => <div className="card p-3"><div className="text-[12px] text-muted">{l}</div><div className={`text-[18px] font-bold ${warn ? 'text-[var(--bad)]' : 'text-ink'}`}>{v}</div></div>
  return (<div><Header title="Báo cáo của tôi" /><div className="px-3.5 pb-4">
    <div className="grid grid-cols-2 gap-2 mt-1"><K l="Chuyến tháng này" v={cur.n} /><K l="Km / tấn" v={`${num(cur.km)} / ${num(cur.tons)}`} /><K l="Lương chuyến tạm tính" v={vnd(cur.pay)} /><K l="Ngày chạy xe / giờ lái tháng này" v={`${workDays(s, driver.id, t.slice(0, 7)).length} / ${Math.round(driveMs(s, { from: t.slice(0, 7) + '-01', to: t }, driver.id) / 3.6e6)}g`} />
      <K l={`Dầu L/100km (định mức ${num(norm, 1)})`} v={cur.l100 ? num(cur.l100, 1) : '—'} warn={!!norm && cur.l100 > norm * 1.08} /><K l="Sự cố / thiệt hại tài sản" v={`${inc} / ${vnd(loss)}`} warn={inc > 0 || loss > 0} /></div>
    {(() => { const m = t.slice(0, 7), cs = s.costs.filter((c) => c.driverId === driver.id && c.date.slice(0, 7) === m), adv = s.advances.filter((a) => a.driverId === driver.id && a.date.slice(0, 7) === m && a.status !== 'huy' && a.status !== 'tu_choi'), slip = s.payslips.filter((p) => p.driverId === driver.id).sort((a, b) => b.month.localeCompare(a.month))[0]
      return <Sec t="Chi phí · ứng tiền · lương"><div className="grid grid-cols-2 gap-2" data-testid="my-money">
        <a href="#" onClick={(e) => { e.preventDefault(); nav('/driver/chi-phi') }}><K l={`Chi phí đã ghi T${+m.slice(5)} (${cs.length} khoản)`} v={vnd(cs.reduce((a, c) => a + c.amount, 0))} /></a>
        <a href="#" onClick={(e) => { e.preventDefault(); nav('/driver/tam-ung') }}><K l={`Ứng / hoàn chi / lương T${+m.slice(5)} (${adv.length})`} v={vnd(adv.reduce((a, x) => a + x.amount, 0))} /></a>
        <a href="#" onClick={(e) => { e.preventDefault(); nav('/driver/tam-ung') }}><K l="Đang chờ duyệt" v={vnd(s.advances.filter((a) => a.driverId === driver.id && (a.status === 'cho' || a.status === 'duyet')).reduce((x, a) => x + a.amount, 0))} /></a>
        <a href="#" onClick={(e) => { e.preventDefault(); nav('/driver/luong') }}><K l={slip ? `Thực lĩnh T${+slip.month.slice(5)}` : 'Phiếu lương'} v={slip ? vnd(slip.net) : 'Chưa có'} /></a>
      </div></Sec> })()}
    <Sec t="6 tháng gần nhất"><div className="card p-2"><BarLine data={rows.map((r) => ({ m: `T${+r.m.slice(5)}`, km: r.km, pay: r.pay }))} height={180} unit={1} unitLabel="" series={[{ key: 'km', label: 'Km đã chạy', color: '#1d6ff2' }]} xLabel={(d) => String(d.m)} /></div></Sec>
    <div className="card mt-3 overflow-x-auto"><table className="tbl"><thead><tr><th className="sc">Tháng</th><th>Chuyến</th><th>Km</th><th>L/100</th><th>Lương chuyến</th></tr></thead><tbody>{[...rows].reverse().map((r) => <tr key={r.m}><td className="sc">T{+r.m.slice(5)}</td><td className="num">{r.n}</td><td className="num">{num(r.km)}</td><td className={`num ${norm && r.l100 > norm * 1.08 ? 'text-[var(--bad)]' : ''}`}>{r.l100 ? num(r.l100, 1) : '—'}</td><td className="num">{num(r.pay)}</td></tr>)}</tbody></table></div>
  </div></div>)
}

/* ---------------- Thông báo ---------------- */
export function NoticeScreen() {
  const { s, user } = useDriverCtx(), nav = useNavigate(), notes = noticeNotes(s, user).sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')))
  const unread = notes.filter((n) => !n.read).length
  const readAll = () => update((d) => { for (const n of d.notices) if (n.tenantId === s.tenant.id && n.driverId === user.driverId) n.read = true })
  return (<div><Header title="Thông báo" back /><div className="px-3.5 pb-4">
    <PushCard />
    {unread > 0 && <button type="button" className="btn-ghost btn-sm mt-1" onClick={readAll}>Đánh dấu đã đọc ({unread})</button>}
    <div className="card divide-y divide-line mt-2">{notes.map((n) => <button key={n.id} type="button" onClick={() => { update((d) => { const x = d.notices.find((y) => y.id === n.id); if (x) x.read = true }); nav(n.to) }} className="w-full text-left flex gap-2.5 p-3 min-h-11"><n.icon className="w-5 h-5 shrink-0 mt-0.5" style={{ color: n.color }} /><span className="flex-1 min-w-0"><b className={`block text-[14px] ${n.read ? 'text-muted' : 'text-ink'}`}>{n.title}</b><span className="block text-[12.5px] text-muted">{n.detail}</span><span className="block text-[11.5px] text-muted">{viDate(n.date)} {n.time}</span></span>{!n.read && <i className="w-2.5 h-2.5 rounded-full bg-[#e0262d] mt-1.5" aria-label="Chưa đọc" />}</button>)}{!notes.length && <div className="p-6 text-center text-muted">Chưa có thông báo</div>}</div>
    <p className="text-[12px] text-muted mt-2 flex items-start gap-1.5"><AlertTriangle className="w-3.5 h-3.5 mt-px" /><span>Âm báo mức <b style={{ color: LEVEL.khan.color }}>Khẩn</b> vẫn kêu trong giờ yên lặng. Chỉnh âm thanh ở Tôi → Âm báo.</span></p>
  </div></div>)
}
function PushCard() {
  const [on, setOn] = useState(() => typeof Notification !== 'undefined' && Notification.permission === 'granted' && getPrefs().push), [msg, setMsg] = useState('')
  if (on && !msg) return null
  return <div className="card p-3 mt-1 text-[13px]" data-testid="push-card">{!on ? <><b className="text-ink">Nhận thông báo cả khi đóng app</b><p className="text-muted">Lệnh mới, tin nhắn của chủ, duyệt ứng tiền, giấy tờ sắp hết hạn.</p>
    <button type="button" className="btn-primary btn-md w-full mt-2" data-testid="push-enable" onClick={async () => { const r = await enablePush(); setPrefs({ push: r.ok }); setOn(r.ok); setMsg(r.msg) }}>Bật thông báo</button></> : <p className="text-[var(--ok)]" data-testid="push-msg">{msg}</p>}</div>
}
/** Việc người điều xe giao cho tôi: xem hạn, bấm “Đã xong”. */
export function TaskScreen() {
  const { s, user } = useDriverCtx(), t = todayISO()
  const mine = s.tasks.filter((x) => x.driverId === user.driverId).sort((a, b) => (a.status === b.status ? (a.due ?? '').localeCompare(b.due ?? '') : a.status === 'open' ? -1 : 1))
  const done = (id: string, st: 'open' | 'done') => { update((d) => { const x = d.tasks.find((y) => y.id === id); if (x) { x.status = st; x.updatedAt = Date.now(); x.synced = false } }); if (st === 'done') toast('Đã báo xong việc') }
  return (<div><Header title="Việc được giao" back /><div className="px-3.5 pb-4">
    <div className="card divide-y divide-line mt-2">{mine.map((x) => <div key={x.id} className="p-3 flex items-start gap-2.5">
      <div className="flex-1 min-w-0"><b className={`block text-[14.5px] ${x.status === 'done' ? 'line-through text-muted' : 'text-ink'}`}>{x.title}</b>{x.detail && <span className="block text-[13px] text-muted">{x.detail}</span>}{x.due && <span className={`block text-[12.5px] ${x.status === 'open' && x.due < t ? 'text-[var(--bad)] font-semibold' : 'text-muted'}`}>Hạn {viDate(x.due)}{x.status === 'open' && x.due < t ? ' · quá hạn' : ''}</span>}</div>
      {x.status === 'open' ? <button type="button" className="btn-primary btn-md shrink-0" onClick={() => done(x.id, 'done')}><CheckCircle2 className="w-4 h-4" />Đã xong</button> : <button type="button" className="btn-ghost btn-sm shrink-0" onClick={() => done(x.id, 'open')}>Chưa xong</button>}
    </div>)}{!mine.length && <p className="p-6 text-center text-muted text-[13.5px]">Chưa có việc nào được giao</p>}</div>
  </div></div>)
}
export { Camera }
