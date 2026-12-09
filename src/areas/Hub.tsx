// Trang chủ mọi mục lớn: PHẦN LỚN là tổng quan số liệu thật (thẻ xanh/vàng/đỏ → trang chi tiết), bên dưới là nút danh sách gọn.
import { useNavigate } from 'react-router'
import { useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { useOwnerCtx } from '../apps/owner/ctx'
import { useQuyen } from '../core/quyen'
import { ChiSoGrid } from '../ui/ChiSo'
import { hienModule } from './hien'
import { areaById } from './index'
import type { AreaModule } from './types'

/** Nhóm có thẻ chỉ số phía máy chủ (server/chi-so.js). */
const CO_CHI_SO = new Set(['giam-sat', 'ho-so', 'thue', 'san-xuat', 'nhan-su', 'tai-chinh', 'nhap-khau', 'sale'])
/** Nhóm theo file Excel dùng thẻ chỉ số của mục cũ tương ứng. */
const CHI_SO_CUA: Record<string, string> = { 'nhom-nhap-lieu': 'san-xuat', 'nhom-kho': 'san-xuat', 'nhom-bao-cao': 'tai-chinh', 'nhom-cong-no': 'tai-chinh' }
export default function AreaHub({ id }: { id: string }) {
  const { s, user } = useOwnerCtx(), q = useQuyen(), area = areaById(id)
  const items = useMemo(() => (area?.modules ?? []).filter((m) => hienModule(m, { tenant: s.tenant, user, q })), [area, s.tenant, user, q])
  if (!area) return <p className="py-10 text-center text-muted text-sm">Không tìm thấy khu vực.</p>
  const cs = CHI_SO_CUA[id] ?? id
  if (area.mau) return <div className="py-1.5 pb-6" style={{ ['--c' as string]: area.mau }}>
    <div className="nhom-dau"><h2>{area.label}</h2><p>{area.title}</p></div>
    {CO_CHI_SO.has(cs) && <ChiSoGrid nhom={cs} />}
    <NhomList mau={area.mau} ten={`${area.label} (${items.length})`} items={items} />
  </div>
  return <div className="py-1.5 pb-6">
    {CO_CHI_SO.has(id) && <ChiSoGrid nhom={id} />}
    <h2 className="text-[12.5px] font-semibold text-muted mb-1.5">Các mục</h2>
    <ModuleList items={items} />
  </div>
}
/** Nút danh sách gọn: điện thoại 1 cột, máy tính 2–3 cột; mỗi dòng icon + tên + mô tả ngắn. */
export function ModuleList({ items }: { items: AreaModule[] }) {
  const nav = useNavigate()
  if (!items.length) return <p className="text-muted text-sm">Khu vực này sắp có.</p>
  return <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-1.5">
    {items.map((m) => <button key={m.to} type="button" onClick={() => nav(m.to, { viewTransition: true })}
      className="card flex items-center gap-2 px-2.5 py-1.5 min-h-[42px] text-left hover:border-primary/40 active:scale-[0.99] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
      <span className="w-7 h-7 rounded-lg grid place-items-center text-white shrink-0" style={{ background: 'linear-gradient(135deg, #3b82f6, #1d5fe0 60%, #0b2a5b)' }}><m.icon className="w-4 h-4" /></span>
      <span className="min-w-0 flex-1"><span className="block font-semibold text-[13.5px] text-ink leading-tight truncate">{m.label}</span><span className="hidden sm:block text-[11.5px] text-muted leading-snug truncate">{m.desc}</span></span>
      <ChevronRight className="w-4 h-4 text-muted shrink-0" />
    </button>)}
  </div>
}
/** Danh sách nhóm theo mẫu «Danh mục sheet»: dải màu chữ trắng đậm + dòng chấm màu, tên đậm, mô tả xám. */
export function NhomList({ mau, ten, items }: { mau: string; ten: string; items: AreaModule[] }) {
  const nav = useNavigate()
  if (!items.length) return <p className="text-muted text-sm">Bạn chưa có quyền xem mục nào trong nhóm này.</p>
  return <div className="nhom-the max-w-[860px]">
    <div className="dai-nhom !rounded-none" style={{ background: mau }}>{ten.toUpperCase()}</div>
    {items.map((m) => <button key={m.to} type="button" className="nhom-dong" onClick={() => nav(m.to, { viewTransition: true })}>
      <span className="nhom-cham" /><m.icon className="w-4 h-4 shrink-0 nav-ico" />
      <span className="min-w-0 flex-1"><b className="text-[14px] text-ink">{m.label}</b><span className="text-[12.5px] text-muted"> – {m.desc}</span></span>
      <ChevronRight className="w-4 h-4 text-muted shrink-0" />
    </button>)}
  </div>
}
