import { Handshake, History, ReceiptText, UsersRound } from 'lucide-react'
import Hub from '../../ui/Hub'
import { Card } from '../../ui/owner'
import { DataTable } from '../../ui/ops'
import { viDate } from '../../core/format'
import { Pill, SampleBanner } from '../_shared/bits'
import { DON, KHACH } from '../_shared/sample'

export default function DonHangPage() {
  return <Hub base="/owner/don-hang" label="Đơn hàng & khách" sections={[
    { k: 'don', label: 'Đơn hàng', icon: ReceiptText, el: () => <Don /> },
    { k: 'khach', label: 'Khách hàng & sale', icon: UsersRound, el: () => <Khach /> },
    { k: 'nhat-ky', label: 'Nhật ký đổi sale', icon: History, el: () => <NhatKy /> },
  ]} />
}
function Don() {
  return <><SampleBanner extra="Lập đơn tự điền sale đang phụ trách khách và LƯU CỐ ĐỊNH vào đơn. Đổi sale của khách không đổi đơn cũ. Chỉ giám đốc / kế toán sửa được sale của đơn (có ghi nhật ký)." />
    <DataTable rows={DON} cols={[{ h: 'Số đơn', r: (d) => <b>{d.so}</b> }, { h: 'Ngày', r: (d) => viDate(d.ngay) }, { h: 'Khách hàng', r: (d) => d.khach }, { h: 'Sale (cố định lúc bán)', r: (d) => d.sale }, { h: 'Loại', r: (d) => d.loai === 'Gia công' ? <Pill cls="pill-info">Gia công</Pill> : 'Bán' }, { h: 'Trạng thái', r: (d) => d.tt }]} /></>
}
function Khach() {
  return <><SampleBanner />
    <DataTable rows={KHACH} cols={[{ h: 'Mã', r: (k) => <b>{k.ma}</b> }, { h: 'Khách hàng', r: (k) => k.ten }, { h: 'Sale đang phụ trách', r: (k) => k.sale }, { h: 'Số đơn', num: true, r: (k) => k.don }]} /></>
}
function NhatKy() {
  return <><SampleBanner /><Card title={<><Handshake className="w-4 h-4" />Lịch sử</>}><ul className="px-3.5 pb-3 text-[13.5px] space-y-1.5">
    <li>2026-11-25 · Khách hàng mẫu 01: sale phụ trách Sale C → Sale A (đơn DH-2611-015 vẫn giữ Sale C).</li>
    <li>2026-11-28 · Kế toán sửa sale đơn DH-2611-020: Sale A → Sale B, lý do “nhập nhầm”.</li>
  </ul></Card></>
}
