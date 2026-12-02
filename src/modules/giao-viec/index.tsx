// Giao việc (TẦNG CHUNG): việc hằng ngày cho từng người — gắn lệnh + công đoạn (sản xuất) hoặc việc chung. Nhân viên thấy trên app /nv.
import { useState } from 'react'
import { ClipboardCheck } from 'lucide-react'
import Hub from '../../ui/Hub'
import { Field } from '../../ui/ops'
import { num, viDate } from '../../core/format'
import { Pill } from '../_shared/bits'
import { CrudTab, nameOf, today, useOpts } from '../_shared/crud'

export const TT_GV: Record<string, [string, string]> = { giao: ['Mới giao', 'pill-info'], 'dang-lam': ['Đang làm', 'pill-warn'], xong: ['Xong', 'pill-ok'], huy: ['Huỷ', 'pill-mute'] }
export default function GiaoViecPage() {
  return <Hub base="/owner/giao-viec" label="Giao việc" sections={[{ k: 'ngay', label: 'Việc theo ngày', icon: ClipboardCheck, el: () => <Ngay /> }]} />
}
function Ngay() {
  const [ngay, setNgay] = useState(today()), nv = useOpts('nhan-vien', (r) => `${r.ma} – ${r.ten}`), le = useOpts('lenh', (r) => r.so), cd = useOpts('cong-doan', (r) => r.ten)
  return <CrudTab table="giao-viec" title="Việc" addLabel="Giao việc" defaults={{ ngay, trang_thai: 'giao' }} filter={(r) => r.ngay === ngay || (r.ngay < ngay && ['giao', 'dang-lam'].includes(r.trang_thai) && ngay === today())}
    toolbar={<Field label="Ngày"><input className="input" type="date" value={ngay} onChange={(e) => setNgay(e.target.value)} /></Field>}
    note="Mỗi việc cho 1 người. Gắn lệnh + công đoạn thì nhân viên báo sản lượng ngay trên việc đó. Việc chưa xong của ngày trước vẫn hiện hôm nay."
    cols={[
      { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Nhân viên', r: (r) => <b>{nameOf(nv, r.nhan_vien_id)}</b> }, { h: 'Việc', r: (r) => r.tieu_de || [nameOf(le, r.lenh_id), r.cong_doan_id && nameOf(cd, r.cong_doan_id)].filter((x) => x && x !== '—').join(' · ') },
      { h: 'SL giao', num: true, r: (r) => (r.sl_giao ? num(r.sl_giao) : '') }, { h: 'Hạn', r: (r) => viDate(r.han) }, { h: 'Trạng thái', r: (r) => { const t = TT_GV[r.trang_thai] ?? [r.trang_thai, 'pill-mute']; return <Pill cls={t[1]}>{t[0]}</Pill> } },
    ]}
    fields={[{ k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'nhan_vien_id', label: 'Nhân viên', type: 'select', opts: nv, req: true }, { k: 'tieu_de', label: 'Việc (mô tả ngắn)', hint: 'Để trống nếu là việc theo lệnh' }, { k: 'lenh_id', label: 'Lệnh sản xuất', type: 'select', opts: le }, { k: 'cong_doan_id', label: 'Công đoạn', type: 'select', opts: cd }, { k: 'sl_giao', label: 'SL giao', type: 'number' }, { k: 'han', label: 'Hạn', type: 'date' }, { k: 'trang_thai', label: 'Trạng thái', type: 'select', opts: Object.entries(TT_GV).map(([v, [l]]) => ({ v, l })) }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} />
}
