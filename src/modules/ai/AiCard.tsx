// Thẻ trả lời của trợ lý: ô số liệu (KPI) + biểu đồ (cột/đường/tròn/thanh ngang) + bảng nhỏ. Vẽ bằng SVG nhẹ, không thư viện.
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import type { Card } from './tools'
import { Bars, Line, Pie, HBar, PAL, TONE } from '../../ui/charts'

export default function AiCard({ card }: { card: Card }) {
  const c = card.chart
  return (
    <div className="ai-card space-y-2.5">
      <div className="text-[13px] font-semibold text-ink">{card.title}</div>
      {card.empty ? <div className="text-[13px] text-muted">{card.say}</div> : <p className="text-[13px] leading-snug">{card.say}</p>}
      {card.kpis && card.kpis.length > 0 && <div className="grid grid-cols-2 gap-1.5">{card.kpis.map((k) => <div key={k.label} className="ai-kpi rounded-xl px-2.5 py-2"><div className="text-[11px] text-muted leading-tight">{k.label}</div><div className={`text-[16px] font-bold tabular-nums leading-tight mt-0.5 ${TONE[k.tone ?? ''] ?? ''}`}>{k.value}</div>{k.sub && <div className="text-[10.5px] text-muted">{k.sub}</div>}</div>)}</div>}
      {c && c.labels.length > 0 && <div className="ai-kpi rounded-xl p-2">
        {c.kind !== 'pie' && c.kind !== 'hbar' && c.series.length > 1 && <div className="flex flex-wrap gap-x-3 gap-y-0.5 mb-1 text-[11px] text-muted">{c.series.map((s, j) => <span key={s.name} className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: s.color ?? PAL[j] }} />{s.name}</span>)}</div>}
        {c.kind === 'bar' ? <Bars c={c} /> : c.kind === 'line' ? <Line c={c} /> : c.kind === 'pie' ? <Pie c={c} /> : <HBar c={c} />}
      </div>}
      {card.table && card.table.rows.length > 0 && <div className="overflow-x-auto"><table className="w-full text-[12px]"><thead><tr>{card.table.head.map((h) => <th key={h} className="text-left text-muted font-medium pr-2 pb-1 whitespace-nowrap">{h}</th>)}</tr></thead><tbody>{card.table.rows.map((r, j) => <tr key={j} className="border-t border-line">{r.map((x, k) => <td key={k} className="pr-2 py-1 whitespace-nowrap tabular-nums">{x}</td>)}</tr>)}</tbody></table></div>}
      {card.link && (/^https:/.test(card.link.to) ? <a href={card.link.to} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-[12.5px] font-semibold text-primary min-h-8">{card.link.label}<ChevronRight className="w-4 h-4" /></a> : <Link to={card.link.to} viewTransition className="inline-flex items-center gap-0.5 text-[12.5px] font-semibold text-primary min-h-8">{card.link.label}<ChevronRight className="w-4 h-4" /></Link>)}
    </div>
  )
}
