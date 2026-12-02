// Danh mục sản xuất (lõi dùng chung) — dữ liệu thật: quy cách, định mức tiêu hao (BOM), công đoạn (đánh dấu công đoạn trừ kho), sản phẩm.
import { ListTree, Package, Ruler, Workflow } from 'lucide-react'
import Hub from '../../ui/Hub'
import { num } from '../../core/format'
import { VAI_TRO } from '../../../shared/sx-logic.js'
import { CrudTab, nameOf, useOpts } from '../_shared/crud'

const VT = Object.entries(VAI_TRO as Record<string, string>).map(([v, l]) => ({ v, l }))
export default function CongDoanPage() {
  return <Hub base="/owner/cong-doan" label="Quy cách & định mức" sections={[
    { k: 'quy-cach', label: 'Quy cách', icon: Ruler, el: () => <QuyCach /> },
    { k: 'dinh-muc', label: 'Định mức dây (BOM)', icon: ListTree, el: () => <DinhMuc /> },
    { k: 'cong-doan', label: 'Công đoạn', icon: Workflow, el: () => <CongDoan /> },
    { k: 'san-pham', label: 'Sản phẩm', icon: Package, el: () => <SanPham /> },
  ]} />
}
function QuyCach() {
  return <CrudTab table="quy-cach" title="Quy cách" addLabel="Thêm quy cách" cols={[
    { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, { h: 'Nhóm', r: (r) => r.nhom ?? '' }, { h: 'Kích thước (m)', r: (r) => [r.dai_m, r.rong_m, r.cao_m].filter((x) => x != null).join(' × ') || '—' }, { h: 'Mắt lưới', r: (r) => r.mat_luoi ?? '' },
    { h: 'Ø lưới/viền/buộc', r: (r) => [r.d_luoi_mm, r.d_vien_mm, r.d_buoc_mm].map((x) => (x == null ? '–' : num(x, 1))).join(' / ') },
  ]} fields={[{ k: 'ma', label: 'Mã quy cách', req: true, hint: 'vd RD-2x1x1-8x10' }, { k: 'ten', label: 'Tên', req: true }, { k: 'nhom', label: 'Nhóm', hint: 'ro-da / tham-da / luoi-han…' }, { k: 'mat_luoi', label: 'Mắt lưới', hint: 'vd 8x10' }, { k: 'dai_m', label: 'Dài (m)', type: 'number' }, { k: 'rong_m', label: 'Rộng (m)', type: 'number' }, { k: 'cao_m', label: 'Cao (m)', type: 'number' }, { k: 'd_luoi_mm', label: 'Ø dây lưới (mm)', type: 'number' }, { k: 'd_vien_mm', label: 'Ø dây viền (mm)', type: 'number' }, { k: 'd_buoc_mm', label: 'Ø dây buộc (mm)', type: 'number' }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} />
}
function DinhMuc() {
  const qc = useOpts('quy-cach'), md = useOpts('ma-day')
  return <CrudTab table="dinh-muc" title="Định mức" addLabel="Thêm định mức" note="Kg dây tiêu hao cho 1 đơn vị sản phẩm, theo vai trò. Báo sản lượng ở công đoạn trừ kho sẽ tự xuất kho theo bảng này." cols={[
    { h: 'Quy cách', r: (r) => <b>{nameOf(qc, r.quy_cach_id)}</b> }, { h: 'Vai trò', r: (r) => VAI_TRO[r.vai_tro] ?? r.vai_tro }, { h: 'Mã dây', r: (r) => nameOf(md, r.ma_day_id) }, { h: 'Kg / đơn vị', num: true, r: (r) => num(r.kg_dv, 3) }, { h: 'Hao hụt', num: true, r: (r) => `${num(r.hao_hut_pct ?? 0, 1)}%` },
  ]} fields={[{ k: 'quy_cach_id', label: 'Quy cách', type: 'select', opts: qc, req: true }, { k: 'vai_tro', label: 'Vai trò', type: 'select', opts: VT, req: true }, { k: 'ma_day_id', label: 'Mã dây', type: 'select', opts: md, req: true }, { k: 'kg_dv', label: 'Kg / đơn vị', type: 'number', req: true }, { k: 'hao_hut_pct', label: 'Hao hụt (%)', type: 'number' }]} />
}
function CongDoan() {
  return <CrudTab table="cong-doan" title="Công đoạn" addLabel="Thêm công đoạn" defaults={{ active: 1, tru_kho: 0 }} note="Chỉ đánh dấu “trừ kho” ở công đoạn tạo ra thành phẩm (vd đan lưới) để không trừ dây 2 lần khi nhiều công đoạn cùng báo." cols={[
    { h: 'Thứ tự', num: true, r: (r) => r.thu_tu ?? '' }, { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, { h: 'Đơn vị', r: (r) => r.don_vi ?? '' }, { h: 'Năng suất/giờ', num: true, r: (r) => r.nang_suat_gio ?? '' }, { h: 'Trừ kho', r: (r) => (r.tru_kho ? 'Có' : '—') }, { h: 'Đang dùng', r: (r) => (r.active ? 'Có' : 'Ngưng') },
  ]} fields={[{ k: 'ma', label: 'Mã', req: true }, { k: 'ten', label: 'Tên', req: true }, { k: 'thu_tu', label: 'Thứ tự', type: 'number' }, { k: 'don_vi', label: 'Đơn vị', hint: 'cái / kg / m²' }, { k: 'nang_suat_gio', label: 'Năng suất / giờ', type: 'number' }, { k: 'nhom_sp', label: 'Nhóm sản phẩm' }, { k: 'tru_kho', label: 'Trừ kho', type: 'check', hint: 'Báo sản lượng ở đây thì trừ dây + nhập thành phẩm' }, { k: 'active', label: 'Đang dùng', type: 'check', hint: 'Bỏ chọn để ngưng' }]} />
}
function SanPham() {
  const qc = useOpts('quy-cach')
  return <CrudTab table="san-pham" title="Sản phẩm" addLabel="Thêm sản phẩm" defaults={{ dvt: 'cái', active: 1 }} cols={[
    { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, { h: 'Nhóm', r: (r) => r.nhom }, { h: 'ĐVT', r: (r) => r.dvt ?? '' }, { h: 'Quy cách', r: (r) => nameOf(qc, r.quy_cach_id) }, { h: 'Kg/ĐV', num: true, r: (r) => r.kg_dv != null ? num(r.kg_dv, 2) : '—' }, { h: 'Giá bán', num: true, r: (r) => r.gia_ban != null ? num(r.gia_ban) : '—' },
  ]} fields={[{ k: 'ma', label: 'Mã sản phẩm', req: true, hint: 'Lưới hàn: LH-<Ø>-<ô>-<mạ>, đơn vị kg' }, { k: 'ten', label: 'Tên', req: true }, { k: 'nhom', label: 'Nhóm', req: true }, { k: 'dvt', label: 'Đơn vị tính' }, { k: 'quy_cach_id', label: 'Quy cách', type: 'select', opts: qc }, { k: 'kg_dv', label: 'Kg / đơn vị', type: 'number' }, { k: 'gia_ban', label: 'Giá bán tham khảo (đ)', type: 'number' }, { k: 'active', label: 'Đang bán', type: 'check', hint: 'Bỏ chọn để ngưng' }]} />
}
