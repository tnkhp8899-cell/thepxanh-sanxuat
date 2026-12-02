// Biểu đồ SVG nhẹ dùng chung (cột+đường cho báo cáo; cột/đường/tròn %/thanh ngang cho trợ lý và tổng quan) – không thư viện ngoài.
import { useLayoutEffect, useRef, useState } from 'react'
import type { Chart } from '../modules/ai/tools'
import { fmtVal } from '../modules/ai/tools'
import { num } from '../core/format'

// ---------- Biểu đồ cột + đường (báo cáo, tổng quan, app lái xe) ----------
type Row = Record<string, unknown>
export interface Series { key: string; label: string; color: string; type?: 'bar' | 'line' }
function useWidth(def = 640): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(def)
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return
    const f = () => setW(Math.max(260, Math.round(el.clientWidth) || def)); f()
    const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect()
  }, [def])
  return [ref, w]
}
function niceStep(x: number) { const p = 10 ** Math.floor(Math.log10(Math.max(1, x))), n = x / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p }
export function BarLine<T extends Row>({ data, series, height = 220, xLabel, unit = 1e6, unitLabel = 'tr' }: { data: T[]; series: Series[]; height?: number; xLabel: (d: T, i: number) => string; unit?: number; unitLabel?: string }) {
  const [hov, setHov] = useState<number | null>(null), [ref, W] = useWidth()
  const H = height, P = { l: 46, r: 8, t: 10, b: 26 }
  const vals = data.flatMap((d) => series.map((s) => Number(d[s.key] ?? 0)))
  const mx = Math.max(1, ...vals), mn = Math.min(0, ...vals), step = niceStep((mx - mn) / 4)
  const top = Math.ceil(mx / step) * step, bot = Math.floor(mn / step) * step
  const y = (v: number) => P.t + ((top - v) / (top - bot || 1)) * (H - P.t - P.b)
  const gw = (W - P.l - P.r) / Math.max(1, data.length), bars = series.filter((s) => s.type !== 'line')
  const bw = Math.min(28, (gw * 0.72) / Math.max(1, bars.length)), every = Math.ceil(data.length / Math.max(3, Math.floor((W - P.l) / 44)))
  const ticks: number[] = []; for (let v = top; v >= bot - 1e-6; v -= step) ticks.push(v)
  return (
    <div className="relative" ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label={series.map((s) => s.label).join(', ')} onMouseLeave={() => setHov(null)}>
        {ticks.map((t) => <g key={t}><line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeDasharray={t === 0 ? '' : '3 4'} /><text x={P.l - 6} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--color-muted)">{num(t / unit)}{unitLabel}</text></g>)}
        {data.map((d, i) => <g key={i} onMouseEnter={() => setHov(i)} onClick={() => setHov(i)}>
          <rect x={P.l + i * gw} y={P.t} width={gw} height={H - P.t - P.b} fill={hov === i ? 'color-mix(in srgb, var(--color-primary) 8%, transparent)' : 'transparent'} />
          {bars.map((s, j) => { const v = Number(d[s.key] ?? 0), x = P.l + i * gw + (gw - bw * bars.length) / 2 + j * bw; return <rect key={s.key} x={x} y={Math.min(y(v), y(0))} width={bw - 2} height={Math.max(1, Math.abs(y(v) - y(0)))} rx="3" fill={v < 0 ? '#dc2626' : s.color} /> })}
          {i % every === 0 && <text x={P.l + i * gw + gw / 2} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--color-muted)">{xLabel(d, i)}</text>}
        </g>)}
        {series.filter((s) => s.type === 'line').map((s) => { const pts = data.map((d, i) => d[s.key] == null ? null : `${P.l + i * gw + gw / 2},${y(Number(d[s.key]))}`).filter(Boolean); return <polyline key={s.key} points={pts.join(' ')} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 4px color-mix(in srgb, ${s.color} 60%, transparent))` }} /> })}
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted mt-1 px-1">{series.map((s) => <span key={s.key} className="inline-flex items-center gap-1.5"><i className="inline-block w-3 h-3 rounded-sm" style={{ background: s.color, height: s.type === 'line' ? 3 : 12 }} />{s.label}</span>)}</div>
      {hov != null && data[hov] && <div className="absolute top-1 right-1 card shadow-lg rounded-xl px-3 py-2 text-[12px] pointer-events-none"><b className="block text-ink">{xLabel(data[hov], hov)}</b>{series.map((s) => data[hov][s.key] != null && <span key={s.key} className="block" style={{ color: s.color }}>{s.label}: <b>{num(Number(data[hov][s.key]) / unit, 1)}{unitLabel}</b></span>)}</div>}
    </div>
  )
}

// ---------- Biểu đồ nhỏ ----------
export const PAL = ['#1d6ff2', '#f59e0b', '#16a34a', '#ef4444', '#7c3aed', '#0d9488', '#db2777', '#64748b']
export const TONE: Record<string, string> = { ok: 'text-[#16a34a]', bad: 'text-[#dc2626]', warn: 'text-[#d97706]', muted: 'text-muted' }
const short = (v: number, u?: Chart['unit']) => u === 'vnd' ? (Math.abs(v) >= 1e9 ? `${(v / 1e9).toFixed(1)}tỷ` : Math.abs(v) >= 1e6 ? `${Math.round(v / 1e6)}tr` : Math.abs(v) >= 1e3 ? `${Math.round(v / 1e3)}k` : String(Math.round(v))) : fmtVal(v, u)

export function Bars({ c }: { c: Chart }) {
  const W = 340, H = 150, P = { l: 34, r: 6, t: 8, b: 22 }, all = c.series.flatMap((s) => s.data), max = Math.max(0, ...all), min = Math.min(0, ...all), rng = max - min || 1
  const y = (v: number) => P.t + (H - P.t - P.b) * (1 - (v - min) / rng), gw = (W - P.l - P.r) / c.labels.length, bw = Math.min(22, (gw - 6) / c.series.length)
  const ticks = [max, (max + min) / 2, min].filter((v, i, a) => a.indexOf(v) === i)
  return <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={c.series.map((s) => s.name).join(', ')}>
    {ticks.map((t) => <g key={t}><line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} className="stroke-line" strokeDasharray="3 3" /><text x={P.l - 4} y={y(t) + 3} textAnchor="end" className="fill-muted text-[9px]">{short(t, c.unit)}</text></g>)}
    {c.labels.map((l, i) => <g key={l + i}>
      {c.series.map((s, j) => { const v = s.data[i] ?? 0, x = P.l + gw * i + (gw - bw * c.series.length) / 2 + bw * j; return <rect key={j} x={x} y={Math.min(y(v), y(0))} width={bw - 2} height={Math.max(1, Math.abs(y(v) - y(0)))} rx={3} fill={v < 0 ? '#ef4444' : s.color ?? PAL[j]} className="ai-bar-in"><title>{`${s.name} ${l}: ${fmtVal(v, c.unit)}`}</title></rect> })}
      <text x={P.l + gw * i + gw / 2} y={H - 6} textAnchor="middle" className="fill-muted text-[9.5px]">{l.length > 11 ? l.slice(0, 10) + '…' : l}</text></g>)}
  </svg>
}
export function Line({ c }: { c: Chart }) {
  const W = 340, H = 150, P = { l: 34, r: 8, t: 10, b: 22 }, all = c.series.flatMap((s) => s.data), max = Math.max(0, ...all) || 1, min = Math.min(0, ...all), rng = max - min || 1
  const x = (i: number) => P.l + ((W - P.l - P.r) * i) / Math.max(1, c.labels.length - 1), y = (v: number) => P.t + (H - P.t - P.b) * (1 - (v - min) / rng)
  return <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={c.series.map((s) => s.name).join(', ')}>
    <defs>{c.series.map((s, j) => <linearGradient key={j} id={`g${j}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.color ?? PAL[j]} stopOpacity=".28" /><stop offset="1" stopColor={s.color ?? PAL[j]} stopOpacity="0" /></linearGradient>)}</defs>
    {[max, min].map((t) => <g key={t}><line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} className="stroke-line" strokeDasharray="3 3" /><text x={P.l - 4} y={y(t) + 3} textAnchor="end" className="fill-muted text-[9px]">{short(t, c.unit)}</text></g>)}
    {c.series.map((s, j) => { const pts = s.data.map((v, i) => `${x(i)},${y(v)}`).join(' '); return <g key={j}><polygon points={`${x(0)},${y(min)} ${pts} ${x(s.data.length - 1)},${y(min)}`} fill={`url(#g${j})`} /><polyline points={pts} fill="none" stroke={s.color ?? PAL[j]} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />{s.data.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={3.2} fill={s.color ?? PAL[j]}><title>{`${c.labels[i]}: ${fmtVal(v, c.unit)}`}</title></circle>)}</g> })}
    {c.labels.map((l, i) => <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted text-[9.5px]">{l}</text>)}
  </svg>
}
export function Pie({ c, colors, count }: { c: Chart; colors?: string[]; count?: boolean }) {
  const col = (i: number) => colors?.[i] ?? PAL[i % PAL.length]
  const d = c.series[0].data, tot = d.reduce((a, v) => a + v, 0) || 1; let a0 = -Math.PI / 2
  const arcs = d.map((v, i) => { const a1 = a0 + (v / tot) * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0, R = 52, r = 32, p = (a: number, rr: number) => `${60 + rr * Math.cos(a)},${60 + rr * Math.sin(a)}`; const path = v >= tot ? `M60,8 A52,52 0 1,1 59.99,8 L59.99,28 A32,32 0 1,0 60,28 Z` : `M${p(a0, R)} A${R},${R} 0 ${large},1 ${p(a1, R)} L${p(a1, r)} A${r},${r} 0 ${large},0 ${p(a0, r)} Z`; a0 = a1; return { path, i } })
  return <div className="flex items-center gap-3"><svg viewBox="0 0 120 120" className="w-[118px] h-[118px] shrink-0" role="img" aria-label={c.labels.join(', ')}>{arcs.map(({ path, i }) => <path key={i} d={path} fill={col(i)}><title>{`${c.labels[i]}: ${fmtVal(d[i], c.unit)}`}</title></path>)}<text x="60" y="64" textAnchor="middle" className="fill-ink text-[12px] font-bold">{short(tot, c.unit)}</text></svg>
    <ul className="min-w-0 flex-1 space-y-1 text-[12px]">{c.labels.map((l, i) => d[i] > 0 && <li key={l} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: col(i) }} /><span className="truncate">{l}</span><span className="ml-auto font-semibold tabular-nums">{count ? `${num(d[i])} · ` : ''}{Math.round((d[i] / tot) * 100)}%</span></li>)}</ul></div>
}
export function HBar({ c }: { c: Chart }) {
  const s = c.series[0], max = Math.max(1, ...s.data.map(Math.abs))
  return <ul className="space-y-1.5">{c.labels.map((l, i) => { const v = s.data[i]; return <li key={l + i} className="text-[12px]"><div className="flex justify-between gap-2"><span className="truncate">{l}</span><b className={`tabular-nums ${v < 0 ? 'text-[#dc2626]' : ''}`}>{fmtVal(v, c.unit)}</b></div><div className="h-2 rounded-full bg-[color-mix(in_srgb,var(--color-line)_70%,transparent)] overflow-hidden"><div className="h-full rounded-full ai-bar-in" style={{ width: `${(Math.abs(v) / max) * 100}%`, background: v < 0 ? '#ef4444' : s.color ?? PAL[0] }} /></div></li> })}</ul>
}
