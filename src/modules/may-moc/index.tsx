// Máy móc & bảo trì — dữ liệu thật: danh sách máy, công đoạn, trạng thái, ngày bảo trì kế tiếp.
import { lazy } from 'react'
import { Cog, Gauge, Siren } from 'lucide-react'
import Hub from '../../ui/Hub'
import { num, viDate, todayISO } from '../../core/format'
import { Pill } from '../_shared/bits'
import { CrudTab, nameOf, useOpts, maTuCap } from '../_shared/crud'
import { TepDinhKem } from '../_shared/tep'
import { HanPill } from '../_shared/han'
const Andon = lazy(() => import('./Andon'))
const Oee = lazy(() => import('./Oee'))

const TT = [{ v: 'chay', l: 'Đang chạy' }, { v: 'dung', l: 'Dừng' }, { v: 'bao-tri', l: 'Bảo trì' }, { v: 'hong', l: 'Hỏng' }]
export default function MayMocPage() {
  return <Hub base="/owner/may-moc" label="Máy móc" sections={[{ k: 'danh-sach', label: 'Danh sách máy', icon: Cog, el: () => <May /> }, { k: 'andon', label: 'Andon', icon: Siren, el: () => <Andon /> }, { k: 'oee', label: 'OEE', icon: Gauge, el: () => <Oee /> }]} />
}
function May() {
  const cd = useOpts('cong-doan', (r) => r.ten), now = todayISO()
  return <CrudTab table="may" title="Máy" addLabel="Thêm máy" defaults={{ trang_thai: 'chay' }} extra={(r) => <TepDinhKem bang="may" id={r.id} label="Giấy kiểm định, hồ sơ máy" />} cols={[
    { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, { h: 'Công đoạn', r: (r) => nameOf(cd, r.cong_doan_id) }, { h: 'Trạng thái', r: (r) => TT.find((t) => t.v === r.trang_thai)?.l ?? r.trang_thai ?? '' },
    { h: 'Bảo trì kế', r: (r) => r.bao_tri_ke && r.bao_tri_ke <= now ? <Pill cls="pill-warn">{viDate(r.bao_tri_ke)}</Pill> : viDate(r.bao_tri_ke) }, { h: 'Kiểm định', r: (r) => (r.kiem_dinh_han ? <HanPill han={r.kiem_dinh_han} /> : '—') }, { h: 'Chi phí/giờ', num: true, r: (r) => (r.chi_phi_gio ? num(r.chi_phi_gio) + ' đ' : '—') }, { h: 'Ghi chú', r: (r) => r.ghi_chu ?? '' },
  ]} fields={[...maTuCap('Mã máy'), { k: 'ten', label: 'Tên', req: true }, { k: 'cong_doan_id', label: 'Công đoạn', type: 'select', opts: cd }, { k: 'chi_phi_gio', label: 'Chi phí máy đ/giờ chạy (khấu hao + bảo trì)', type: 'number', hint: 'Để trống = không tính vào giá thành' }, { k: 'trang_thai', label: 'Trạng thái', type: 'select', opts: TT }, { k: 'bao_tri_ke', label: 'Bảo trì kế tiếp', type: 'date' }, { k: 'kiem_dinh_so', label: 'Số giấy kiểm định (thiết bị nghiêm ngặt)' }, { k: 'kiem_dinh_ngay', label: 'Ngày kiểm định', type: 'date' }, { k: 'kiem_dinh_han', label: 'Hạn kiểm định lại', type: 'date', hint: 'Nhắc trước 30 ngày ở Hồ sơ pháp lý' }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} />
}
