import { useState } from 'react'
import { Sparkles, Paperclip } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { Card, Money, Table } from '../../ui/owner'
import { COST_TYPE } from './service'
import { anomalies } from '../ai/anomaly'
import { inRange, RANGE_LABEL, type Range } from '../reports/service'
import { num, viDate, vnd } from '../../core/format'
import type { CostType } from '../../core/types'

export default function CostsPage() {
  const { s } = useOwnerCtx()
  const [range, setRange] = useState<Range>('week'), [type, setType] = useState<CostType | 'all'>('all'), [img, setImg] = useState<string>()
  const list = s.costs.filter((c) => inRange(c.date, range) && (type === 'all' || c.type === type)).sort((a, b) => (a.date === b.date ? b.updatedAt - a.updatedAt : a.date < b.date ? 1 : -1))
  const an = anomalies(s), flagged = new Set(an.filter((a) => a.kind === 'price').map((a) => a.id.replace('price-', '')))
  const byType = (Object.keys(COST_TYPE) as CostType[]).map((t) => ({ t, v: s.costs.filter((c) => inRange(c.date, range) && c.type === t).reduce((a, c) => a + c.amount, 0) }))
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">{byType.map((b) => <div key={b.t} className="bg-white border border-line rounded-xl p-3.5"><div className="text-[13px] text-muted">{COST_TYPE[b.t]} · {RANGE_LABEL[range].toLowerCase()}</div><div className="text-[20px] font-bold text-ink">{vnd(b.v)}</div></div>)}</div>
      <Card title={<><Sparkles className="w-4 h-4 text-[#7b4ddb]" />AI phát hiện bất thường ({an.length})</>}>
        <div className="px-4 pb-3 space-y-2">
          {an.length === 0 && <div className="text-sm text-muted">Không có bất thường.</div>}
          {an.map((a) => <div key={a.id} className={`rounded-lg px-3 py-2 text-[13px] border ${a.level === 'danger' ? 'bg-[#fdeeee] border-[#f6caca]' : 'bg-[#fff6ec] border-[#fbdcb8]'}`}><b>{a.title}</b><div className="text-[#3b4556]">{a.detail}</div></div>)}
          <div className="text-[11.5px] text-muted">Thuật toán: so tiêu hao L/100km với định mức từng xe và z-score toàn đội (21 ngày), đơn giá lệch &gt;15% so với trung vị, chi phí 30 ngày gấp &gt;1,8 lần kỳ trước.</div>
        </div>
      </Card>
      <Card title="Chi phí chi tiết" right={<div className="flex gap-2"><select aria-label="Loại chi phí" className="input !w-auto !py-1.5" value={type} onChange={(e) => setType(e.target.value as CostType)}><option value="all">Tất cả loại</option>{Object.entries(COST_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><select aria-label="Khoảng thời gian" className="input !w-auto !py-1.5" value={range} onChange={(e) => setRange(e.target.value as Range)}>{(['today', 'week', 'month', 'lastMonth'] as Range[]).map((r) => <option key={r} value={r}>{RANGE_LABEL[r]}</option>)}</select></div>}>
        <Table className="max-h-[520px]" head={['Ngày', 'Xe', 'Tài xế', 'Loại', 'Số lít', 'Đơn giá', 'Số tiền', 'Ghi chú', 'Chứng từ']} rows={list.slice(0, 400).map((c) => [viDate(c.date), s.vehicles.find((v) => v.id === c.vehicleId)?.plate, s.drivers.find((d) => d.id === c.driverId)?.name ?? '—', COST_TYPE[c.type], c.liters ? num(c.liters, 1) : '', c.unitPrice ? <span className={flagged.has(c.id) ? 'text-[#d9262c] font-semibold' : ''}>{num(c.unitPrice)}{flagged.has(c.id) && ' ⚠'}</span> : '', <Money key="a" v={c.amount} />, <span key="n" className="text-muted">{c.note ?? ''}{c.synced === false ? ' (chờ đồng bộ)' : ''}{c.ocrText ? ' · AI đọc HĐ' : ''}</span>, c.receipts.length ? <button onClick={() => setImg(c.receipts[0])} className="text-primary flex items-center gap-1"><Paperclip className="w-3.5 h-3.5" />{c.receipts.length} ảnh</button> : ''])} />
      </Card>
      {img && <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6" onClick={() => setImg(undefined)}><img src={img} className="max-h-full max-w-full rounded-lg" /></div>}
    </div>
  )
}
