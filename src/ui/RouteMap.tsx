import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MAP_STYLE, withFallback } from './MapView'
import { CITIES, curve } from '../core/geo'
import { COOP, embedMap } from './mapUx'

const pin = (color: string, label: string) => {
  const el = document.createElement('div')
  el.style.cssText = 'display:flex;flex-direction:column;align-items:center;'
  el.innerHTML = `<svg width="30" height="38" viewBox="0 0 24 30"><path d="M12 0C5.4 0 0 5.2 0 11.7 0 20.4 12 30 12 30s12-9.6 12-18.3C24 5.2 18.6 0 12 0z" fill="${color}"/><circle cx="12" cy="11.5" r="4.6" fill="#fff"/></svg><b style="font:700 13px system-ui;color:#10223f;text-shadow:0 0 3px #fff,0 0 3px #fff;margin-top:-2px">${label}</b>`
  return el
}
const truck = () => {
  const el = document.createElement('div')
  el.style.cssText = 'width:34px;height:22px;border-radius:7px;background:#1d2b44;border:2px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center'
  el.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="#fff"><path d="M2 6.5A1.5 1.5 0 0 1 3.5 5h10A1.5 1.5 0 0 1 15 6.5V8h3.2l3.5 4.6V16a1 1 0 0 1-1 1h-1.1a2.5 2.5 0 0 1-4.8 0H9.4a2.5 2.5 0 0 1-4.8 0H3a1 1 0 0 1-1-1z"/></svg>'
  return el
}

/** Bản đồ lộ trình chuyến: lấy đường thật từ OSRM (OpenStreetMap), lỗi/mất mạng thì vẽ đường cong ước lượng. */
export default function RouteMap({ from, to, progress = 0.45 }: { from: string; to: string; progress?: number }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const a = CITIES[from] ?? CITIES['Hà Nội'], b = CITIES[to] ?? CITIES['Bắc Ninh']
    const m = new maplibregl.Map({ container: box.current!, style: MAP_STYLE, bounds: [[Math.min(a[0], b[0]), Math.min(a[1], b[1])], [Math.max(a[0], b[0]), Math.max(a[1], b[1])]], fitBoundsOptions: { padding: { top: 40, bottom: 34, left: 40, right: 50 } }, attributionControl: { compact: true }, dragRotate: false, ...COOP })
    embedMap(m)
    withFallback(m)
    let coords: [number, number][] = curve(a, b, 30)
    const truckMk = new maplibregl.Marker({ element: truck() })
    const draw = () => {
      const geo = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: coords } }
      const src = m.getSource('route') as maplibregl.GeoJSONSource | undefined
      if (src) src.setData(geo)
      else { m.addSource('route', { type: 'geojson', data: geo }); m.addLayer({ id: 'route-casing', type: 'line', source: 'route', paint: { 'line-color': '#fff', 'line-width': 7 }, layout: { 'line-cap': 'round', 'line-join': 'round' } }); m.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': '#1d5fe0', 'line-width': 4 }, layout: { 'line-cap': 'round', 'line-join': 'round' } }) }
      truckMk.setLngLat(coords[Math.floor(coords.length * progress)]).addTo(m)
    }
    m.on('load', () => {
      draw()
      new maplibregl.Marker({ element: pin('#1d5fe0', from), anchor: 'bottom', offset: [0, 18] }).setLngLat(a).addTo(m)
      new maplibregl.Marker({ element: pin('#f57c1f', to), anchor: 'bottom', offset: [0, 18] }).setLngLat(b).addTo(m)
      if (navigator.onLine) fetch(`https://router.project-osrm.org/route/v1/driving/${a[0]},${a[1]};${b[0]},${b[1]}?overview=simplified&geometries=geojson`)
        .then((r) => r.json()).then((j) => { const c = j.routes?.[0]?.geometry?.coordinates; if (c?.length) { coords = c; draw() } }).catch(() => {})
    })
    return () => m.remove()
  }, [from, to, progress])
  return <div ref={box} className="w-full h-full" />
}
