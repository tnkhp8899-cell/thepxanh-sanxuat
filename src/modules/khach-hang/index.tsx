// Khách hàng (TẦNG CHUNG, dùng cho mọi hạng mục) + công nợ phải thu.
import { lazy, useState } from 'react'
import { FolderOpen, Layers, Users, Wallet } from 'lucide-react'
import Hub from '../../ui/Hub'
import { CongNo } from '../_shared/cong-no'
import { CrudTab, useOpts, maTuCap } from '../_shared/crud'
import { DoiTacHm } from '../_shared/doi-tac-hm'
import { HmLoc, hmCot, hmTruong } from '../ncc'
const HoSoKhach = lazy(() => import('./HoSo'))

export default function KhachHangPage() {
  return <Hub base="/owner/khach-hang" label="Khách hàng" sections={[
    { k: 'ds', label: 'Danh sách khách', icon: Users, el: () => <Khach /> },
    { k: 'theo-hang-muc', label: 'Doanh số & nợ theo hạng mục', icon: Layers, el: () => <DoiTacHm loai="khach" /> },
    { k: 'cong-no', label: 'Công nợ phải thu', icon: Wallet, el: () => <CongNo loai="khach" /> },
    { k: 'ho-so', label: 'Hồ sơ khách', icon: FolderOpen, el: () => <HoSoKhach /> },
  ]} />
}
function Khach() {
  const sale = useOpts('nhan-vien', (r) => `${r.ma} – ${r.ten}`), [hm, setHm] = useState('')
  return <CrudTab table="khach" title="Khách hàng" addLabel="Thêm khách" note="Một danh sách khách cho cả công ty; mỗi khách gắn nhiều hạng mục (tự gắn khi có đơn / phiếu xuất / phiếu thu). Mã khách hệ thống tự cấp."
    toolbar={<HmLoc v={hm} on={setHm} />} filter={(r) => !hm || (r.hang_muc ?? []).includes(hm)}
    cols={[{ h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, hmCot, { h: 'MST', r: (r) => r.mst ?? '' }, { h: 'Điện thoại', r: (r) => r.dien_thoai ?? '' }, { h: 'Sale phụ trách', r: (r) => sale.find((s) => s.v === r.sale_id)?.l ?? r.sale_id ?? '—' }, { h: 'Địa chỉ', r: (r) => r.dia_chi ?? '' }]}
    fields={[...maTuCap('Mã khách'), { k: 'ten', label: 'Tên', req: true }, hmTruong(), { k: 'mst', label: 'Mã số thuế' }, { k: 'dien_thoai', label: 'Điện thoại' }, { k: 'sale_id', label: 'Sale phụ trách', type: 'select', opts: sale }, { k: 'dia_chi', label: 'Địa chỉ', full: true },
      { k: 'nhom_khach', label: 'Nhóm khách' }, { k: 'han_tt_ngay', label: 'Hạn thanh toán (ngày)', type: 'number', hint: 'Bỏ trống = theo Tham số' }, { k: 'no_dau_ky', label: 'Nợ đầu kỳ (đ)', type: 'number', hint: 'Số còn nợ khi bắt đầu dùng phần mềm' }, { k: 'han_muc_no', label: 'Hạn mức nợ (đ)', type: 'number' }]} />
}
