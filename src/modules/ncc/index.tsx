// Nhà cung cấp (đầu vào) + công nợ phải trả: phát sinh từ phiếu nhập dây có NCC, giảm khi lập phiếu chi “chi-ncc”.
import { Truck, Wallet } from 'lucide-react'
import Hub from '../../ui/Hub'
import { CongNo } from '../_shared/cong-no'
import { CrudTab } from '../_shared/crud'

export default function NccPage() {
  return <Hub base="/owner/ncc" label="Nhà cung cấp" sections={[
    { k: 'danh-sach', label: 'Danh sách NCC', icon: Truck, el: () => <CrudTab table="ncc" title="Nhà cung cấp" addLabel="Thêm NCC" cols={[
      { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, { h: 'MST', r: (r) => r.mst ?? '' }, { h: 'Điện thoại', r: (r) => r.dien_thoai ?? '' }, { h: 'Địa chỉ', r: (r) => r.dia_chi ?? '' },
    ]} fields={[{ k: 'ma', label: 'Mã NCC', req: true }, { k: 'ten', label: 'Tên', req: true }, { k: 'mst', label: 'Mã số thuế' }, { k: 'dien_thoai', label: 'Điện thoại' }, { k: 'dia_chi', label: 'Địa chỉ', full: true }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} /> },
    { k: 'cong-no', label: 'Công nợ phải trả', icon: Wallet, el: () => <CongNo loai="ncc" /> },
  ]} />
}
