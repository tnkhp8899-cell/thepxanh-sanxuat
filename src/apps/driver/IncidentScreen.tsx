import { NoVehicle } from './parts'
import { useState } from 'react'
import { Wrench, CarFront, TrafficCone, PackageX, BadgeAlert, CircleHelp, Send, MapPin, Loader2 } from 'lucide-react'
import { useDriverCtx } from './ctx'
import { Header, Flash, useFlash } from './parts'
import { useDirtyForm } from '../../core/forms'
import { viDate } from '../../core/format'
import PhotoPicker from '../../ui/PhotoPicker'
import { Photo } from '../../ui/kit'
import { INC_STATUS, reportIncident } from '../../modules/incidents/service'
import { getGPS } from '../../modules/hr/service'

const KINDS = [{ k: 'Hỏng xe', i: Wrench }, { k: 'Va chạm / tai nạn', i: CarFront }, { k: 'Tắc đường', i: TrafficCone }, { k: 'Hàng hư hỏng', i: PackageX }, { k: 'Bị CSGT dừng', i: BadgeAlert }, { k: 'Khác', i: CircleHelp }]

export default function IncidentScreen() {
  const { vehicle } = useDriverCtx()
  if (!vehicle) return <NoVehicle title="Báo sự cố" />
  return <IncidentScreenInner />
}
function IncidentScreenInner() {
  const { s, driver, vehicle, tenantId } = useDriverCtx()
  const [kind, setKind] = useState(''), [desc, setDesc] = useState(''), [ph, setPh] = useState<string[]>([]), [busy, setBusy] = useState(false)
  const [flash, setFlash] = useFlash()
  useDirtyForm('incident', !!(kind || desc || ph.length))
  const mine = s.incidents.filter((i) => i.driverId === driver.id).sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1))
  const send = async () => {
    if (!kind) return setFlash('Chọn loại sự cố')
    setBusy(true)
    const g = await Promise.race([getGPS().catch(() => undefined), new Promise<undefined>((r) => setTimeout(() => r(undefined), 6000))])
    const trip = s.trips.find((t) => t.driverId === driver.id && t.status === 'running')
    reportIncident({ tenantId, vehicleId: vehicle!.id, plate: vehicle!.plate, driverId: driver.id, driverName: driver.name, kind, description: desc.trim(), photoIds: ph, tripId: trip?.id, lat: g?.lat, lng: g?.lng })
    setBusy(false); setKind(''); setDesc(''); setPh([]); setFlash(navigator.onLine ? 'Đã báo sự cố – chủ xe và điều xe đã nhận thông báo' : 'Đã lưu – sẽ gửi khi có mạng')
  }
  return (
    <div>
      <Header title="Báo sự cố" back />
      <div className="px-3.5 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {KINDS.map(({ k, i: I }) => <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k} className={`card py-3 flex flex-col items-center gap-1.5 text-[12.5px] ${kind === k ? 'border-accent bg-[#fff7f0] text-accent' : 'text-ink'}`}><I className="w-6 h-6" />{k}</button>)}
        </div>
        <textarea className="input min-h-24" aria-label="Mô tả sự cố" placeholder="Mô tả ngắn: vị trí, tình trạng…" value={desc} onChange={(e) => setDesc(e.target.value)} />
        <div data-testid="incident-photos"><PhotoPicker ids={ph} onChange={setPh} max={4} label="Chụp ảnh hiện trường" /></div>
        <div className="text-xs text-muted flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />Xe {vehicle!.plate} · gửi kèm vị trí điện thoại nếu cho phép</div>
        <button type="button" onClick={send} disabled={busy} className="btn-accent w-full h-[50px] text-[16px] flex items-center justify-center gap-2">{busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}Gửi báo cáo sự cố</button>
        <h3 className="text-[14px] font-semibold pt-2">Sự cố đã báo</h3>
        {mine.length === 0 && <div className="text-sm text-muted">Chưa có sự cố nào.</div>}
        {mine.map((i) => <div key={i.id} className="card p-3 text-[13px]" data-testid="my-incident">
          <div className="flex justify-between gap-2"><b>{i.kind}</b><span className={`chip ${INC_STATUS[i.status]?.cls ?? ''}`}>{INC_STATUS[i.status]?.label ?? i.status}</span></div>
          <div className="text-muted">{viDate(i.date)} {i.time}{i.synced === false ? ' · chờ gửi' : ''}</div>
          {i.description && <div className="mt-1">{i.description}</div>}
          {(i.photoIds?.length || i.photo) && <div className="flex gap-1.5 mt-2">{i.photoIds?.map((p) => <Photo key={p} id={p} className="w-14 h-14 rounded-lg" alt="Ảnh sự cố" />)}{i.photo && <img src={i.photo} alt="Ảnh sự cố" className="w-14 h-14 rounded-lg object-cover" />}</div>}
          {i.status === 'resolved' && <div className="mt-1.5 text-[#15803d]">Đã xử lý{i.resolvedBy ? ` bởi ${i.resolvedBy}` : ''}{i.resolveNote ? `: ${i.resolveNote}` : ''}</div>}
          {i.status === 'handling' && <div className="mt-1.5 text-accent">{i.handledBy ?? 'Văn phòng'} đang xử lý</div>}
        </div>)}
        <div className="h-4" />
      </div>
      <Flash msg={flash} />
    </div>
  )
}
