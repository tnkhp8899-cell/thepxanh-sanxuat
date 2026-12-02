import { useOwnerCtx } from '../../apps/owner/ctx'
import { Card, Table } from '../../ui/owner'
import { driverStats, removeDriver } from './service'
import { Trash2 } from 'lucide-react'
import { HoldButton, toast } from '../../ui/kit'
import { daysBetween, num, todayISO, trieu, viDate } from '../../core/format'

export default function DriversPage() {
  const { s } = useOwnerCtx()
  return (
    <Card title={`Tài xế (${s.drivers.length})`}>
      <Table className="max-h-[calc(100vh-150px)]" head={['Tài xế', 'Điện thoại', 'Xe', 'Bằng lái', 'Chuyến tháng', 'Km tháng', 'Doanh thu tháng', 'Đúng giờ', '']} rows={s.drivers.map((d) => {
        const st = driverStats(s, d), left = daysBetween(todayISO(), d.licenseDue)
        return [<span key="c1" className="flex items-center gap-2"><span className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center" style={{ background: d.avatarColor }}>{d.name.split(' ').slice(-1)[0][0]}</span><b>{d.name}</b></span>, d.phone, s.vehicles.find((v) => v.id === d.vehicleId)?.plate, <span key="c2" className={left <= 30 ? 'text-[#d9262c] font-medium' : ''}>{d.licenseClass} · {viDate(d.licenseDue)}</span>, st.tripsMonth, num(st.km), trieu(st.revenue), st.onTime == null ? "—" : `${st.onTime}%`, <HoldButton key="x" className="btn-danger !min-h-9 !px-3 text-[12.5px]" label={`Xoá tài xế ${d.name}`} onConfirm={() => { const e = removeDriver(d.id); toast(e ?? `Đã xoá tài xế ${d.name}`, e ? 'err' : 'ok') }}><Trash2 className="w-4 h-4" />Xoá</HoldButton>]
      })} />
    </Card>
  )
}
