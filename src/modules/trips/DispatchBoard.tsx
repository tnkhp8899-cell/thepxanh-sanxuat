// Bảng điều xe theo ngày: kéo thẻ chuyến thả vào xe (đổi xe + lái xe chính của xe) hoặc vào lái xe (chỉ đổi lái xe).
// Điện thoại: bấm thẻ → chọn xe / lái xe / ngày. Cảnh báo trùng giờ, nghỉ phép, hết hạn giấy tờ, quá tải, xe đang sửa.
import { useMemo, useState, type DragEvent } from 'react'
import { useSearchParams } from 'react-router'
import { AlertTriangle, ChevronLeft, ChevronRight, Lock, Truck, User } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { update } from '../../core/store'
import { notify } from '../../core/notify'
import { addDays, todayISO, viDate } from '../../core/format'
import { Sheet, toast } from '../../ui/kit'
import { TRIP_STATUS } from './service'
import { conflicts, span, type Warn } from './dispatch'
import type { Trip } from '../../core/types'

type Move = { t: Trip; vid: string; did?: string; date: string; warns: Warn[] }
export default function DispatchBoard() {
  const { s } = useOwnerCtx()
  const [sp0] = useSearchParams(), [date, setDate] = useState(/^\d{4}-\d{2}-\d{2}$/.test(sp0.get('day') ?? '') ? sp0.get('day')! : todayISO()), [pick, setPick] = useState<Trip | null>(null), [pd, setPd] = useState(''), [mv, setMv] = useState<Move | null>(null), [over, setOver] = useState('')
  const trips = useMemo(() => s.trips.filter((t) => t.date === date && t.status !== 'cancelled').sort((a, b) => a.departAt.localeCompare(b.departAt)), [s.trips, date])
  const orphan = trips.filter((t) => !s.vehicles.some((v) => v.id === t.vehicleId))
  const dn = (id?: string) => s.drivers.find((d) => d.id === id)?.name ?? '—'
  const doMove = (m: Move) => {
    const { t, vid, did, date: nd } = m, prevD = t.driverId
    update((d) => { const x = d.trips.find((y) => y.id === t.id); if (x) Object.assign(x, { vehicleId: vid, driverId: did ?? x.driverId, date: nd, updatedAt: Date.now(), synced: false }) })
    const v = s.vehicles.find((x) => x.id === vid), code = t.orderNo ?? t.code
    if (did && did !== prevD) {
      notify({ tenantId: s.tenant.id, driverId: did, level: 'cao', title: `Bạn được giao chuyến ${code}`, body: `${t.from} → ${t.to} · ${viDate(nd)} ${t.departAt} · xe ${v?.plate ?? ''}`, to: '/driver' }, { local: false })
      if (prevD) notify({ tenantId: s.tenant.id, driverId: prevD, level: 'cao', title: `Chuyến ${code} đã chuyển cho lái xe khác`, body: `${t.from} → ${t.to} · ${viDate(t.date)}`, to: '/driver' }, { local: false })
    } else if (did && (vid !== t.vehicleId || nd !== t.date)) notify({ tenantId: s.tenant.id, driverId: did, level: 'cao', title: `Chuyến ${code} đổi ${vid !== t.vehicleId ? `sang xe ${v?.plate ?? ''}` : `sang ngày ${viDate(nd)}`}`, body: `${t.from} → ${t.to} · ${viDate(nd)} ${t.departAt}`, to: '/driver' }, { local: false })
    toast(`Đã giao ${code} cho xe ${v?.plate ?? ''} · ${dn(did ?? t.driverId)}${nd !== t.date ? ` · ngày ${viDate(nd)}` : ''}`)
    setMv(null); setPick(null)
  }
  const tryMove = (t: Trip, vid: string, did: string | undefined, nd = t.date) => {
    if (t.status !== 'pending') return toast('Chuyến đã chạy / đã giao – không đổi được', 'err')
    if (vid === t.vehicleId && (did ?? t.driverId) === t.driverId && nd === t.date) return
    const warns = conflicts(s, t, vid, did ?? t.driverId, nd), m = { t, vid, did, date: nd, warns }
    if (warns.length) setMv(m); else doMove(m)
  }
  const drop = (e: DragEvent, vid?: string, did?: string) => {
    e.preventDefault(); setOver(''); const t = s.trips.find((x) => x.id === e.dataTransfer.getData('text/plain')); if (!t) return
    if (vid) tryMove(t, vid, s.vehicles.find((v) => v.id === vid)?.driverId ?? t.driverId); else if (did) tryMove(t, t.vehicleId, did)
  }
  const dz = (k: string) => ({ onDragOver: (e: DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== k) setOver(k) }, onDragLeave: () => setOver((o) => (o === k ? '' : o)) })
  const card = (t: Trip) => {
    const locked = t.status !== 'pending', st = TRIP_STATUS[t.status]
    return <div key={t.id} data-testid="board-trip" data-id={t.id} draggable={!locked} onDragStart={(e) => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move' }}
      onClick={() => { if (locked) return toast('Chuyến đã chạy / đã giao – không đổi được', 'err'); setPick(t); setPd(t.date) }} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') { setPick(t); setPd(t.date) } }}
      className={`shrink-0 w-[188px] rounded-lg border px-2.5 py-1.5 text-[12px] leading-snug bg-white select-none ${locked ? 'opacity-75 cursor-not-allowed border-line' : 'cursor-grab active:cursor-grabbing border-[#c9d6ee] hover:border-primary shadow-sm'}`}>
      <div className="flex items-center gap-1"><b className="text-[12.5px] truncate">{t.orderNo ?? t.code}</b>{locked && <Lock className="w-3 h-3 text-muted shrink-0" />}<span className={`ml-auto pill ${t.status === 'running' ? 'pill-info' : t.status === 'delivered' ? 'pill-ok' : 'pill-warn'} !text-[10.5px]`}>{st.label}</span></div>
      <div className="truncate">{t.from} → {t.to}</div><div className="text-muted truncate">{t.departAt}–{t.etaAt || '?'} · {t.weightTons} t · {dn(t.driverId)}</div>
    </div>
  }
  const rowWarn = (vid: string) => { const ts = trips.filter((t) => t.vehicleId === vid), sp = ts.map(span); return ts.some((_, i) => sp.some((y, j) => j !== i && sp[i][0] < y[1] && y[0] < sp[i][1])) }
  return (
    <div className="space-y-3" data-testid="dispatch-board">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Ngày trước" className="btn-ghost !w-10 !h-10 !p-0 grid place-items-center" onClick={() => setDate(addDays(date, -1))}><ChevronLeft className="w-4 h-4" /></button>
        <input type="date" aria-label="Ngày điều xe" className="input !w-auto" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <button type="button" aria-label="Ngày sau" className="btn-ghost !w-10 !h-10 !p-0 grid place-items-center" onClick={() => setDate(addDays(date, 1))}><ChevronRight className="w-4 h-4" /></button>
        <span className="text-[13px] text-muted">{trips.length} chuyến · {trips.filter((t) => t.status === 'pending').length} chờ chạy</span>
        <span className="text-[12px] text-muted w-full sm:w-auto sm:ml-auto">Kéo thẻ chuyến thả vào xe hoặc lái xe · trên điện thoại: bấm thẻ để chọn</span>
      </div>
      <div className="card p-2.5"><div className="text-[12px] text-muted mb-1.5 flex items-center gap-1"><User className="w-3.5 h-3.5" />Thả vào lái xe để đổi lái xe (giữ nguyên xe)</div>
        <div className="flex gap-1.5 overflow-x-auto no-sb pb-0.5">{s.drivers.map((d) => { const n = trips.filter((t) => t.driverId === d.id).length, k = 'd:' + d.id, leave = s.leaves.some((l) => l.driverId === d.id && l.status === 'duyet' && l.from <= date && l.to >= date)
          return <div key={d.id} data-testid="drv-drop" data-did={d.id} {...dz(k)} onDrop={(e) => drop(e, undefined, d.id)} className={`shrink-0 rounded-full border px-3 h-9 flex items-center gap-1.5 text-[12.5px] ${over === k ? 'border-primary bg-[#eaf1ff]' : 'border-line bg-white'} ${leave ? 'opacity-60' : ''}`}><b>{d.name}</b><span className="text-muted">{n} chuyến{leave ? ' · nghỉ' : ''}</span></div> })}</div></div>
      <div className="card divide-y divide-line">
        {s.vehicles.map((v) => { const ts = trips.filter((t) => t.vehicleId === v.id), k = 'v:' + v.id, bad = rowWarn(v.id)
          return <div key={v.id} data-testid="veh-row" data-vid={v.id} {...dz(k)} onDrop={(e) => drop(e, v.id)} className={`flex flex-col sm:flex-row gap-2 p-2.5 min-h-[70px] transition-colors ${over === k ? 'bg-[#eaf1ff]' : ''}`}>
            <div className="sm:w-[150px] shrink-0 flex sm:block items-center gap-2"><div className="flex items-center gap-1.5"><Truck className="w-4 h-4 text-primary" /><b className="text-[13.5px]">{v.plate}</b></div>
              <div className="text-[12px] text-muted">{dn(v.driverId)} · {ts.length} chuyến</div>{bad && <div className="text-[11.5px] text-[#d9262c] flex items-center gap-1" data-testid="row-conflict"><AlertTriangle className="w-3.5 h-3.5" />Trùng giờ</div>}</div>
            <div className="flex gap-1.5 overflow-x-auto no-sb flex-1 items-start">{ts.length ? ts.map(card) : <div className="text-[12px] text-muted self-center px-2">Xe trống – thả chuyến vào đây</div>}</div>
          </div> })}
        {!!orphan.length && <div className="p-2.5"><div className="text-[12.5px] font-semibold text-[#c25e0c] mb-1.5">Chuyến chưa có xe hợp lệ</div><div className="flex gap-1.5 overflow-x-auto no-sb">{orphan.map(card)}</div></div>}
      </div>
      <Sheet open={!!pick && !mv} onClose={() => setPick(null)} title={`Giao chuyến ${pick?.orderNo ?? pick?.code ?? ''}`}>
        {pick && <div className="space-y-3" data-testid="pick-sheet">
          <p className="text-[13px] text-muted">{pick.from} → {pick.to} · {pick.departAt}–{pick.etaAt || '?'} · {pick.weightTons} tấn</p>
          <label className="text-[13px] block">Ngày chạy<input type="date" aria-label="Ngày chạy" className="input mt-1" value={pd} onChange={(e) => setPd(e.target.value)} /></label>
          <div><div className="text-[12.5px] font-semibold mb-1">Chọn xe (lái xe chính của xe nhận chuyến)</div><div className="grid gap-1.5">{s.vehicles.map((v) => { const w = conflicts(s, pick, v.id, v.driverId ?? pick.driverId, pd), cur = v.id === pick.vehicleId
            return <button key={v.id} type="button" data-testid="pick-veh" data-vid={v.id} onClick={() => tryMove(pick, v.id, v.driverId ?? pick.driverId, pd)} className={`text-left rounded-lg border px-3 py-2 min-h-11 text-[13px] ${cur ? 'border-primary bg-[#f2f6fd]' : 'border-line'}`}><b>{v.plate}</b> · {dn(v.driverId)}{cur ? ' · đang giao' : ''}{w.length ? <span className={`block text-[11.5px] ${w.some((x) => x.level === 'bad') ? 'text-[#d9262c]' : 'text-[#c25e0c]'}`}>⚠ {w.map((x) => x.text).join(' · ')}</span> : <span className="block text-[11.5px] text-[#15803d]">Trống, không vướng gì</span>}</button> })}</div></div>
          <div><div className="text-[12.5px] font-semibold mb-1">Hoặc chỉ đổi lái xe</div><div className="flex flex-wrap gap-1.5">{s.drivers.map((d) => <button key={d.id} type="button" data-testid="pick-drv" onClick={() => tryMove(pick, pick.vehicleId, d.id, pd)} className={`rounded-full border px-3 min-h-10 text-[13px] ${d.id === pick.driverId ? 'border-primary bg-[#f2f6fd]' : 'border-line'}`}>{d.name}</button>)}</div></div>
        </div>}
      </Sheet>
      <Sheet open={!!mv} onClose={() => setMv(null)} title="Cảnh báo khi giao chuyến">
        {mv && <div className="space-y-3" data-testid="dispatch-warn">
          <ul className="space-y-1.5">{mv.warns.map((w) => <li key={w.k} data-testid="warn-item" className={`rounded-lg px-3 py-2 text-[13px] ${w.level === 'bad' ? 'bg-[#fdecec] text-[#b42318]' : 'bg-[#fff6ec] text-[#b45309]'}`}>{w.text}</li>)}</ul>
          <div className="flex gap-2"><button type="button" className="btn-ghost btn-md flex-1" onClick={() => setMv(null)}>Chọn lại</button><button type="button" data-testid="dispatch-confirm" className="btn-primary btn-md flex-1" onClick={() => doMove(mv)}>Vẫn giao</button></div>
        </div>}
      </Sheet>
    </div>
  )
}
