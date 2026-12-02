// Tổng quan dùng chung (tầng 1) cho mọi mục: chọn kỳ Ngày/Tuần/Tháng/Năm/Tuỳ chọn → ô số liệu có so sánh kỳ trước,
// biểu đồ cột theo thời gian, biểu đồ tròn %, bản đồ (nếu có vị trí). Chỉ số liệu thật; không có thì ghi "Chưa có dữ liệu".
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from 'lucide-react'
import type { Vehicle } from '../core/types'
import { num, trieu } from '../core/format'
import { BarLine, Pie } from './charts'
import { MapView } from './LazyMaps'
import { Card } from './owner'
import { PKIND_LABEL, usePeriod, type PKind, type Span } from './period'

export type Unit = 'vnd' | 'num' | 'pct' | 'km' | 'l' | 'h' | 'diem'
export interface Metric { k: string; label: string; unit?: Unit; better?: 'up' | 'down'; color?: string; icon?: LucideIcon; get: (s: Span) => number; chart?: boolean; line?: boolean; to?: string; sub?: (s: Span) => string }
export interface Donut { title: string; unit?: Unit; get: (s: Span) => { label: string; value: number }[]; to?: string }
export const fmtU = (v: number, u: Unit = 'num') => u === 'vnd' ? trieu(v) : u === 'pct' ? `${num(v, 1)}%` : u === 'km' ? `${num(v)} km` : u === 'l' ? `${num(v)} lít` : u === 'h' ? `${num(v, 1)} giờ` : u === 'diem' ? `${num(v, 0)} điểm` : num(v)
const COLORS = ['#1d6ff2', '#f59e0b', '#16a34a', '#ef4444', '#7c3aed', '#0d9488', '#db2777', '#64748b']

export function PeriodBar({ kind, setKind, custom, setCustom, label, prevLabel }: { kind: PKind; setKind: (k: PKind) => void; custom: Span; setCustom: (s: Span) => void; label: string; prevLabel: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="seg inline-flex rounded-xl p-1 bg-[color-mix(in_srgb,var(--color-line)_55%,transparent)]" role="radiogroup" aria-label="Kỳ xem số liệu">
        {(Object.keys(PKIND_LABEL) as PKind[]).map((k) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`min-h-9 px-3 rounded-lg text-[13px] font-semibold ${kind === k ? 'bg-[var(--color-card,#fff)] text-primary shadow-sm' : 'text-muted'}`}>{PKIND_LABEL[k]}</button>)}
      </div>
      {kind === 'tuy-chon' && <span className="inline-flex items-center gap-1.5"><input type="date" aria-label="Từ ngày" className="input !w-auto !min-h-9" value={custom.from} max={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} /><span className="text-muted">–</span><input type="date" aria-label="Đến ngày" className="input !w-auto !min-h-9" value={custom.to} min={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} /></span>}
      <span className="text-[12.5px] text-muted">{label} · so với {prevLabel}</span>
    </div>
  )
}
function Delta({ cur, prev, better }: { cur: number; prev: number; better?: 'up' | 'down' }) {
  if (!prev && !cur) return <span className="text-[11.5px] text-muted">—</span>
  if (!prev) return <span className="text-[11.5px] text-muted">mới trong kỳ</span>
  const pct = ((cur - prev) / Math.abs(prev)) * 100, up = pct > 0.5, down = pct < -0.5
  const good = better ? (better === 'up' ? up : down) : null, bad = better ? (better === 'up' ? down : up) : null
  const I = up ? ArrowUpRight : down ? ArrowDownRight : Minus
  return <span className={`inline-flex items-center gap-0.5 text-[11.5px] font-semibold ${good ? 'text-[#16a34a]' : bad ? 'text-[#dc2626]' : 'text-muted'}`}><I className="w-3.5 h-3.5" />{up ? '+' : ''}{num(pct, 0)}%</span>
}
export default function HubOverview({ id, metrics, donuts = [], map, chartTitle = 'Diễn biến theo thời gian', aside, children, top }: { id: string; metrics: Metric[]; donuts?: Donut[]; map?: { title: string; points: Vehicle[]; to?: string; empty?: string }; chartTitle?: string; aside?: ReactNode; children?: ReactNode; top?: ReactNode }) {
  const { p, kind, setKind, custom, setCustom } = usePeriod('txsx-period-' + id), nav = useNavigate()
  const cm = metrics.filter((m) => m.chart), unit = cm[0]?.unit ?? 'num'
  const data = p.buckets.map((b) => Object.fromEntries([['label', b.label], ...cm.map((m) => [m.k, m.get(b)])])) as Record<string, number | string>[]
  const hasChart = data.some((r) => cm.some((m) => Number(r[m.k]) !== 0))
  return (
    <div className="space-y-3 pt-1">
      <PeriodBar kind={kind} setKind={setKind} custom={custom} setCustom={setCustom} label={p.label} prevLabel={p.prevLabel} />
      {top}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {metrics.map((m, i) => { const cur = m.get(p.cur), prev = m.get(p.prev), C = m.to ? 'button' : 'div', I = m.icon; return (
          <C key={m.k} type={m.to ? 'button' : undefined} onClick={m.to ? () => nav(m.to!, { viewTransition: true }) : undefined} className="card kpi p-3 text-left min-w-0" style={{ ['--c' as string]: m.color ?? COLORS[i % COLORS.length] }}>
            <span className="flex items-center gap-1.5 text-[12px] text-muted leading-tight">{I && <I className="w-4 h-4 shrink-0" style={{ color: m.color ?? COLORS[i % COLORS.length] }} />}<span className="truncate">{m.label}</span></span>
            <span className="block text-[18px] xl:text-[20px] font-bold text-ink leading-tight mt-1 truncate tabular-nums">{fmtU(cur, m.unit)}</span>
            <span className="flex items-center gap-1.5 mt-0.5"><Delta cur={cur} prev={prev} better={m.better} />{m.sub && <span className="text-[11px] text-muted truncate">{m.sub(p.cur)}</span>}</span>
          </C>) })}
      </div>
      <div className={`grid gap-3 ${donuts.length || aside ? 'xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]' : ''}`}>
        {cm.length > 0 && <Card title={chartTitle} className="min-w-0">{hasChart ? <BarLine data={data} height={230} series={cm.map((m, i) => ({ key: m.k, label: m.label, color: m.color ?? COLORS[i % COLORS.length], type: m.line ? 'line' as const : 'bar' as const }))} xLabel={(d) => String(d.label)} unit={unit === 'vnd' ? 1e6 : 1} unitLabel={unit === 'vnd' ? 'tr' : ''} /> : <div className="py-12 text-center text-muted text-[13px]">Chưa có dữ liệu trong các kỳ gần đây</div>}</Card>}
        {(donuts.length > 0 || aside) && <div className="grid gap-3 min-w-0 content-start">
          {donuts.map((d) => { const items = d.get(p.cur).filter((x) => x.value > 0).sort((a, b) => b.value - a.value); const top = items.slice(0, 7), other = items.slice(7).reduce((a, x) => a + x.value, 0); if (other > 0) top.push({ label: 'Khác', value: other }); return (
            <Card key={d.title} title={d.title} right={d.to ? <button type="button" className="text-[12.5px] text-primary font-semibold" onClick={() => nav(d.to!, { viewTransition: true })}>Chi tiết</button> : undefined} className="min-w-0">
              {top.length ? <Pie c={{ kind: 'pie', labels: top.map((x) => x.label), series: [{ name: d.title, data: top.map((x) => x.value) }], unit: d.unit === 'vnd' ? 'vnd' : 'num' }} /> : <div className="py-8 text-center text-muted text-[13px]">Chưa có dữ liệu trong kỳ</div>}
            </Card>) })}
          {aside}
        </div>}
      </div>
      {map && <Card title={map.title} right={map.to ? <button type="button" className="text-[12.5px] text-primary font-semibold" onClick={() => nav(map.to!, { viewTransition: true })}>Mở bản đồ lớn</button> : undefined} bodyClass="relative">
        {map.points.length ? <div className="h-[240px] sm:h-[280px] lg:h-[340px] rounded-xl overflow-hidden"><MapView fit vehicles={map.points} zoom={8} /></div> : <div className="py-10 text-center text-muted text-[13px]">{map.empty ?? 'Chưa có vị trí để hiện trên bản đồ'}</div>}
      </Card>}
      {children}
    </div>
  )
}
