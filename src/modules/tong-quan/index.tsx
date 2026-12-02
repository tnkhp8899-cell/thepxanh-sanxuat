// Tổng quan: chủ có nhiều công ty thấy bảng HỢP NHẤT trước; sau đó là công ty đang chọn: thẻ chỉ số thật (sản xuất, tiền, công nợ, nhân sự, lãi lỗ) + lối tắt tới từng nhóm.
// Mỗi thẻ xanh/vàng/đỏ, bấm vào đi thẳng trang chi tiết. Máy chủ lọc theo quyền + hạng mục người xem.
import { useNavigate } from 'react-router'
import { ChevronRight, FileDown } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { quyenMuc, useQuyen } from '../../core/quyen'
import { NAV_AREAS } from '../../areas'
import { hienArea } from '../../areas/hien'
import { ChiSoGrid } from '../../ui/ChiSo'
import HopNhat from './HopNhat'

export default function SxHome() {
  const nav = useNavigate(), { s, user } = useOwnerCtx(), q = useQuyen()
  const nhom = NAV_AREAS.filter((a) => a.modules && hienArea(a, { tenant: s.tenant, user, q }))
  return <div className="py-2 pb-6">
    {q?.chu && <HopNhat hienTai={s.tenant.id} />}
    <ChiSoGrid nhom="tong-quan" />
    {quyenMuc('bao-cao') !== false && <div className="flex flex-wrap gap-2 mb-4"><button type="button" className="btn-ghost btn-md" onClick={() => nav('/owner/bao-cao/tong-ket', { viewTransition: true })}><FileDown className="w-4 h-4" />Xuất PDF tổng kết kỳ</button></div>}
    <h2 className="text-[14px] font-semibold text-ink mb-2">Đi tới nhóm</h2>
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-1.5">
      {nhom.map((a) => <button key={a.id} type="button" onClick={() => nav(a.to, { viewTransition: true })} className="card flex items-center gap-2 px-3 py-2 min-h-[48px] text-left hover:border-primary/40">
        <a.icon className="w-[18px] h-[18px] text-primary shrink-0" /><span className="min-w-0 flex-1 font-semibold text-[13.5px] truncate">{a.label}</span><ChevronRight className="w-4 h-4 text-muted" /></button>)}
    </div>
  </div>
}
