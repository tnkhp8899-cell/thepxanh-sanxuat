import { Cog } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable } from '../../ui/ops'
import { viDate } from '../../core/format'
import { Pill, SampleBanner } from '../_shared/bits'
import { MAY } from '../_shared/sample'
export default function MayMocPage() {
  return <Hub base="/owner/may-moc" label="Máy móc" sections={[{ k: 'danh-sach', label: 'Máy & lịch bảo trì', icon: Cog, el: () => <><SampleBanner extra="Đợt 2: lệnh sửa chữa, phụ tùng, giờ chạy máy (tái dùng mục Kiểm tra & sửa chữa của app gốc)." />
    <DataTable rows={MAY} cols={[{ h: 'Mã', r: (m) => <b>{m.ma}</b> }, { h: 'Tên máy', r: (m) => m.ten }, { h: 'Công đoạn', r: (m) => m.cd }, { h: 'Trạng thái', r: (m) => <Pill cls={m.tt === 'Đang chạy' ? 'pill-ok' : m.tt === 'Bảo trì' ? 'pill-warn' : 'pill-mute'}>{m.tt}</Pill> }, { h: 'Bảo trì kế tiếp', r: (m) => viDate(m.bt) }]} /></> }]} />
}
