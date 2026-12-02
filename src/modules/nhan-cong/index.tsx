import { UsersRound } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable } from '../../ui/ops'
import { SampleBanner } from '../_shared/bits'
import { CA } from '../_shared/sample'
export default function NhanCongPage() {
  return <Hub base="/owner/nhan-cong" label="Nhân công" sections={[{ k: 'ca', label: 'Ca làm & tổ', icon: UsersRound, el: () => <><SampleBanner extra="Lương nhập CUỐI THÁNG (mục Giá vốn & báo cáo). Đợt 2: chấm công, lương theo sản lượng (tái dùng chấm công / phiếu lương của app gốc)." />
    <DataTable rows={CA} cols={[{ h: 'Ca', r: (c) => <b>{c.ca}</b> }, { h: 'Tổ', r: (c) => c.to }, { h: 'Trưởng ca', r: (c) => c.truong }, { h: 'Số người', num: true, r: (c) => c.so_nguoi }, { h: 'Sản lượng ca', num: true, r: (c) => c.sl }]} /></> }]} />
}
