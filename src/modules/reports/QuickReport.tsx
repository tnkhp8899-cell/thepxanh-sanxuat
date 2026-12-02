import { useState } from 'react'
import { Download, Sparkles } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { Card, Money, ProfitBars, Table } from '../../ui/owner'
import { dailySeries, exportCSV, RANGE_LABEL, totals, type Range } from './service'
import { AssistantChat } from '../ai/AssistantPanel'
import { trieu } from '../../core/format'

export default function ReportsPage() {
  const { s } = useOwnerCtx()
  const [range, setRange] = useState<Range>('month')
  const t = totals(s, range), rows = [...t.rows].sort((a, b) => b.profit - a.profit)
  const series = dailySeries(s, 14), maxR = Math.max(...series.map((x) => x.revenue), 1)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center">
        <div className="bg-white border border-line rounded-lg p-1 flex">{(['today', 'week', 'month', 'lastMonth', 'year'] as Range[]).map((r) => <button key={r} onClick={() => setRange(r)} className={`px-3 h-8 rounded-md text-[13px] ${range === r ? 'bg-primary text-white' : ''}`}>{RANGE_LABEL[r]}</button>)}</div>
        <button onClick={() => exportCSV(rows, `lai-lo-${range}.csv`)} className="ml-auto h-9 px-3 rounded-lg border border-line bg-white text-sm flex items-center gap-1.5"><Download className="w-4 h-4" />Xuất Excel (CSV)</button>
      </div>
      <div className="grid grid-cols-3 gap-3">{[['Doanh thu', t.revenue, 'text-[#b85309]'], ['Chi phí', t.cost, 'text-[#7b4ddb]'], ['Lãi gộp', t.profit, 'text-[#0f766e]']].map(([l, v, c]) => <div key={l as string} className="bg-white border border-line rounded-xl p-3.5"><div className="text-[13px] text-muted">{l} · {RANGE_LABEL[range].toLowerCase()}</div><div className={`text-[22px] font-bold ${c}`}>{trieu(v as number)}</div></div>)}</div>
      <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-3">
        <div className="space-y-3 min-w-0">
          <Card title={`Lãi lỗ theo xe · ${RANGE_LABEL[range]}`}><div className="overflow-x-auto scroll-thin"><div style={{ minWidth: rows.length * 46 }} className="pb-3"><ProfitBars height={160} data={rows.map((r) => ({ label: r.plate.slice(4), value: r.profit }))} /></div></div></Card>
          <Card title="Doanh thu & chi phí 14 ngày"><div className="px-4 pb-4 flex items-end gap-1.5 h-[150px]">{series.map((d) => <div key={d.date} className="flex-1 flex flex-col items-center gap-1" title={`${d.date}: DT ${trieu(d.revenue)}, CP ${trieu(d.cost)}`}><div className="w-full flex items-end gap-[2px] h-[120px]"><div className="flex-1 bg-[#f5891f] rounded-t" style={{ height: `${(d.revenue / maxR) * 100}%` }} /><div className="flex-1 bg-[#7b4ddb] rounded-t" style={{ height: `${(d.cost / maxR) * 100}%` }} /></div><span className="text-[10px] text-muted">{d.date.slice(8)}</span></div>)}</div></Card>
        </div>
        <Card title={<><Sparkles className="w-4 h-4 text-[#7b4ddb]" />Hỏi AI về báo cáo</>} className="h-[520px]" bodyClass="flex flex-col min-h-0"><AssistantChat /></Card>
      </div>
      <Card title="Bảng lãi lỗ chi tiết từng xe">
        <Table className="max-h-[520px]" head={['Biển số', 'Chuyến', 'Km', 'Doanh thu', 'Nhiên liệu', 'Cầu đường', 'Sửa chữa', 'Tổng chi phí', 'Lãi/Lỗ', 'Biên lãi']} rows={rows.map((r) => [<b key="c1">{r.plate}</b>, r.trips, r.km, <Money key="c2" v={r.revenue} />, <Money key="c3" v={r.fuel} />, <Money key="c4" v={r.toll} />, <Money key="c5" v={r.repair} />, <Money key="c6" v={r.cost} />, <Money key="c7" v={r.profit} sign />, r.revenue ? `${Math.round((r.profit / r.revenue) * 100)}%` : '—'])} />
      </Card>
    </div>
  )
}
