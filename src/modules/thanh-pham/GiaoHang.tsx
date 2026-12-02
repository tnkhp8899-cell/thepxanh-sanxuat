// Xe & chuyến giao hàng (tự quản, không dùng dữ liệu app xe): mỗi chuyến gắn phiếu xuất / đơn → cước, xăng dầu, phí khác tính vào đơn.
// Xăng dầu để trống = km × định mức xe (lít/100 km) × giá dầu (Tham số). Tiền trả thật vẫn lập phiếu chi "CP bán hàng" ở Thu chi (KQKD lấy từ đó, không cộng 2 lần).
// API: /sx/xe, /sx/chuyen-giao, GET /sx/chi-phi-giao?tu&den
import { DataTable, RangePicker, Toolbar, useRange } from '../../ui/ops'
import { num, viDate } from '../../core/format'
import { CrudTab, Live, Loader, nameOf, today, useOpts, useSx, type Row } from '../_shared/crud'

const LOAI_XE = [{ v: 'nha', l: 'Xe công ty' }, { v: 'thue', l: 'Xe thuê ngoài' }]
const tien = (r: Row) => (r.cuoc ?? 0) + (r.nhien_lieu ?? 0) + (r.phi_khac ?? 0)

export function Xe() {
  return <CrudTab table="xe" title="Xe" addLabel="Thêm xe" defaults={{ loai: 'nha', trang_thai: 'dung' }} note="Danh mục xe giao hàng riêng của app sản xuất. Định mức lít/100 km dùng để tự tính xăng dầu chuyến."
    cols={[{ h: 'Biển số', r: (r) => <b>{r.bien_so}</b> }, { h: 'Tên / loại xe', r: (r) => r.ten ?? '' }, { h: 'Sở hữu', r: (r) => nameOf(LOAI_XE, r.loai) }, { h: 'Tải trọng', num: true, r: (r) => (r.tai_trong_kg ? num(r.tai_trong_kg) + ' kg' : '—') }, { h: 'Định mức', num: true, r: (r) => (r.dinh_muc_l ? `${num(r.dinh_muc_l, 1)} l/100km` : '—') }, { h: 'Trạng thái', r: (r) => (r.trang_thai === 'ngung' ? 'Ngừng dùng' : 'Đang dùng') }]}
    fields={[{ k: 'bien_so', label: 'Biển số', req: true }, { k: 'ten', label: 'Tên / loại xe' }, { k: 'loai', label: 'Sở hữu', type: 'select', opts: LOAI_XE }, { k: 'tai_trong_kg', label: 'Tải trọng (kg)', type: 'number' }, { k: 'dinh_muc_l', label: 'Định mức dầu (lít / 100 km)', type: 'number' },
      { k: 'trang_thai', label: 'Trạng thái', type: 'select', opts: [{ v: 'dung', l: 'Đang dùng' }, { v: 'ngung', l: 'Ngừng dùng' }] }, { k: 'ghi_chu', label: 'Ghi chú', full: true }]} />
}
export function Chuyen() {
  const xe = useOpts('xe', (r) => `${r.bien_so}${r.ten ? ' – ' + r.ten : ''}`), dh = useOpts('don-hang', (r) => r.so), kh = useOpts('khach'), px = useOpts('kho-tp', (r) => (r.loai === 'xuat' ? `${r.so} · ${viDate(r.ngay)}` : ''))
  const pxOpts = px.filter((o) => o.l)
  return <CrudTab table="chuyen-giao" title="Chuyến giao" addLabel="Thêm chuyến" defaults={{ ngay: today() }}
    note="Chọn phiếu xuất → tự lấy đơn, khách, kg. Để trống xăng dầu: tự tính theo km × định mức xe × giá dầu (Tham số). Trả tiền thật vẫn lập phiếu chi “CP bán hàng”."
    cols={[{ h: 'Số', r: (r) => <b>{r.so}</b> }, { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Xe', r: (r) => nameOf(xe, r.xe_id) }, { h: 'Đơn', r: (r) => nameOf(dh, r.don_id) }, { h: 'Khách', r: (r) => nameOf(kh, r.khach_id) }, { h: 'Nơi giao', r: (r) => r.diem_den ?? '' },
      { h: 'Km', num: true, r: (r) => num(r.km ?? 0) }, { h: 'Kg', num: true, r: (r) => num(r.kg ?? 0) }, { h: 'Cước', num: true, r: (r) => num(r.cuoc ?? 0) }, { h: 'Xăng dầu', num: true, r: (r) => num(r.nhien_lieu ?? 0) }, { h: 'Phí khác', num: true, r: (r) => num(r.phi_khac ?? 0) }, { h: 'Cộng', num: true, r: (r) => <b>{num(tien(r))}</b> }]}
    fields={[{ k: 'so', label: 'Số chuyến (để trống = tự cấp)' }, { k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'xe_id', label: 'Xe', type: 'select', opts: xe }, { k: 'tai_xe', label: 'Tài xế' },
      { k: 'phieu_id', label: 'Phiếu xuất (tuỳ chọn)', type: 'select', opts: pxOpts }, { k: 'don_id', label: 'Đơn hàng', type: 'select', opts: dh }, { k: 'diem_den', label: 'Nơi giao' },
      { k: 'km', label: 'Km (đi + về)', type: 'number' }, { k: 'kg', label: 'Khối lượng chở (kg)', type: 'number' }, { k: 'cuoc', label: 'Cước / thuê xe (đ)', type: 'number' }, { k: 'nhien_lieu', label: 'Xăng dầu (đ)', type: 'number' }, { k: 'phi_khac', label: 'Cầu đường, bốc xếp (đ)', type: 'number' }, { k: 'ghi_chu', label: 'Ghi chú', full: true }]} />
}
export function ChiPhiGiao() {
  const { from, to, set } = useRange('m'), { items, data, loading, err, reload } = useSx<Row>(`chi-phi-giao?tu=${from}&den=${to}`), t = data?.tong ?? {}
  return <><Live text="Chi phí giao từng đơn = cước + xăng dầu + phí khác của các chuyến gắn đơn. % = chi phí ÷ giá trị đơn (theo dòng hàng)." />
    <Toolbar><RangePicker from={from} to={to} on={set} /></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable foot rows={items} empty="Chưa có chuyến giao trong kỳ." cols={[
      { h: 'Đơn', r: (r) => <b>{r.so ?? 'Không gắn đơn'}</b>, f: 'Cộng' }, { h: 'Khách', r: (r) => r.khach ?? '—' }, { h: 'Chuyến', num: true, r: (r) => r.chuyen, f: num(t.chuyen ?? 0) }, { h: 'Km', num: true, r: (r) => num(r.km), f: num(t.km ?? 0) }, { h: 'Kg', num: true, r: (r) => num(r.kg), f: num(t.kg ?? 0) },
      { h: 'Cước', num: true, r: (r) => num(r.cuoc), f: num(t.cuoc ?? 0) }, { h: 'Xăng dầu', num: true, r: (r) => num(r.nhien_lieu), f: num(t.nhien_lieu ?? 0) }, { h: 'Phí khác', num: true, r: (r) => num(r.phi_khac), f: num(t.phi_khac ?? 0) },
      { h: 'Chi phí giao', num: true, r: (r) => <b>{num(r.tong)}</b>, f: num(t.tong ?? 0) }, { h: 'Giá trị đơn', num: true, r: (r) => (r.gia_tri ? num(r.gia_tri) : '—'), f: num(t.gia_tri ?? 0) },
      { h: '% đơn', num: true, r: (r) => (r.pct == null ? '—' : <span className={r.pct > 5 ? 'text-[var(--bad)] font-semibold' : ''}>{num(r.pct, 1)}%</span>) }, { h: 'đ/kg', num: true, r: (r) => (r.d_kg == null ? '—' : num(r.d_kg)) }]} /></Loader></>
}
