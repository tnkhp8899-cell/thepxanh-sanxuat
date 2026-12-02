import { lazy, Suspense, useState } from 'react'
import { useSearchParams } from 'react-router'
import { History } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { Card, Dot, VehicleRows } from '../../ui/owner'
import { MapView } from '../../ui/LazyMaps'
import { countByStatus, STATUS, getPos, subscribeSim, getTick } from './service'
import type { VehicleStatus } from '../../core/types'
import { useSyncExternalStore } from 'react'
import { viDate, num } from '../../core/format'
import { useLiveGps, withLive, agoText, LIVE_FRESH, etaOf } from '../gps/live'
import { hhmm } from '../gps/replay'

const ReplayPanel = lazy(() => import('../gps/ReplayPanel'))
export default function MapPage() {
  const { s } = useOwnerCtx(), [sp, setSp] = useSearchParams()
  const [filter, setFilter] = useState<VehicleStatus | 'all'>('all'), [q, setQ] = useState(''), [sel, setSel] = useState<string>()
  useSyncExternalStore(subscribeSim, getTick)
  const live = useLiveGps(), vs = withLive(s.vehicles, live)
  const c = countByStatus(vs)
  const list = vs.filter((v) => (filter === 'all' || v.status === filter) && (v.plate + v.routeLabel).toLowerCase().includes(q.toLowerCase()))
  const v = vs.find((x) => x.id === sel), lv = sel ? live[sel] : undefined, p = sel ? getPos(sel) : undefined, d = v && s.drivers.find((x) => x.id === v.driverId)
  const rp = sp.get('replay'), rt = sp.get('trip') || undefined
  if (rp != null || rt) return <Suspense fallback={<div className="card h-[60vh] animate-pulse" />}><ReplayPanel s={s} vehicleId={rp || undefined} tripId={rt} day={sp.get('day') || undefined} onClose={() => setSp({})} /></Suspense>
  const info = v && <>

          <div className="flex justify-between items-center"><b className="text-[15px]">{v.plate}</b><span className={STATUS[v.status].text}>{STATUS[v.status].label}</span></div>
          <div className="text-muted">{v.model} · {v.capacityTons} tấn</div>
          <div className="grid grid-cols-2 gap-1 mt-2"><span>Tài xế</span><b className="text-right">{d?.name}</b><span>Lộ trình</span><b className="text-right truncate">{v.routeLabel}</b><span>Tốc độ</span><b className="text-right">{v.status === 'running' ? `${p?.speed ?? v.speed} km/h` : '0 km/h'}</b><span>Toạ độ</span><b className="text-right">{p ? `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}` : '—'}</b><span>Odo</span><b className="text-right">{num(v.odometerKm)} km</b><span>Đăng kiểm</span><b className="text-right">{viDate(v.registrationDue)}</b></div>
          {(() => { const rt = v ? s.trips.find((t) => t.vehicleId === v.id && t.status === 'running') : undefined; if (!rt) return null
            if (rt.arrivedAt) return <div className="text-[12.5px] mt-2 text-[#15803d] font-semibold" data-testid="map-eta">{rt.code}: đã đến điểm giao {hhmm(rt.arrivedAt)}</div>
            const e = lv && Date.now() - lv.at < LIVE_FRESH && rt.destLat != null && rt.destLng != null ? etaOf(lv, { lat: rt.destLat, lng: rt.destLng }, lv.avg30) : null
            return e ? <div className="text-[12.5px] mt-2" data-testid="map-eta">{rt.code} → {rt.to}: còn ~{String(e.km).replace('.', ',')} km · dự kiến đến <b>{hhmm(e.at)}</b></div> : null })()}
          <button type="button" data-testid="replay-open" className="btn-ghost btn-sm mt-2 w-full flex items-center justify-center gap-1.5" onClick={() => setSp({ replay: v.id })}><History className="w-4 h-4" />Xem lại hành trình hôm nay</button>
          {lv && Date.now() - lv.at < 24 * 3600e3 ? <div data-testid="map-live-src" className={`text-[11.5px] mt-2 ${Date.now() - lv.at < LIVE_FRESH ? 'text-[#15803d]' : 'text-muted'}`}>Nguồn: GPS điện thoại lái xe · {agoText(lv.at)}{lv.acc ? ` · sai số ~${lv.acc} m` : ''}</div>
            : <div className="text-[11px] text-muted mt-2">Chưa có GPS: vị trí theo lần cập nhật gần nhất. Lái xe bấm "Nhận chuyến"/"Lái tiếp" trên app thì xe hiện trực tiếp ở đây.</div>}
  </>
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-3 lg:items-start" data-testid="map-page">
      <Card className="overflow-hidden h-[240px] sm:h-[300px] lg:h-[360px]" bodyClass="relative">
        <div className="absolute inset-0"><MapView vehicles={list} selectedId={sel} onSelect={(x) => setSel(x.id)} zoom={8.6} fit trackOf={sel} /></div>
        <div className="absolute top-3 left-3 right-14 lg:right-auto flex gap-2 overflow-x-auto no-sb lg:flex-wrap pb-1">
          {(['all', 'running', 'stopped', 'warning', 'offline'] as const).map((k) => <button key={k} onClick={() => setFilter(k)} className={`shrink-0 whitespace-nowrap px-3 h-8 rounded-full text-[12.5px] shadow-sm border flex items-center gap-1.5 ${filter === k ? 'bg-primary text-white border-primary' : 'bg-white border-line'}`}>{k !== 'all' && <Dot color={STATUS[k].color} size={8} />}{k === 'all' ? `Tất cả (${s.vehicles.length})` : `${STATUS[k].label} (${c[k]})`}</button>)}
        </div>
      </Card>
      <div className="flex flex-col gap-3 min-w-0">
      {v && <div className="card p-3.5 text-[13px] fade-in" data-testid="map-vehicle-info">{info}</div>}
      <Card title={`Danh sách xe (${list.length})`} bodyClass="flex flex-col min-h-0">
        <div className="px-3 pb-2"><input className="input" placeholder="Tìm biển số, tuyến…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="max-h-[300px] overflow-auto scroll-thin border-t border-line"><VehicleRows vehicles={list} s={s} selectedId={sel} onSelect={(x) => setSel(x.id)} /></div>
      </Card>
      </div>
    </div>
  )
}
