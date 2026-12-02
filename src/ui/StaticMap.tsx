// Bản đồ tĩnh nhẹ: ghép vài ô ảnh nền + chấm vị trí xe, không chạy bộ vẽ bản đồ (nhanh trên điện thoại).
// Chạm vào để mở bản đồ trực tiếp.
import { useLayoutEffect, useRef, useState } from 'react'
import { MapPinned } from 'lucide-react'
import type { Vehicle } from '../core/types'
import { STATUS, getPos } from '../modules/vehicles/service'

const TILE = 256
const project = (lng: number, lat: number, z: number) => {
  const n = TILE * 2 ** z, s = Math.sin((lat * Math.PI) / 180)
  return [((lng + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]
}

export default function StaticMap({ vehicles, center, zoom, onOpen }: { vehicles: Vehicle[]; center: [number, number]; zoom: number; onOpen: () => void }) {
  const box = useRef<HTMLButtonElement>(null)
  const [size, setSize] = useState<[number, number]>([0, 0])
  useLayoutEffect(() => {
    const el = box.current!
    const ro = new ResizeObserver(() => setSize([el.clientWidth, el.clientHeight]))
    ro.observe(el); setSize([el.clientWidth, el.clientHeight])
    return () => ro.disconnect()
  }, [])
  const z = Math.round(zoom), [w, h] = size
  const [cx, cy] = project(center[0], center[1], z)
  const x0 = cx - w / 2, y0 = cy - h / 2
  const tiles: { x: number; y: number }[] = []
  if (w && h) for (let tx = Math.floor(x0 / TILE); tx <= Math.floor((x0 + w) / TILE); tx++) for (let ty = Math.floor(y0 / TILE); ty <= Math.floor((y0 + h) / TILE); ty++) tiles.push({ x: tx, y: ty })
  return (
    <button ref={box} type="button" data-noripple onClick={onOpen} className="static-map block">
      {tiles.map((t) => <img key={`${t.x}-${t.y}`} alt="" decoding="async" loading="lazy" draggable={false} src={`https://tile.openstreetmap.org/${z}/${t.x}/${t.y}.png`} style={{ left: t.x * TILE - x0, top: t.y * TILE - y0 }} />)}
      {w > 0 && vehicles.map((v) => {
        const p = getPos(v.id) ?? { lng: v.lng, lat: v.lat }
        const [px, py] = project(p.lng, p.lat, z)
        const l = px - x0, tp = py - y0
        if (l < 0 || tp < 0 || l > w || tp > h) return null
        return <span key={v.id} className="sm-dot" style={{ left: l, top: tp, background: STATUS[v.status].color }} />
      })}
      <span className="absolute left-1/2 bottom-3 -translate-x-1/2 inline-flex items-center gap-2 h-11 px-4 rounded-full bg-primary text-white text-[14px] font-semibold shadow-lg whitespace-nowrap"><MapPinned className="w-4 h-4" />Chạm để xem trực tiếp</span>
      <span className="absolute right-1 bottom-0.5 text-[10px] sm-credit px-1 rounded">© OpenStreetMap</span>
    </button>
  )
}
