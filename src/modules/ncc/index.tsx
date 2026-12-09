// Nhà cung cấp (đầu vào) + công nợ phải trả: phát sinh từ phiếu nhập dây có NCC, giảm khi lập phiếu chi “chi-ncc”.
import { useState } from 'react'
import { Layers, Truck, Wallet } from 'lucide-react'
import Hub from '../../ui/Hub'
import { CongNo } from '../_shared/cong-no'
import { CrudTab, maTuCap, type FieldSpec, type Row } from '../_shared/crud'
import { DoiTacHm } from '../_shared/doi-tac-hm'
import { Field } from '../../ui/ops'
import { MANG_OPTS, tenMang } from '../../core/mang'

/** Bộ lọc / cột / ô gắn hạng mục dùng chung cho Khách hàng và NCC. */
export const HmLoc = ({ v, on }: { v: string; on: (x: string) => void }) => <Field label="Lọc theo hạng mục"><select className="input" value={v} onChange={(e) => on(e.target.value)}><option value="">Tất cả</option>{MANG_OPTS.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}</select></Field>
export const hmCot = { h: 'Hạng mục', r: (r: Row) => ((r.hang_muc ?? []) as string[]).map(tenMang).join(', ') || <span className="text-muted">Chưa có</span> }
export const hmTruong = (): FieldSpec => ({ k: 'hang_muc', label: 'Hạng mục giao dịch', type: 'nhieu', opts: MANG_OPTS, hint: 'Tự gắn thêm khi có chứng từ của hạng mục' })

export default function NccPage() {
  return <Hub base="/owner/ncc" label="Nhà cung cấp" sections={[
    { k: 'danh-sach', label: 'Danh sách NCC', icon: Truck, el: () => <DsNcc /> },
    { k: 'theo-hang-muc', label: 'Mua & nợ theo hạng mục', icon: Layers, el: () => <DoiTacHm loai="ncc" /> },
    { k: 'cong-no', label: 'Công nợ phải trả', icon: Wallet, el: () => <CongNo loai="ncc" /> },
  ]} />
}
function DsNcc() {
  const [hm, setHm] = useState('')
  return <CrudTab table="ncc" title="Nhà cung cấp" addLabel="Thêm NCC" note="Một danh sách NCC cho cả công ty, gắn nhiều hạng mục (tự gắn khi có phiếu nhập / phiếu chi). Mã NCC hệ thống tự cấp."
    toolbar={<HmLoc v={hm} on={setHm} />} filter={(r) => !hm || (r.hang_muc ?? []).includes(hm)} cols={[
      { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, hmCot, { h: 'MST', r: (r) => r.mst ?? '' }, { h: 'Điện thoại', r: (r) => r.dien_thoai ?? '' }, { h: 'Địa chỉ', r: (r) => r.dia_chi ?? '' },
    ]} fields={[...maTuCap('Mã NCC'), { k: 'ten', label: 'Tên', req: true }, hmTruong(), { k: 'mst', label: 'Mã số thuế' }, { k: 'dien_thoai', label: 'Điện thoại' }, { k: 'dia_chi', label: 'Địa chỉ', full: true }, { k: 'han_tt_ngay', label: 'Hạn thanh toán (ngày)', type: 'number', hint: 'Bỏ trống = theo Tham số' }, { k: 'no_dau_ky', label: 'Nợ đầu kỳ (đ)', type: 'number', hint: 'Số còn phải trả khi bắt đầu dùng' }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} />
}
