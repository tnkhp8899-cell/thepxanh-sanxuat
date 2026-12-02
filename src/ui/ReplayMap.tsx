// Bản đồ xem lại hành trình: đường đi THỰC TẾ (nối các điểm GPS theo thời gian, tô màu theo tốc độ, mũi tên chiều đi),
// tuyến KẾ HOẠCH (nét đứt, đường bộ từ OSRM qua các điểm dừng → điểm giao) để so sánh, điểm dừng, xe chạy theo thanh trượt.
import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { MAP_STYLE, withFallback, markerEl } from './MapView'
import { segmentsGeo, hhmm, type TP, type Stop } from '../modules/gps/replay'
import { COOP, embedMap, whenStyle } from './mapUx'
maplibregl.setWorkerUrl(workerUrl)

type LL = [number, number]
/** Mũi tên chỉ chiều đi (vẽ bằng canvas, không tải ảnh ngoài). */
function arrowImg() {
  const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'; g.strokeStyle = 'rgba(16,34,63,.85)'; g.lineWidth = 2; g.lineJoin = 'round'
  g.beginPath(); g.moveTo(6, 5); g.lineTo(19, 12); g.lineTo(6, 19); g.lineTo(9, 12); g.closePath(); g.fill(); g.stroke()
  return g.getImageData(0, 0, 24, 24)
}
const planCache = new Map<string, LL[]>()
async function osrm(wps: LL[]): Promise<LL[]> {
  const k = wps.map((p) => p.map((x) => x.toFixed(4)).join(',')).join(';')
  if (planCache.has(k)) return planCache.get(k)!
  let out: LL[] = wps
  try { const j = await (await fetch(`https://router.project-osrm.org/route/v1/driving/${k}?overview=full&geometries=geojson`)).json(); const c = j.routes?.[0]?.geometry?.coordinates; if (c?.length > 1) out = c } catch { /* mất mạng → nối thẳng các điểm */ }
  planCache.set(k, out); return out
}
export default function ReplayMap({ pts, stops, idx, dest, plan }: { pts: TP[]; stops: Stop[]; idx: number; dest?: { lat: number; lng: number }; plan?: { pts: LL[]; labels: string[] } }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<maplibregl.Map | null>(null), car = useRef<maplibregl.Marker | null>(null), extra = useRef<maplibregl.Marker[]>([])
  useEffect(() => {
    const m = new maplibregl.Map({ container: box.current!, style: MAP_STYLE, center: [106, 21], zoom: 8, attributionControl: false, dragRotate: false, ...COOP })
    embedMap(m)
    m.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left'); m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
    withFallback(m); map.current = m
    return () => { m.remove(); map.current = null }
  }, [])
  useEffect(() => {
    const m = map.current; if (!m) return
    const draw = () => {
      const geo = segmentsGeo(pts), whole = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: pts.map((p) => [p.lng, p.lat]) } }
      const src = m.getSource('trk') as maplibregl.GeoJSONSource | undefined
      if (src) src.setData(geo)
      else { m.addSource('trk', { type: 'geojson', data: geo }); m.addLayer({ id: 'trk-casing', type: 'line', source: 'trk', paint: { 'line-color': '#fff', 'line-width': 8 }, layout: { 'line-cap': 'round', 'line-join': 'round' } }); m.addLayer({ id: 'trk', type: 'line', source: 'trk', paint: { 'line-color': ['get', 'color'], 'line-width': 5 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        if (!m.hasImage('fp-arrow')) m.addImage('fp-arrow', arrowImg())
        m.addSource('trk-line', { type: 'geojson', data: whole })
        m.addLayer({ id: 'trk-dir', type: 'symbol', source: 'trk-line', layout: { 'symbol-placement': 'line', 'symbol-spacing': 90, 'icon-image': 'fp-arrow', 'icon-size': 0.75, 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-rotation-alignment': 'map' } }) }
      ;(m.getSource('trk-line') as maplibregl.GeoJSONSource | undefined)?.setData(whole)
      m.getContainer().dataset.trackPts = String(pts.length)
      extra.current.forEach((x) => x.remove()); extra.current = []
      const pin = (html: string, bg: string, ll: [number, number], title: string) => { const el = document.createElement('div'); el.style.cssText = `background:${bg};color:#fff;font:600 11px system-ui;padding:2px 6px;border-radius:10px;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);white-space:nowrap`; el.textContent = html; el.title = title; el.dataset.testid = 'replay-pin'; extra.current.push(new maplibregl.Marker({ element: el }).setLngLat(ll).addTo(m)) }
      if (pts.length) { pin('Đi ' + hhmm(pts[0].at), '#1d5fe0', [pts[0].lng, pts[0].lat], 'Điểm xuất phát'); pin('Cuối ' + hhmm(pts[pts.length - 1].at), '#111827', [pts[pts.length - 1].lng, pts[pts.length - 1].lat], 'Điểm cuối') }
      stops.forEach((s, k) => pin(`P${k + 1} · ${s.min}′`, '#7c3aed', [s.lng, s.lat], `Dừng ${s.min} phút (${hhmm(s.from)}–${hhmm(s.to)})`))
      if (dest) pin('Điểm giao', '#c2410c', [dest.lng, dest.lat], 'Điểm giao hàng')
      if (pts.length) { const b = new maplibregl.LngLatBounds([pts[0].lng, pts[0].lat], [pts[0].lng, pts[0].lat]); pts.forEach((p) => b.extend([p.lng, p.lat])); if (dest) b.extend([dest.lng, dest.lat]); m.fitBounds(b, { padding: 60, maxZoom: 15, duration: 0 }) }
    }
    return whenStyle(m, draw)
  }, [pts, stops, dest])
  // Tuyến kế hoạch (nét đứt) để so với đường đi thực tế
  const planKey = plan ? plan.pts.map((p) => p.join(',')).join(';') : ''
  useEffect(() => {
    const m = map.current; if (!m) return
    let dead = false; const pm: maplibregl.Marker[] = []
    const draw = async () => {
      const wps = plan?.pts ?? [], coords = wps.length > 1 ? await osrm(wps) : []
      if (dead) return
      const geo = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: coords } }
      const src = m.getSource('plan') as maplibregl.GeoJSONSource | undefined
      if (src) src.setData(geo)
      else m.addLayer({ id: 'plan', type: 'line', source: { type: 'geojson', data: geo }, paint: { 'line-color': '#6b7280', 'line-width': 3.5, 'line-opacity': 0.9, 'line-dasharray': [2, 2] }, layout: { 'line-cap': 'butt', 'line-join': 'round' } }, m.getLayer('trk-casing') ? 'trk-casing' : undefined)
      m.getContainer().dataset.planPts = String(coords.length)
      wps.slice(1, -1).forEach((p, k) => { const el = document.createElement('div'); el.style.cssText = 'width:12px;height:12px;border-radius:50%;background:#fff;border:3px solid #6b7280'; el.title = 'Điểm dừng kế hoạch: ' + (plan?.labels[k + 1] ?? ''); pm.push(new maplibregl.Marker({ element: el }).setLngLat(p).addTo(m)) })
    }
    const off = whenStyle(m, () => { void draw() })
    return () => { dead = true; off(); pm.forEach((x) => x.remove()) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planKey])
  useEffect(() => {
    const m = map.current, p = pts[Math.min(idx, pts.length - 1)]; if (!m || !p) return
    if (!car.current) car.current = new maplibregl.Marker({ element: markerEl('#1d5fe0', 30, 'Vị trí xe') }).setLngLat([p.lng, p.lat]).addTo(m)
    else car.current.setLngLat([p.lng, p.lat])
  }, [idx, pts])
  return <div className="relative w-full h-full"><div ref={box} className="!absolute inset-0" data-testid="replay-map" /></div>
}
