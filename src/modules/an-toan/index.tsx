// AN TOÀN LAO ĐỘNG (Nhân sự, đợt pháp lý): hồ sơ lao động trên chính hồ sơ NV (HĐLĐ, BHXH, khám SK, huấn luyện ATVSLĐ),
// cấp phát BHLĐ (hạn thay), sổ tai nạn lao động (+ ảnh / PDF biên bản). Hạn gom về Hồ sơ pháp lý › Hạn sắp đến.
import { useState } from 'react'
import { Ambulance, HardHat, IdCard } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable } from '../../ui/ops'
import { num, viDate, vnd } from '../../core/format'
import { CrudTab, FormSheet, Loader, nameOf, useOpts, useSx, today, type Row } from '../_shared/crud'
import { sx } from '../../core/sx-api'
import { TepDinhKem } from '../_shared/tep'
import { HanPill } from '../_shared/han'

const HD = [{ v: 'thu-viec', l: 'Thử việc' }, { v: 'xac-dinh', l: 'Xác định thời hạn' }, { v: 'khong-xac-dinh', l: 'Không xác định thời hạn' }, { v: 'thoi-vu', l: 'Thời vụ / khoán' }]
const NHOM_AT = ['1', '2', '3', '4', '5', '6'].map((v) => ({ v, l: 'Nhóm ' + v }))
const MUC = [{ v: 'nhe', l: 'Nhẹ' }, { v: 'nang', l: 'Nặng' }, { v: 'chet', l: 'Chết người' }]
export default function AnToanPage() {
  return <Hub base="/owner/an-toan" label="An toàn lao động" sections={[
    { k: 'ho-so-ld', label: 'Hồ sơ lao động', icon: IdCard, el: () => <HoSoLd /> },
    { k: 'bhld', label: 'Cấp phát BHLĐ', icon: HardHat, el: () => <Bhld /> },
    { k: 'tai-nan', label: 'Sổ tai nạn', icon: Ambulance, el: () => <TaiNan /> },
  ]} />
}
const F_LD = [
  { k: 'hd_loai', label: 'Loại HĐLĐ', type: 'select' as const, opts: HD }, { k: 'hd_so', label: 'Số HĐLĐ' }, { k: 'hd_tu', label: 'HĐ từ ngày', type: 'date' as const }, { k: 'hd_den', label: 'HĐ đến ngày', type: 'date' as const, hint: 'Trống = không thời hạn' },
  { k: 'dong_bhxh', label: 'Đóng BHXH', type: 'check' as const, hint: 'Có đóng BHXH / BHYT / BHTN' }, { k: 'so_bhxh', label: 'Số sổ BHXH' }, { k: 'bhxh_tu', label: 'Đóng từ ngày (báo tăng)', type: 'date' as const },
  { k: 'kham_sk_ngay', label: 'Khám sức khoẻ ngày', type: 'date' as const }, { k: 'kham_sk_han', label: 'Hạn khám lại', type: 'date' as const },
  { k: 'at_nhom', label: 'Nhóm huấn luyện ATVSLĐ', type: 'select' as const, opts: NHOM_AT }, { k: 'at_han', label: 'Hạn thẻ / chứng nhận an toàn', type: 'date' as const },
  { k: 'active', label: 'Đang làm việc', type: 'check' as const, hint: 'Bỏ chọn khi nghỉ' }, { k: 'ngay_nghi', label: 'Ngày nghỉ việc (báo giảm)', type: 'date' as const },
]
function HoSoLd() {
  const { items, loading, err, reload } = useSx<Row>('nhan-vien'), [cur, setCur] = useState<Row | null>(null), [nghi, setNghi] = useState(false)
  const rows = items.filter((r) => nghi || r.active)
  return <>
    <div className="tb flex items-center gap-2"><label className="flex items-center gap-1.5 text-[12.5px]"><input type="checkbox" className="w-4 h-4" checked={nghi} onChange={(e) => setNghi(e.target.checked)} />Cả người đã nghỉ</label><span className="text-[12px] text-muted ml-auto">{rows.length} người · bấm 1 dòng để sửa</span></div>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={rows} onRow={setCur} cols={[
      { h: 'Nhân viên', r: (r) => <b>{r.ma} – {r.ten}</b> }, { h: 'HĐLĐ', r: (r) => (r.hd_loai ? HD.find((h) => h.v === r.hd_loai)?.l : <span className="text-muted">—</span>) },
      { h: 'HĐ đến', r: (r) => (r.hd_loai === 'khong-xac-dinh' ? 'Không thời hạn' : <HanPill han={r.hd_den} />) }, { h: 'BHXH', r: (r) => (r.so_bhxh || (r.dong_bhxh ? <span className="pill pill-warn">chưa có số</span> : '—')) },
      { h: 'Khám SK', r: (r) => <HanPill han={r.kham_sk_han} /> }, { h: 'Huấn luyện AT', r: (r) => (r.at_nhom ? `N${r.at_nhom} · ` : '') }, { h: 'Hạn AT', r: (r) => <HanPill han={r.at_han} /> },
    ]} /></Loader>
    <FormSheet open={!!cur} title={cur ? `Hồ sơ lao động: ${cur.ten}` : ''} fields={F_LD} init={cur ?? {}} onClose={() => setCur(null)} onSubmit={(b) => sx.patch('nhan-vien', cur!.id, b)}
      extra={cur ? <TepDinhKem bang="nhan-vien" id={cur.id} label="HĐLĐ, giấy khám SK, chứng nhận (ảnh / PDF)" /> : undefined} />
  </>
}
function Bhld() {
  const nv = useOpts('nhan-vien')
  return <CrudTab table="bhld" title="Cấp phát BHLĐ" addLabel="Cấp phát" defaults={{ ngay: today(), so_luong: 1 }}
    cols={[{ h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Nhân viên', r: (r) => nameOf(nv, r.nhan_vien_id) }, { h: 'Vật tư', r: (r) => <b>{r.vat_tu}</b> }, { h: 'SL', num: true, r: (r) => num(r.so_luong) }, { h: 'Hạn thay', r: (r) => <HanPill han={r.han_thay} nhac={7} /> }, { h: 'Ghi chú', r: (r) => r.ghi_chu ?? '' }]}
    fields={[{ k: 'nhan_vien_id', label: 'Nhân viên', type: 'select', opts: nv, req: true }, { k: 'ngay', label: 'Ngày cấp', type: 'date', req: true }, { k: 'vat_tu', label: 'Vật tư (găng tay, kính, giày, mũ…)', req: true }, { k: 'so_luong', label: 'Số lượng', type: 'number' }, { k: 'han_thay', label: 'Hạn thay', type: 'date' }, { k: 'ghi_chu', label: 'Ghi chú' }]} />
}
function TaiNan() {
  const nv = useOpts('nhan-vien')
  return <CrudTab table="tai-nan" title="Tai nạn lao động" addLabel="Ghi tai nạn" defaults={{ ngay: today(), muc_do: 'nhe' }} extra={(r) => <TepDinhKem bang="tai-nan" id={r.id} label="Biên bản, ảnh hiện trường" />}
    cols={[{ h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Nhân viên', r: (r) => nameOf(nv, r.nhan_vien_id) }, { h: 'Mức độ', r: (r) => <span className={`pill ${r.muc_do === 'nhe' ? 'pill-warn' : 'pill-bad'}`}>{MUC.find((m) => m.v === r.muc_do)?.l}</span> }, { h: 'Mô tả', r: (r) => r.mo_ta }, { h: 'Nghỉ', num: true, r: (r) => (r.so_ngay_nghi ? `${num(r.so_ngay_nghi)} ngày` : '') }, { h: 'Chi phí', num: true, r: (r) => (r.chi_phi ? vnd(r.chi_phi) : '') }]}
    fields={[{ k: 'nhan_vien_id', label: 'Nhân viên', type: 'select', opts: nv, req: true }, { k: 'ngay', label: 'Ngày xảy ra', type: 'date', req: true }, { k: 'muc_do', label: 'Mức độ', type: 'select', opts: MUC, req: true }, { k: 'noi_xay_ra', label: 'Nơi xảy ra' }, { k: 'mo_ta', label: 'Diễn biến', type: 'area', req: true }, { k: 'so_ngay_nghi', label: 'Số ngày nghỉ', type: 'number' }, { k: 'chi_phi', label: 'Chi phí (đ)', type: 'number' }, { k: 'xu_ly', label: 'Biện pháp xử lý / khắc phục', type: 'area' }]} />
}
