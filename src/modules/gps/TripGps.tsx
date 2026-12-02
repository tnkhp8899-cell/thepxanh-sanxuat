// Khối GPS trong chuyến (văn phòng): điểm giao + hàng rào địa lý, giờ đến dự kiến, link theo dõi cho khách, xem lại hành trình.
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { History, MapPin, Search, Share2 } from 'lucide-react'
import type { Trip } from '../../core/types'
import { call } from '../../core/api'
import { getDB, syncNow, update } from '../../core/store'
import { toast } from '../../ui/kit'
import { useLiveGps, etaOf, agoText, LIVE_FRESH } from './live'
import { hhmm } from './replay'

const parseLL = (s: string) => { const m = s.match(/(-?\d{1,2}\.\d+)\s*[,; ]\s*(-?\d{1,3}\.\d+)/); return m ? { lat: +m[1], lng: +m[2] } : null }
export function TripGps({ t }: { t: Trip }) {
  const nav = useNavigate(), live = useLiveGps(t.status === 'running')
  const [ll, setLl] = useState(t.destLat != null ? `${t.destLat}, ${t.destLng}` : ''), [rad, setRad] = useState(String(t.geoRadiusM || 300)), [asCus, setAsCus] = useState(true)
  const [busy, setBusy] = useState(''), [url, setUrl] = useState(''), [exp, setExp] = useState(0)
  const l = live[t.vehicleId], fresh = l && l.trip_id === t.id && Date.now() - l.at < LIVE_FRESH
  const eta = fresh && t.destLat != null && t.destLng != null && !t.arrivedAt ? etaOf(l, { lat: t.destLat, lng: t.destLng }, l.avg30) : null
  const find = async () => {
    const cu = getDB().customers.find((c) => c.id === t.customerId), q = t.deliveryAddress || cu?.address || t.to
    setBusy('geo'); try { const r = await call<{ found: boolean; lat?: number; lng?: number; label?: string }>('GET', '/geocode?q=' + encodeURIComponent(q)); if (r.found) { setLl(`${r.lat}, ${r.lng}`); toast('Tìm thấy: ' + (r.label ?? '').slice(0, 80)) } else toast('Không tìm thấy địa chỉ – dán toạ độ từ Google Maps', 'err') } catch (e) { toast((e as Error).message, 'err') } finally { setBusy('') }
  }
  const save = () => {
    const p = parseLL(ll); if (!p) return toast('Toạ độ dạng "20.94, 106.33" (bấm giữ điểm trên Google Maps để sao chép)', 'err')
    const r = Math.max(100, Math.min(3000, Number(rad) || 300))
    update((d) => { const x = d.trips.find((y) => y.id === t.id); if (x) Object.assign(x, { destLat: p.lat, destLng: p.lng, geoRadiusM: r, updatedAt: Date.now(), synced: false }); const c = asCus && d.customers.find((y) => y.id === t.customerId); if (c && c.lat == null) Object.assign(c, { lat: p.lat, lng: p.lng, updatedAt: Date.now(), synced: false }) })
    toast(`Đã lưu điểm giao · xe vào trong ${r} m sẽ tự báo "Đã đến"`)
  }
  const share = async () => {
    setBusy('share')
    try {
      await syncNow()
      const r = await call<{ url: string; exp: number }>('POST', '/theo-doi-link', { tripId: t.id, hours: 24 }); setUrl(r.url); setExp(r.exp)
      document.documentElement.dataset.trackUrl = r.url
      const text = `Theo dõi xe giao hàng ${t.orderNo ?? t.code} (vị trí và giờ đến dự kiến, link hết hạn sau 24 giờ)`
      if (navigator.share) await navigator.share({ title: 'Theo dõi xe giao hàng', text, url: r.url }).catch(() => {})
      else { await navigator.clipboard?.writeText(r.url).catch(() => {}); toast('Đã sao chép link theo dõi') }
    } catch (e) { toast((e as Error).message, 'err') } finally { setBusy('') }
  }
  const open = t.status === 'running' || t.status === 'pending'
  return <div className="card p-3 space-y-2.5" data-testid="trip-gps">
    <b className="text-[13.5px] text-ink">GPS chuyến</b>
    {t.status === 'running' && <p className="text-[13px]" data-testid="trip-eta">{t.arrivedAt ? <span className="text-[var(--ok)] font-semibold">Đã đến điểm giao lúc {hhmm(t.arrivedAt)}{t.arrivedBy === 'geofence' ? ' (tự động theo GPS)' : ' (lái xe báo)'}</span>
      : eta ? <>Còn khoảng <b>{String(eta.km).replace('.', ',')} km</b> · dự kiến đến <b>{hhmm(eta.at)}</b> <span className="text-muted">(vị trí {agoText(l.at)})</span></> : fresh ? <>Vị trí xe {agoText(l.at)} · nhập điểm giao để tính giờ đến</> : <span className="text-muted">Chưa có GPS của chuyến (lái xe cần mở app khi chạy)</span>}</p>}
    {open && <div className="space-y-1.5">
      <label className="text-[12.5px] text-muted block">Toạ độ điểm giao (vĩ độ, kinh độ)
        <div className="flex gap-1.5 mt-1"><input className="input flex-1 min-w-0" aria-label="Toạ độ điểm giao" placeholder="20.94, 106.33" value={ll} onChange={(e) => setLl(e.target.value)} />
          <button type="button" className="btn-ghost btn-sm shrink-0 flex items-center gap-1" disabled={busy === 'geo'} onClick={find}><Search className="w-4 h-4" />Tìm theo địa chỉ</button></div></label>
      <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
        <label className="flex items-center gap-1.5">Bán kính<select aria-label="Bán kính" className="input !h-9 !w-auto" value={rad} onChange={(e) => setRad(e.target.value)}>{[150, 300, 500, 1000, 2000].map((x) => <option key={x} value={x}>{x >= 1000 ? `${x / 1000} km` : `${x} m`}</option>)}</select></label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={asCus} onChange={(e) => setAsCus(e.target.checked)} />Lưu làm điểm giao mặc định của khách</label>
        <button type="button" data-testid="dest-save" className="btn-primary btn-sm flex items-center gap-1 ml-auto" onClick={save}><MapPin className="w-4 h-4" />Lưu điểm giao</button>
      </div>
      <p className="text-[11.5px] text-muted">Xe vào trong bán kính → app lái xe tự báo "Đã đến" và gửi thông báo cho điều xe.</p>
    </div>}
    <div className="flex flex-wrap gap-2">
      {open && <button type="button" data-testid="track-share" className="btn-ghost btn-sm flex items-center gap-1.5" disabled={busy === 'share'} onClick={share}><Share2 className="w-4 h-4" />Gửi link theo dõi cho khách</button>}
      <button type="button" data-testid="trip-replay" className="btn-ghost btn-sm flex items-center gap-1.5" onClick={() => nav(`/owner/dieu-khien/ban-do?trip=${encodeURIComponent(t.id)}`)}><History className="w-4 h-4" />Xem lại hành trình</button>
    </div>
    {url && <p className="text-[12px] break-all" data-testid="track-url">Link (hết hạn {new Date(exp).toLocaleString('vi-VN')}): <a className="text-primary" href={url} target="_blank" rel="noreferrer">{url}</a><br /><span className="text-muted">Khách chỉ thấy vị trí xe và giờ đến dự kiến – không thấy biển số, lái xe, hàng hoá, giá.</span></p>}
  </div>
}
