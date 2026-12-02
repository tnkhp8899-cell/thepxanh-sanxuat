import { useEffect, useRef } from 'react'
import { RotateCw } from 'lucide-react'

export default function SignaturePad({ value, onChange }: { value?: string; onChange: (dataUrl?: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), drawing = useRef(false), last = useRef<[number, number] | null>(null)
  useEffect(() => {
    const c = ref.current!, r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1
    c.width = r.width * dpr; c.height = r.height * dpr
    const g = c.getContext('2d')!; g.scale(dpr, dpr); g.lineWidth = 2.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#111'
    if (value) { const img = new Image(); img.onload = () => g.drawImage(img, 0, 0, r.width, r.height); img.src = value }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const pt = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as [number, number] }
  const clear = () => { const c = ref.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); onChange(undefined) }
  return (
    <div className="relative border border-line rounded-lg bg-white h-[72px]">
      <canvas ref={ref} className="w-full h-full touch-none" aria-label="Khung ký tên"
        onPointerDown={(e) => { drawing.current = true; last.current = pt(e); ref.current!.setPointerCapture(e.pointerId) }}
        onPointerMove={(e) => { if (!drawing.current) return; const g = ref.current!.getContext('2d')!, p = pt(e); g.beginPath(); g.moveTo(...last.current!); g.lineTo(...p); g.stroke(); last.current = p }}
        onPointerUp={() => { drawing.current = false; onChange(ref.current!.toDataURL('image/png')) }} />
      {!value && <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-[#94a3b8] pointer-events-none">Khách hàng ký vào đây</span>}
      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-3 text-sm text-[#475569]">
        <button type="button" className="hit px-2" onClick={clear}>Xóa</button>
        <button type="button" className="w-8 h-8 -m-2 flex items-center justify-center" onClick={clear} aria-label="Ký lại"><RotateCw className="w-4 h-4" /></button>
      </div>
    </div>
  )
}
