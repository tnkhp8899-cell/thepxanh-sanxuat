// Xem lại hành trình theo chuyến hoặc theo xe trong ngày: đường đi màu theo tốc độ, điểm dừng, thanh trượt phát lại.
import { useEffect, useMemo, useState } from 'react'
import { Pause, Play, X } from 'lucide-react'
import { call } from '../../core/api'
import { ReplayMap } from '../../ui/LazyMaps'
import { findStops, trackStats, SPEED_BANDS, hhmm, dayStart, type TP } from './replay'
import type { Scoped } from '../../core/store'
import { todayISO, num } from '../../core/format'
import { CITIES } from '../../core/geo'

export default function ReplayPanel({ s, vehicleId, tripId, day: day0, onClose }: { s: Scoped; vehicleId?: string; tripId?: string; day?: string; onClose: () => void }) {
  const trip0 = tripId ? s.trips.find((t) => t.id === tripId) : undefined
  const [vid, setVid] = useState(vehicleId || trip0?.vehicleId || s.vehicles[0]?.id || ''), [day, setDay] = useState(day0 || trip0?.date || todayISO()), [tid, setTid] = useState(tripId || '')
  const [pts, setPts] = useState<TP[] | null>(null), [err, setErr] = useState(''), [idx, setIdx] = useState(0), [play, setPlay] = useState(false)
  const v = s.vehicles.find((x) => x.id === vid), trip = tid ? s.trips.find((t) => t.id === tid) : undefined
  const dayTrips = s.trips.filter((t) => t.vehicleId === vid && t.date === day)
  useEffect(() => {
    let dead = false; setPts(null); setErr(''); setIdx(0); setPlay(false)
    const q = tid ? `t=${encodeURIComponent(tid)}` : `v=${encodeURIComponent(vid)}&from=${dayStart(day)}&to=${dayStart(day) + 864e5}`
    call<{ pts: TP[] }>('GET', '/gps/track?' + q).then((r) => { if (!dead) setPts(r.pts) }, (e: Error) => { if (!dead) setErr(e.message || 'Không tải được hành trình') })
    return () => { dead = true }
  }, [vid, day, tid])
  const stops = useMemo(() => findStops(pts ?? []), [pts]), st = useMemo(() => trackStats(pts ?? []), [pts])
  useEffect(() => { if (!play || !pts?.length) return; const t = setInterval(() => setIdx((i) => { if (i >= pts.length - 1) { setPlay(false); return i } return i + 1 }), Math.max(40, 6000 / pts.length)); return () => clearInterval(t) }, [play, pts])
  // Chuyến để so tuyến kế hoạch: chuyến đang chọn, hoặc chuyến duy nhất của xe trong ngày
  const pt = trip ?? (dayTrips.length === 1 ? dayTrips[0] : undefined), cus = pt?.customerId ? s.customers.find((c) => c.id === pt.customerId) : undefined
  const destLL = pt?.destLat != null && pt.destLng != null ? { lat: pt.destLat, lng: pt.destLng } : cus?.lat != null && cus.lng != null ? { lat: cus.lat, lng: cus.lng } : undefined
  const p = pts?.[idx], dest = destLL
  const plan = useMemo(() => {
    if (!pt) return undefined
    const a = CITIES[pt.from] ?? (pts?.length ? [pts[0].lng, pts[0].lat] as [number, number] : undefined)
    const b = destLL ? [destLL.lng, destLL.lat] as [number, number] : CITIES[pt.to]
    if (!a || !b) return undefined
    const via = (pt.stops ?? []).map((x) => ({ x, c: CITIES[x.trim()] })).filter((v) => v.c)
    return { pts: [a, ...via.map((v) => v.c), b], labels: [pt.from, ...via.map((v) => v.x), pt.to] }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pt?.id, pt?.from, pt?.to, (pt?.stops ?? []).join('|'), destLL?.lat, destLL?.lng, pts?.[0]?.at])
  const dur = pts && pts.length > 1 ? (pts[pts.length - 1].at - pts[0].at) / 60e3 : 0
  return (
    <div className="card overflow-hidden" data-testid="replay">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 border-b border-line">
        <b className="text-[15px] mr-1">Xem lại hành trình</b>
        <select aria-label="Xe" className="input !h-9 !w-auto" value={vid} onChange={(e) => { setVid(e.target.value); setTid('') }}>{s.vehicles.map((x) => <option key={x.id} value={x.id}>{x.plate}</option>)}</select>
        <input aria-label="Ngày" type="date" className="input !h-9 !w-auto" value={day} onChange={(e) => { setDay(e.target.value); setTid('') }} />
        <select aria-label="Chuyến" className="input !h-9 !w-auto max-w-[220px]" value={tid} onChange={(e) => setTid(e.target.value)}><option value="">Cả ngày</option>{(trip && !dayTrips.includes(trip) ? [trip, ...dayTrips] : dayTrips).map((t) => <option key={t.id} value={t.id}>{t.code} · {t.from} → {t.to}</option>)}</select>
        <button type="button" aria-label="Đóng xem lại" className="ml-auto hit" onClick={onClose}><X className="w-5 h-5" /></button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-px bg-line text-[12.5px]" data-testid="replay-stats">
        {[['Quãng đường', `${num(Math.round(st.km * 10) / 10)} km`], ['Thời gian', dur ? `${Math.floor(dur / 60)}g${String(Math.round(dur % 60)).padStart(2, '0')}` : '–'], ['Điểm dừng ≥5′', String(stops.length)], ['Tốc độ tối đa', `${st.maxSpeed} km/h`], ['Lần > 80 km/h', String(st.over80)]].map(([k, x]) => <div key={k} className="bg-white px-3 py-2 last:col-span-2 sm:last:col-span-1"><div className="text-muted">{k}</div><b className={`text-[15px] ${k === 'Lần > 80 km/h' && st.over80 ? 'text-[#d9262c]' : ''}`}>{x}</b></div>)}
      </div>
      <div className="relative h-[240px] sm:h-[300px] lg:h-[360px]" data-testid="replay-frame">
        {pts?.length ? <ReplayMap pts={pts} stops={stops} idx={idx} dest={dest} plan={plan} /> : <div className="absolute inset-0 grid place-items-center text-muted text-[13px] bg-[#eef1f5] px-6 text-center" data-testid="replay-empty">{err || (pts ? `Không có điểm GPS cho ${v?.plate ?? 'xe'} ${tid ? 'trong chuyến này' : 'ngày này'}. GPS chỉ ghi khi lái xe đang chạy chuyến / đang lái trên app.` : 'Đang tải hành trình…')}</div>}
      </div>
      {!!pts?.length && <div className="px-3 py-2.5 space-y-2">
        <div className="flex items-center gap-2">
          <button type="button" data-testid="replay-play" aria-label={play ? 'Tạm dừng' : 'Phát lại'} className="btn-primary !w-10 !h-10 !p-0 grid place-items-center shrink-0" onClick={() => { if (idx >= pts.length - 1) setIdx(0); setPlay(!play) }}>{play ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}</button>
          <input data-testid="replay-slider" aria-label="Thời điểm" type="range" min={0} max={pts.length - 1} value={idx} onChange={(e) => { setPlay(false); setIdx(+e.target.value) }} className="flex-1 accent-[#1d5fe0] h-10" />
        </div>
        {p && <div className="text-[13px]" data-testid="replay-info"><b>{hhmm(p.at)}</b> · {Math.round(p.speed)} km/h · đã đi {num(Math.round(st.cum[idx] * 10) / 10)} km{p.trip_id && !tid ? ` · chuyến ${s.trips.find((t) => t.id === p.trip_id)?.code ?? ''}` : ''}</div>}
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-muted">{SPEED_BANDS.map((b) => <span key={b.color} className="flex items-center gap-1"><i className="inline-block w-4 h-1.5 rounded" style={{ background: b.color }} />{b.label}</span>)}<span className="flex items-center gap-1"><i className="inline-block w-3 h-3 rounded-full bg-[#7c3aed]" />Điểm dừng</span>{plan && <span className="flex items-center gap-1" data-testid="replay-plan-legend"><i className="inline-block w-5 border-t-[3px] border-dashed border-[#6b7280]" />Tuyến kế hoạch</span>}<span className="flex items-center gap-1">➤ Chiều đi</span></div>
        {!!stops.length && <div className="border-t border-line pt-2"><div className="text-[12.5px] font-semibold mb-1">Điểm dừng</div><div className="grid sm:grid-cols-2 gap-1">{stops.map((x, k) => <button key={k} type="button" data-testid="replay-stop" onClick={() => { setPlay(false); setIdx(x.i) }} className="text-left text-[12.5px] px-2 py-1.5 rounded-lg hover:bg-[#f2f5fa] min-h-9"><b className="text-[#7c3aed]">P{k + 1}</b> {hhmm(x.from)}–{hhmm(x.to)} · {x.min} phút · <a className="text-primary" href={`https://www.google.com/maps?q=${x.lat},${x.lng}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>vị trí</a></button>)}</div></div>}
      </div>}
    </div>
  )
}
