// Quản lý đầu tư: vốn, khấu hao tháng, LN luỹ kế, ROI, % thu hồi, tháng hoàn vốn, màu xanh/vàng/đỏ. Mỗi khoản gắn 1 hạng mục.
import { lazy, useState } from 'react'
import { BarChart3, CalendarRange, PiggyBank, Warehouse } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num } from '../../core/format'
import { CrudTab, Live, Loader, monthNow, nameOf, today, useOpts, useSx, type Row, maTuCap } from '../_shared/crud'
import { MANG_OPTS, tenMang } from '../../core/mang'
const TaiSan = lazy(() => import('./TaiSan'))

const LOAI = [{ v: 'may', l: 'Máy móc' }, { v: 'nha-xuong', l: 'Nhà xưởng' }, { v: 'xe', l: 'Xe' }, { v: 'lo-hang', l: 'Lô hàng' }, { v: 'khac', l: 'Khác' }]
const MAU: Record<string, [string, string]> = { xanh: ['pill-ok', 'Đúng kế hoạch'], vang: ['pill-warn', 'Chậm'], do: ['pill-bad', 'Kém / lỗ'], xam: ['pill-info', 'Chưa có số liệu'] }
export default function DauTuPage() {
  return <Hub base="/owner/dau-tu" label="Đầu tư" sections={[
    { k: 'tong-hop', label: 'Hiệu quả đầu tư', icon: BarChart3, el: () => <TongHop /> },
    { k: 'danh-muc', label: 'Khoản đầu tư', icon: PiggyBank, el: () => <DanhMuc /> },
    { k: 'tai-san', label: 'Sổ tài sản & khấu hao', icon: Warehouse, el: () => <TaiSan /> },
    { k: 'thang', label: 'Doanh thu / chi phí theo tháng', icon: CalendarRange, el: () => <Thang /> },
  ]} />
}
function TongHop() {
  const [th, setTh] = useState(monthNow()), { items, data, loading, err, reload } = useSx<Row>('dau-tu-tong-hop?thang=' + th), t = data?.tong ?? {}
  return <><Live text="LN = doanh thu − chi phí ghi theo tháng + thu/chi gắn khoản đầu tư. ROI = (LN luỹ kế − khấu hao luỹ kế) ÷ vốn." />
    <Toolbar><Field label="Đến tháng"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable foot rows={items} empty="Chưa có khoản đầu tư." cols={[
      { h: 'Khoản', r: (r) => <b>{r.ma} – {r.ten}</b>, f: 'Cộng' }, { h: 'Hạng mục', r: (r) => tenMang(r.mang) }, { h: 'Vốn', num: true, r: (r) => num(r.von), f: num(t.von ?? 0) },
      { h: 'Khấu hao tháng', num: true, r: (r) => num(r.khau_hao_thang), f: num(t.khau_hao_thang ?? 0) }, { h: 'LN luỹ kế', num: true, r: (r) => num(r.ln_luy_ke), f: num(t.ln_luy_ke ?? 0) },
      { h: 'ROI', num: true, r: (r) => `${num(r.roi_pct, 1)}%` }, { h: 'Thu hồi', num: true, r: (r) => `${num(r.thu_hoi_pct, 1)}%` }, { h: 'Hoàn vốn', num: true, r: (r) => (r.hoan_von_thang ? `${r.hoan_von_thang} th` : '—') },
      { h: 'Còn lại', num: true, r: (r) => num(r.gia_tri_con_lai), f: num(t.gia_tri_con_lai ?? 0) }, { h: 'Đánh giá', r: (r) => <span className={`pill ${(MAU[r.mau] ?? MAU.xam)[0]}`}>{(MAU[r.mau] ?? MAU.xam)[1]}</span> }]} /></Loader></>
}
function DanhMuc() {
  const may = useOpts('may?nganh=tat-ca')
  return <CrudTab table="dau-tu" title="Khoản đầu tư" addLabel="Thêm khoản đầu tư" defaults={{ ngay_bat_dau: today(), so_thang_khau_hao: 60, loai: 'may', mang: 'ro-da', trang_thai: 'dang-chay' }}
    cols={[{ h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, { h: 'Loại', r: (r) => nameOf(LOAI, r.loai) }, { h: 'Hạng mục', r: (r) => tenMang(r.mang) }, { h: 'Vốn', num: true, r: (r) => num(r.von) }, { h: 'Bắt đầu', r: (r) => r.ngay_bat_dau }, { h: 'Khấu hao (tháng)', num: true, r: (r) => r.so_thang_khau_hao }]}
    fields={[...maTuCap('Mã'), { k: 'ten', label: 'Tên', req: true }, { k: 'loai', label: 'Loại', type: 'select', opts: LOAI }, { k: 'mang', label: 'Thuộc hạng mục', type: 'select', opts: MANG_OPTS, req: true },
      { k: 'von', label: 'Vốn đầu tư (đ)', type: 'number', req: true }, { k: 'ngay_bat_dau', label: 'Ngày bắt đầu', type: 'date', req: true }, { k: 'so_thang_khau_hao', label: 'Số tháng khấu hao', type: 'number' },
      { k: 'gia_tri_thu_hoi', label: 'Giá trị thu hồi cuối kỳ (đ)', type: 'number' }, { k: 'may_id', label: 'Gắn máy (tuỳ chọn)', type: 'select', opts: may },
      { k: 'trang_thai', label: 'Trạng thái', type: 'select', opts: [{ v: 'dang-chay', l: 'Đang chạy' }, { v: 'tam-dung', l: 'Tạm dừng' }, { v: 'thanh-ly', l: 'Thanh lý' }] }, { k: 'ghi_chu', label: 'Ghi chú', full: true }]} />
}
function Thang() {
  const dt = useOpts('dau-tu')
  return <CrudTab table="dau-tu-thang" title="Số liệu tháng" addLabel="Thêm tháng" defaults={{ thang: monthNow() }}
    note="Doanh thu / chi phí riêng của khoản đầu tư (khi không ghi qua thu chi). Thu chi có gắn khoản đầu tư tự cộng vào."
    cols={[{ h: 'Tháng', r: (r) => r.thang }, { h: 'Khoản', r: (r) => nameOf(dt, r.dau_tu_id) }, { h: 'Doanh thu', num: true, r: (r) => num(r.doanh_thu) }, { h: 'Chi phí', num: true, r: (r) => num(r.chi_phi) }]}
    fields={[{ k: 'dau_tu_id', label: 'Khoản đầu tư', type: 'select', opts: dt, req: true }, { k: 'thang', label: 'Tháng', type: 'month', req: true }, { k: 'doanh_thu', label: 'Doanh thu (đ)', type: 'number' }, { k: 'chi_phi', label: 'Chi phí (đ)', type: 'number' }, { k: 'ghi_chu', label: 'Ghi chú', full: true }]} />
}
