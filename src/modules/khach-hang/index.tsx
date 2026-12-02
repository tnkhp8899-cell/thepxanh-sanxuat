// Khách hàng (TẦNG CHUNG, dùng cho mọi hạng mục) + công nợ phải thu.
import { Users, Wallet } from 'lucide-react'
import Hub from '../../ui/Hub'
import { CongNo } from '../_shared/cong-no'
import { CrudTab, useOpts } from '../_shared/crud'

export default function KhachHangPage() {
  return <Hub base="/owner/khach-hang" label="Khách hàng" sections={[
    { k: 'ds', label: 'Danh sách khách', icon: Users, el: () => <Khach /> },
    { k: 'cong-no', label: 'Công nợ phải thu', icon: Wallet, el: () => <CongNo loai="khach" /> },
  ]} />
}
function Khach() {
  const sale = useOpts('nhan-vien', (r) => `${r.ma} – ${r.ten}`)
  return <CrudTab table="khach" title="Khách hàng" addLabel="Thêm khách" note="Một danh sách khách cho cả công ty; đơn bán rọ đá hay hàng nhập đều chọn từ đây."
    cols={[{ h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, { h: 'MST', r: (r) => r.mst ?? '' }, { h: 'Điện thoại', r: (r) => r.dien_thoai ?? '' }, { h: 'Sale phụ trách', r: (r) => sale.find((s) => s.v === r.sale_id)?.l ?? r.sale_id ?? '—' }, { h: 'Địa chỉ', r: (r) => r.dia_chi ?? '' }]}
    fields={[{ k: 'ma', label: 'Mã khách', req: true }, { k: 'ten', label: 'Tên', req: true }, { k: 'mst', label: 'Mã số thuế' }, { k: 'dien_thoai', label: 'Điện thoại' }, { k: 'sale_id', label: 'Sale phụ trách', type: 'select', opts: sale }, { k: 'dia_chi', label: 'Địa chỉ', full: true }]} />
}
