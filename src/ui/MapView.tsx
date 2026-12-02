import { useEffect, useRef, useState } from 'react'
import { ErrorState } from './kit'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
maplibregl.setWorkerUrl(workerUrl)
import type { Vehicle } from '../core/types'
import { getPos, subscribeSim } from '../modules/vehicles/service'
import { STATUS } from '../modules/vehicles/service'
import { COOP, embedMap, whenStyle } from './mapUx'
import { call } from '../core/api'
import { segmentsGeo, hhmm, type TP } from '../modules/gps/replay'

// Nền bản đồ: dữ liệu OpenStreetMap, kiểu "Positron" sáng của CARTO (giống mẫu thiết kế)
// Bản đồ nền: dữ liệu OpenStreetMap qua OpenFreeMap (miễn phí, không cần API key).
// Nếu không tải được kiểu vector thì tự chuyển sang ảnh nền OSM chuẩn.
export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron'
export const OSM_RASTER: maplibregl.StyleSpecification = {
  version: 8,
  sources: { osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap contributors', maxzoom: 19 } },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
}
export function withFallback(m: maplibregl.Map) {
  let swapped = false
  m.on('load', () => {
    // Tên địa danh tiếng Việt + thu gọn chú thích bản quyền
    for (const l of m.getStyle().layers ?? []) if (l.type === 'symbol' && m.getLayoutProperty(l.id, 'text-field')) {
      try { m.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:vi'], ['get', 'name']]) } catch { /* ignore */ }
    }
    m.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
  })
  m.on('error', (e) => { if (!swapped && !m.isStyleLoaded() && String(e.error?.message ?? '').match(/style|fetch|Failed/i)) { swapped = true; m.setStyle(OSM_RASTER) } })
}
const TRUCK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="white"><path d="M2 6.5A1.5 1.5 0 0 1 3.5 5h10A1.5 1.5 0 0 1 15 6.5V8h3.2a1.5 1.5 0 0 1 1.2.6l2.3 3.1c.2.3.3.6.3.9V16a1 1 0 0 1-1 1h-1.1a2.5 2.5 0 0 1-4.8 0H9.4a2.5 2.5 0 0 1-4.8 0H3a1 1 0 0 1-1-1V6.5Zm13 3V12h4.6l-1.6-2.2a.5.5 0 0 0-.4-.3H15ZM7 15.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm10 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>'

export function markerEl(color: string, size = 34, label?: string) {
  const el = document.createElement('div')
  el.className = 'fp-marker'
  el.style.cssText = `width:${size}px;height:${size}px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;cursor:pointer;`
  el.innerHTML = TRUCK
  if (label) el.title = label
  return el
}

interface Props { vehicles: Vehicle[]; center?: [number, number]; zoom?: number; onSelect?: (v: Vehicle) => void; selectedId?: string; className?: string; showZoom?: boolean; fit?: boolean; mapRef?: React.MutableRefObject<maplibregl.Map | null>; trackOf?: string; trackHours?: number }
export default function MapView({ vehicles, center = [106.05, 21.02], zoom = 7.6, onSelect, selectedId, className = '', showZoom = true, fit = false, mapRef, trackOf, trackHours = 3 }: Props) {
  const fitted = useRef(false)
  const box = useRef<HTMLDivElement>(null), map = useRef<maplibregl.Map | null>(null)
  const markers = useRef(new Map<string, maplibregl.Marker>())
  const popup = useRef<maplibregl.Popup | null>(null)
  const [fail, setFail] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const m = new maplibregl.Map({ container: box.current!, style: MAP_STYLE, center, zoom, attributionControl: false, dragRotate: false, pitchWithRotate: false, ...COOP })
    embedMap(m)
    // Attribution bottom-left so its collapse on load does not shift the zoom buttons (CLS)
    m.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left')
    if (showZoom) m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
    withFallback(m)
    // Không tải được nền bản đồ (mất mạng…) → báo rõ nguyên nhân + Thử lại
    const t = window.setTimeout(() => { if (!m.isStyleLoaded()) setFail(navigator.onLine ? 'Máy chủ bản đồ không phản hồi (mạng chậm hoặc bị chặn).' : 'Thiết bị đang mất kết nối mạng.') }, 12000)
    m.once('load', () => { clearTimeout(t); setFail('') })
    map.current = m; if (mapRef) mapRef.current = m
    const mk = markers.current
    return () => { clearTimeout(t); m.remove(); mk.clear() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt])

  useEffect(() => {
    const m = map.current!
    // Lần đầu có xe: thu phóng vừa đủ để thấy mọi xe
    if (fit && !fitted.current && vehicles.length) {
      fitted.current = true
      const pts = vehicles.map((v) => getPos(v.id) ?? { lng: v.lng, lat: v.lat }).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && (p.lat || p.lng))
      if (pts.length) { const b = new maplibregl.LngLatBounds([pts[0].lng, pts[0].lat], [pts[0].lng, pts[0].lat]); pts.forEach((p) => b.extend([p.lng, p.lat])); m.fitBounds(b, { padding: { top: 70, bottom: 50, left: 50, right: 70 }, maxZoom: 11, duration: 0 }) }
    }
    const ids = new Set(vehicles.map((v) => v.id))
    markers.current.forEach((mk, id) => { if (!ids.has(id)) { mk.remove(); markers.current.delete(id) } })
    vehicles.forEach((v) => {
      let mk = markers.current.get(v.id)
      const p = getPos(v.id) ?? { lng: v.lng, lat: v.lat }
      if (!mk) {
        const el = markerEl(STATUS[v.status].color, 28, v.plate)
        el.addEventListener('click', (e) => { e.stopPropagation(); onSelect?.(v); showPopup(v) })
        mk = new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m)
        markers.current.set(v.id, mk)
      } else (mk.getElement().style.background = STATUS[v.status].color)
    })
    function showPopup(v: Vehicle) {
      const p = getPos(v.id)
      popup.current?.remove()
      popup.current = new maplibregl.Popup({ offset: 20, closeButton: false }).setLngLat([p?.lng ?? v.lng, p?.lat ?? v.lat])
        .setHTML(`<div style="font:13px system-ui"><b>${v.plate}</b> · <span style="color:${STATUS[v.status].color}">${STATUS[v.status].label}</span><br>${v.routeLabel}<br>${v.status === 'running' ? `${p?.speed ?? v.speed} km/h` : ''}</div>`).addTo(m)
    }
  }, [vehicles, onSelect, attempt])

  useEffect(() => subscribeSim(() => {
    markers.current.forEach((mk, id) => { const p = getPos(id); if (p) mk.setLngLat([p.lng, p.lat]) })
  }), [])

  useEffect(() => {
    if (!selectedId) return
    const p = getPos(selectedId)
    if (p) map.current?.flyTo({ center: [p.lng, p.lat], zoom: 10.5, duration: 800 })
    markers.current.forEach((mk, id) => (mk.getElement().style.transform += '', mk.getElement().style.outline = id === selectedId ? '3px solid #1d5fe0' : 'none'))
  }, [selectedId])

  // Xe đang chọn: vẽ đường đã đi trong vài giờ gần nhất (GPS điện thoại), tô màu theo tốc độ, có điểm bắt đầu.
  const [track, setTrack] = useState<TP[]>([])
  useEffect(() => {
    setTrack([]); fitTrack.current = undefined; if (!trackOf) return
    let dead = false
    const load = () => call<{ pts: TP[] }>('GET', `/gps/track?v=${encodeURIComponent(trackOf)}&from=${Date.now() - trackHours * 3600e3}&to=${Date.now() + 60e3}`).then((r) => { if (!dead) setTrack(r.pts ?? []) }, () => {})
    load(); const t = window.setInterval(load, 60e3)
    return () => { dead = true; clearInterval(t) }
  }, [trackOf, trackHours])
  const startMk = useRef<maplibregl.Marker | null>(null), fitTrack = useRef<string | undefined>(undefined)
  useEffect(() => {
    const m = map.current; if (!m) return
    const draw = () => {
      const geo = segmentsGeo(track), src = m.getSource('live-trk') as maplibregl.GeoJSONSource | undefined
      if (src) src.setData(geo)
      else {
        m.addSource('live-trk', { type: 'geojson', data: geo })
        m.addLayer({ id: 'live-trk-casing', type: 'line', source: 'live-trk', paint: { 'line-color': '#fff', 'line-width': 7 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
        m.addLayer({ id: 'live-trk', type: 'line', source: 'live-trk', paint: { 'line-color': ['get', 'color'], 'line-width': 4 }, layout: { 'line-cap': 'round', 'line-join': 'round' } })
      }
      startMk.current?.remove(); startMk.current = null
      if (track.length > 1) {
        const el = document.createElement('div'); el.dataset.testid = 'live-track-start'
        el.style.cssText = 'background:#1d5fe0;color:#fff;font:600 11px system-ui;padding:2px 6px;border-radius:10px;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);white-space:nowrap'
        el.textContent = 'Từ ' + hhmm(track[0].at); el.title = `Điểm đầu của ${trackHours} giờ gần nhất`
        startMk.current = new maplibregl.Marker({ element: el }).setLngLat([track[0].lng, track[0].lat]).addTo(m)
      }
      m.getContainer().dataset.trackPts = String(track.length)
      if (track.length > 1 && fitTrack.current !== trackOf) {
        fitTrack.current = trackOf
        const b = new maplibregl.LngLatBounds([track[0].lng, track[0].lat], [track[0].lng, track[0].lat]); track.forEach((p) => b.extend([p.lng, p.lat]))
        const cur = trackOf ? getPos(trackOf) : undefined; if (cur) b.extend([cur.lng, cur.lat])
        m.fitBounds(b, { padding: 50, maxZoom: 14, duration: 600 })
      }
    }
    return whenStyle(m, draw)
  }, [track, trackHours, attempt])

  return <div className={`relative w-full h-full ${className}`}><div ref={box} className="!absolute inset-0" />{fail && <div className="absolute inset-0 z-10 bg-[#eef1f5]"><ErrorState compact title="Không tải được bản đồ" cause={fail} onRetry={() => { setFail(''); setAttempt((a) => a + 1) }} /></div>}</div>
}
