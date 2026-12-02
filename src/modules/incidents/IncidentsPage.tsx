// Danh sách sự cố cho chủ/điều xe: lọc theo trạng thái, xem ảnh + vị trí, nhận xử lý, đóng kèm ghi chú (báo lại lái xe).
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { MapPin, Phone } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { Photo, toast } from '../../ui/kit'
import { viDate } from '../../core/format'
import { INC_STATUS, setIncident, URGENT_KINDS } from './service'
import type { Incident } from '../../core/types'

const TABS: { k: string; label: string; test: (i: Incident) => boolean }[] = [
  { k: 'mo', label: 'Cần xử lý', test: (i) => i.status !== 'resolved' },
  { k: 'xong', label: 'Đã xử lý', test: (i) => i.status === 'resolved' },
  { k: 'all', label: 'Tất cả', test: () => true },
]
export default function IncidentsPage() {
  const { s, user } = useOwnerCtx(), [q] = useSearchParams(), focus = q.get('i')
  const [tab, setTab] = useState('mo'), [note, setNote] = useState<Record<string, string>>({})
  const by = user?.name ?? 'Văn phòng', T = TABS.find((x) => x.k === tab)!
  const list = s.incidents.filter(T.test).sort((a, b) => (a.id === focus ? -1 : b.id === focus ? 1 : (a.date + a.time < b.date + b.time ? 1 : -1)))
  return (
    <div className="space-y-3" data-testid="owner-incidents">
      <div role="tablist" className="flex gap-1.5">{TABS.map((x) => <button key={x.k} type="button" role="tab" aria-selected={tab === x.k} onClick={() => setTab(x.k)} className={`chip h-9 px-3 ${tab === x.k ? 'bg-primary text-white' : ''}`}>{x.label} ({s.incidents.filter(x.test).length})</button>)}</div>
      {!list.length && <div className="card p-6 text-center text-muted text-[13px]">Không có sự cố {tab === 'mo' ? 'cần xử lý' : ''}.</div>}
      {list.map((i) => { const d = s.drivers.find((x) => x.id === i.driverId), v = s.vehicles.find((x) => x.id === i.vehicleId), t = s.trips.find((x) => x.id === i.tripId); return (
        <div key={i.id} className={`card p-3.5 space-y-2 ${i.id === focus ? 'ring-2 ring-primary' : ''}`} data-testid="incident-row">
          <div className="flex items-start gap-2"><div className="flex-1 min-w-0"><b className="text-[14.5px]">{i.kind}</b>{URGENT_KINDS.includes(i.kind) && i.status !== 'resolved' && <span className="chip bg-[#dc2626] text-white ml-2">Khẩn</span>}
            <div className="text-[12.5px] text-muted">{viDate(i.date)} {i.time} · {v?.plate ?? '—'} · {d?.name ?? '—'}{t ? ` · Chuyến ${t.from} → ${t.to}` : ''}</div></div>
            <span className={`chip shrink-0 ${INC_STATUS[i.status]?.cls ?? ''}`}>{INC_STATUS[i.status]?.label ?? i.status}</span></div>
          {i.description && <p className="text-[13.5px]">{i.description}</p>}
          {(i.photoIds?.length || i.photo) && <div className="flex flex-wrap gap-2">{i.photoIds?.map((p) => <Photo key={p} id={p} className="w-24 h-24 rounded-lg" alt="Ảnh sự cố" />)}{i.photo && <img src={i.photo} alt="Ảnh sự cố" className="w-24 h-24 object-cover rounded-lg" />}</div>}
          <div className="flex flex-wrap gap-2">
            {i.lat != null && i.lng != null && <a className="btn-ghost btn-sm" target="_blank" rel="noopener" href={`https://www.google.com/maps/search/?api=1&query=${i.lat},${i.lng}`}><MapPin className="w-4 h-4" />Vị trí</a>}
            {d?.phone && <a className="btn-ghost btn-sm" href={`tel:${d.phone}`}><Phone className="w-4 h-4" />Gọi lái xe</a>}
            {i.status === 'open' && <button type="button" className="btn-ghost btn-sm" data-testid="incident-handle" onClick={() => { setIncident(i.id, by, 'handling'); toast('Đã nhận xử lý – lái xe được báo') }}>Nhận xử lý</button>}
          </div>
          {i.status !== 'resolved' ? <div className="flex gap-2"><input className="input flex-1" aria-label="Cách xử lý" placeholder="Cách xử lý (gửi cho lái xe)" value={note[i.id] ?? ''} onChange={(e) => setNote({ ...note, [i.id]: e.target.value })} />
            <button type="button" className="btn-primary btn-md" data-testid="incident-close" onClick={() => { setIncident(i.id, by, 'resolved', note[i.id]); toast('Đã đóng sự cố') }}>Đóng sự cố</button></div>
            : <p className="text-[13px] text-[#15803d]">Đã xử lý{i.resolvedBy ? ` bởi ${i.resolvedBy}` : ''}{i.resolvedAt ? ` lúc ${new Date(i.resolvedAt).toLocaleString('vi-VN')}` : ''}{i.resolveNote ? ` – ${i.resolveNote}` : ''}</p>}
        </div>) })}
    </div>
  )
}
