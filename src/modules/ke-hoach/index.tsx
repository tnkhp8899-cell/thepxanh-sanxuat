import { CalendarRange } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable } from '../../ui/ops'
import { addDays, num, viDate } from '../../core/format'
import { SampleBanner, useLocal } from '../_shared/bits'
import { LENH, type Lenh } from '../_shared/sample'
import { qcOf } from '../_shared/calc'

const START = '2026-11-30'
export default function KeHoachPage() {
  return <Hub base="/owner/ke-hoach" label="Kế hoạch" sections={[{ k: 'tuan', label: 'Kế hoạch tuần', icon: CalendarRange, el: () => <Tuan /> }]} />
}
function Tuan() {
  const [lenh] = useLocal('lenh', LENH), days = Array.from({ length: 7 }, (_, i) => addDays(START, i))
  const per = (l: Lenh, d: string) => { if (d < l.bat_dau || d > l.han) return 0; const n = Math.max(1, (new Date(l.han).getTime() - new Date(l.bat_dau).getTime()) / 864e5 + 1); return Math.ceil(l.so_luong / n) }
  return <><SampleBanner extra="Kế hoạch chia đều số lượng lệnh theo ngày (minh hoạ). Đợt 2: xếp theo năng lực máy / ca." />
    <DataTable rows={lenh.filter((l) => l.trang_thai !== 'huy')} cols={[{ h: 'Lệnh', r: (l) => <><b>{l.so}</b><div className="text-[12px] text-muted">{qcOf(l.quy_cach)?.ma}</div></> }, ...days.map((d) => ({ h: viDate(d).slice(0, 5), num: true, r: (l: Lenh) => per(l, d) ? num(per(l, d)) : '' }))]} /></>
}
