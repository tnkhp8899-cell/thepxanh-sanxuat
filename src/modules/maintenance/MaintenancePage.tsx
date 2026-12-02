import { useState } from 'react'
import { BellRing, TriangleAlert, Plus, Trash2 } from 'lucide-react'
import { HoldButton, toast } from '../../ui/kit'
import { removeVehicle } from '../vehicles/service'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { Card, Money, Table } from '../../ui/owner'
import { reminders } from '../ai/reminders'
import { anomalies } from '../ai/anomaly'
import { addMaintenance } from './service'
import KmPlan from './KmPlan'
import { estOdo } from '../gps/odo'
import { num, viDate } from '../../core/format'
import { BRAND } from '../../config'

const LV = { danger: 'bg-[#fdeeee] border-[#f6caca] text-[#d9262c]', warning: 'bg-[#fff6ec] border-[#fbdcb8] text-[#c25e0c]', info: 'bg-[#eef4ff] border-[#d6e3ff] text-primary' }
export default function MaintenancePage() {
  const { s, tenantId } = useOwnerCtx()
  const rs = reminders(s, 30), an = anomalies(s)
  const [f, setF] = useState({ vehicleId: s.vehicles[0]?.id, kind: 'Bảo dưỡng định kỳ', cost: 2500000 })
  const [perm, setPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'denied')
  return (
    <div className="space-y-3">
      <KmPlan />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Card title={<><BellRing className="w-4 h-4 text-primary" />Nhắc hạn tự động ({rs.length})</>} right={perm !== 'granted' && typeof Notification !== 'undefined' ? <button className="hit text-primary text-[13px]" onClick={async () => { const p = await Notification.requestPermission(); setPerm(p); if (p === 'granted' && rs[0]) new Notification(`${BRAND.name} – nhắc hạn`, { body: `${rs[0].title}. ${rs[0].detail}` }) }}>Bật thông báo</button> : <span className="text-xs text-[#15803d]">Đã bật thông báo</span>}>
          <div className="px-4 pb-4 space-y-2 max-h-[420px] overflow-auto scroll-thin">
            {rs.map((r) => <div key={r.id} className={`rounded-lg border px-3 py-2 ${LV[r.level]}`}><div className="font-semibold text-[13.5px]">{r.title}</div><div className="text-[12.5px] text-[#3b4556]">{r.detail}</div></div>)}
            <div className="text-[11.5px] text-muted">Hệ thống tự quét hạn đăng kiểm, bảo hiểm (30 ngày), mốc bảo dưỡng theo km (1.000 km) và bằng lái tài xế.</div>
          </div>
        </Card>
        <Card title={<><TriangleAlert className="w-4 h-4 text-[#d9262c]" />Cảnh báo chi phí (AI)</>}>
          <div className="px-4 pb-4 space-y-2 max-h-[420px] overflow-auto scroll-thin">{an.map((a) => <div key={a.id} className={`rounded-lg border px-3 py-2 ${LV[a.level]}`}><div className="font-semibold text-[13.5px]">{a.title}</div><div className="text-[12.5px] text-[#3b4556]">{a.detail}</div></div>)}</div>
        </Card>
      </div>
      <Card title="Hạn giấy tờ & bảo dưỡng theo xe">
        <Table className="max-h-[420px]" head={['Biển số', 'Loại xe', 'Odo (km)', 'Mốc bảo dưỡng', 'Hạn đăng kiểm', 'Hạn bảo hiểm', '']} rows={s.vehicles.map((v) => [<b key="c1">{v.plate}</b>, v.model, num(v.odometerKm), `${num(v.nextServiceKm)} (còn ${num(v.nextServiceKm - v.odometerKm)})`, viDate(v.registrationDue), viDate(v.insuranceDue), <HoldButton key="x" className="btn-danger !min-h-9 !px-3 text-[12.5px]" label={`Xoá xe ${v.plate}`} onConfirm={() => { const e = removeVehicle(v.id); toast(e ?? `Đã xoá xe ${v.plate}`, e ? 'err' : 'ok') }}><Trash2 className="w-4 h-4" />Xoá xe</HoldButton>])} />
      </Card>
      <Card title="Ghi nhận bảo dưỡng / gia hạn" right={null}>
        <div className="px-4 pb-4 flex flex-wrap gap-2 items-end text-sm">
          <label>Xe<select className="input mt-1" value={f.vehicleId} onChange={(e) => setF({ ...f, vehicleId: e.target.value })}>{s.vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}</select></label>
          <label>Hạng mục<select className="input mt-1" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{['Bảo dưỡng định kỳ', 'Thay dầu máy + lọc', 'Đăng kiểm', 'Gia hạn bảo hiểm', 'Thay lốp', 'Sửa phanh'].map((k) => <option key={k}>{k}</option>)}</select></label>
          <label>Chi phí<input type="number" className="input mt-1 !w-36" value={f.cost} onChange={(e) => setF({ ...f, cost: Number(e.target.value) })} /></label>
          <button onClick={() => { const v = s.vehicles.find((x) => x.id === f.vehicleId)!; addMaintenance(tenantId, v.id, f.kind, f.cost, estOdo(v)) }} className="btn-primary h-10 px-4 flex items-center gap-1.5"><Plus className="w-4 h-4" />Lưu</button>
        </div>
        <Table className="max-h-[300px]" head={['Ngày', 'Xe', 'Hạng mục', 'Odo', 'Chi phí']} rows={[...s.maintenance].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 60).map((m) => [viDate(m.date), s.vehicles.find((v) => v.id === m.vehicleId)?.plate, m.note?.startsWith('SC-') ? `${m.kind} (${m.note.split(':')[0]})` : m.kind, num(m.odometerKm), <Money key="c1" v={m.cost} />])} />
      </Card>
    </div>
  )
}
