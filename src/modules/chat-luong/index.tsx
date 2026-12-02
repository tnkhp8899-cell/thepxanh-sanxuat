// Kiểm tra chất lượng (QC) — dữ liệu thật: phiếu kiểm theo lệnh, đạt / không đạt, số lỗi.
import { ShieldCheck } from 'lucide-react'
import Hub from '../../ui/Hub'
import { num, viDate } from '../../core/format'
import { Pill } from '../_shared/bits'
import { CrudTab, nameOf, today, useOpts } from '../_shared/crud'

export default function ChatLuongPage() {
  return <Hub base="/owner/chat-luong" label="Chất lượng" sections={[{ k: 'phieu', label: 'Phiếu kiểm', icon: ShieldCheck, el: () => <Qc /> }]} />
}
function Qc() {
  const le = useOpts('lenh', (r) => r.so)
  return <CrudTab table="qc" title="Phiếu kiểm" addLabel="Lập phiếu kiểm" defaults={{ ngay: today(), ket_qua: 'dat' }} cols={[
    { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Lệnh', r: (r) => <b>{nameOf(le, r.lenh_id)}</b> }, { h: 'Chỉ tiêu', r: (r) => r.chi_tieu ?? '' }, { h: 'SL kiểm', num: true, r: (r) => num(r.sl_kiem ?? 0) }, { h: 'SL lỗi', num: true, r: (r) => num(r.sl_loi ?? 0) }, { h: 'Loại lỗi', r: (r) => r.loai_loi ?? '' },
    { h: 'Kết quả', r: (r) => (r.ket_qua === 'dat' ? <Pill cls="pill-ok">Đạt</Pill> : <Pill cls="pill-bad">Không đạt</Pill>) },
  ]} fields={[{ k: 'lenh_id', label: 'Lệnh sản xuất', type: 'select', opts: le }, { k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'chi_tieu', label: 'Chỉ tiêu kiểm', hint: 'vd mắt lưới, Ø dây, mạ kẽm' }, { k: 'loai_loi', label: 'Loại lỗi (khi không đạt)', hint: 'vd Lệch mắt, Xoắn lỏng, Thiếu mạ, Sai kích thước – thống kê ở Máy móc › OEE' }, { k: 'ket_qua', label: 'Kết quả', type: 'select', req: true, opts: [{ v: 'dat', l: 'Đạt' }, { v: 'khong-dat', l: 'Không đạt' }] }, { k: 'sl_kiem', label: 'SL kiểm', type: 'number' }, { k: 'sl_loi', label: 'SL lỗi', type: 'number' }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} />
}
