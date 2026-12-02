// Hồ sơ nhân viên (TẦNG CHUNG): bộ phận, hạng mục phụ trách, kiểu lương; tạo tài khoản app nhân viên (đăng nhập SĐT);
// nút “Ảnh & lịch sử” mở ảnh NV chụp, lịch sử thay đổi đầy đủ, báo cáo tháng đã gửi (ChiTiet.tsx).
import { lazy, Suspense, useState } from 'react'
import { FolderOpen, KeyRound, UserRound } from 'lucide-react'
import Hub from '../../ui/Hub'
import { num } from '../../core/format'
import { PROJECT } from '../../project'
import { tenMang } from '../../core/mang'
import { tyLeMang } from '../../../shared/quyen.js'
import { addStaff } from '../../core/store'
import { Sheet, explainError, toast } from '../../ui/kit'
import { Field } from '../../ui/ops'
import { Pill } from '../_shared/bits'
import { CrudTab, refreshAll, useOpts, type Row, maTuCap } from '../_shared/crud'
import { sx } from '../../core/sx-api'
const ChiTietNv = lazy(() => import('./ChiTiet'))

export const BO_PHAN = PROJECT.boPhan.map((b) => ({ v: b.id, l: b.ten }))
export const KIEU_LUONG = [{ v: 'sx', l: 'Sản xuất: công + sản lượng' }, { v: 'co-dinh', l: 'Văn phòng: lương cố định' }, { v: 'sale', l: 'Sale: lương cứng + hoa hồng' }]
const mangText = (v: unknown) => tyLeMang(v).map(([k, t]) => `${tenMang(k)}${t < 1 ? ' ' + Math.round(t * 100) + '%' : ''}`).join(', ') || '—'

export default function NhanVienPage() {
  return <Hub base="/owner/nhan-vien" label="Nhân viên" sections={[{ k: 'ho-so', label: 'Hồ sơ nhân viên', icon: UserRound, el: () => <HoSo /> }]} />
}
function HoSo() {
  const ca = useOpts('ca', (r) => `${r.ten} (${r.gio_vao}–${r.gio_ra})`), cd = useOpts('cong-doan', (r) => r.ten), xg = useOpts('xuong', (r) => r.ten), [tk, setTk] = useState<Row | null>(null), [ct, setCt] = useState<Row | null>(null)
  return <>
    <CrudTab table="nhan-vien" title="Nhân viên" addLabel="Thêm nhân viên" defaults={{ bo_phan: 'san-xuat', kieu_luong: 'sx', active: 1, mang: '["ro-da"]' }}
      note="Một danh sách cho toàn công ty. Nhân viên đăng nhập app bằng số điện thoại trong hồ sơ (bấm “Tạo tài khoản app”)."
      toolbar={<span className="text-[12.5px] text-muted">Bấm 1 dòng để sửa.</span>}
      cols={[
        { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Họ tên', r: (r) => r.ten }, { h: 'SĐT', r: (r) => r.sdt ?? '' },
        { h: 'Bộ phận', r: (r) => BO_PHAN.find((b) => b.v === r.bo_phan)?.l ?? r.bo_phan }, { h: 'Hạng mục phụ trách', r: (r) => mangText(r.mang) },
        { h: 'Kiểu lương', r: (r) => (r.kieu_luong === 'sx' ? `Công ${num(r.luong_ngay)}đ + SL` : r.kieu_luong === 'sale' ? `Cứng ${num(r.luong_co_ban)}đ + ${num(r.hoa_hong_pct, 2)}%` : `Cố định ${num(r.luong_co_ban)}đ`) },
        { h: 'Hồ sơ', r: (r) => <button type="button" className="btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); setCt(r) }}><FolderOpen className="w-4 h-4" />Ảnh & lịch sử</button> },
        { h: 'App', r: (r) => <button type="button" className="btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); setTk(r) }}><KeyRound className="w-4 h-4" />{r.user_id ? 'Đã có' : 'Tạo tài khoản'}</button> },
        { h: 'Trạng thái', r: (r) => (r.active ? <Pill cls="pill-ok">Đang làm</Pill> : <Pill cls="pill-mute">Nghỉ</Pill>) },
      ]}
      fields={[
        ...maTuCap('Mã nhân viên'), { k: 'ten', label: 'Họ tên', req: true }, { k: 'sdt', label: 'Số điện thoại (đăng nhập app)' }, { k: 'chuc_vu', label: 'Chức vụ' },
        { k: 'bo_phan', label: 'Bộ phận', type: 'select', opts: BO_PHAN, req: true }, { k: 'mang', label: 'Hạng mục chính (lương tính thẳng vào đây) – làm nhiều hạng mục thì nhập tỷ lệ', type: 'mang', hint: 'Làm nhiều hạng mục: nhập % cho từng hạng mục (trống = chia đều). Lãi lỗ từng hạng mục tính lương theo tỷ lệ này.' },
        { k: 'kieu_luong', label: 'Kiểu lương', type: 'select', opts: KIEU_LUONG, req: true }, { k: 'luong_ngay', label: 'Đơn giá 1 công (đ) – kiểu sản xuất', type: 'number' },
        { k: 'luong_co_ban', label: 'Lương cố định / lương cứng tháng (đ)', type: 'number' }, { k: 'hoa_hong_pct', label: 'Hoa hồng % doanh số (sale)', type: 'number' },
        { k: 'phu_cap_thang', label: 'Phụ cấp tháng (đ)', type: 'number' }, { k: 'bhxh_luong', label: 'Mức lương đóng BHXH (đ)', type: 'number', hint: 'Chỉ trừ khi bật BHXH trong cài đặt' },
        { k: 'ca_id', label: 'Ca làm', type: 'select', opts: ca, empty: '— ca mặc định —' }, { k: 'xuong_id', label: 'Xưởng chấm công', type: 'select', opts: xg, empty: '— xưởng đầu tiên —' },
        { k: 'cong_doan_id', label: 'Công đoạn chính', type: 'select', opts: cd }, { k: 'to_doi', label: 'Tổ / đội' },
        { k: 'ngay_vao', label: 'Ngày vào làm', type: 'date' }, { k: 'ngay_sinh', label: 'Ngày sinh', type: 'date' }, { k: 'cccd', label: 'Số CCCD' }, { k: 'dia_chi', label: 'Địa chỉ', full: true },
        { k: 'active', label: 'Đang làm việc', type: 'check', hint: 'Bỏ chọn khi nghỉ việc' }, { k: 'ngay_nghi', label: 'Ngày nghỉ việc', type: 'date', hint: 'HĐLĐ, BHXH, khám SK: Nhân sự › An toàn lao động' }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' },
      ]} />
    {tk && <TaoTaiKhoan nv={tk} onClose={() => setTk(null)} />}
    {ct && <Suspense fallback={null}><ChiTietNv nv={ct} onClose={() => setCt(null)} /></Suspense>}
  </>
}
/** Tạo tài khoản app (vai trò công nhân) theo SĐT hồ sơ. Mật khẩu chỉ gửi dạng băm. */
function TaoTaiKhoan({ nv, onClose }: { nv: Row; onClose: () => void }) {
  const [pw, setPw] = useState(''), [busy, setBusy] = useState(false)
  const go = async () => {
    if (!nv.sdt) return toast('Hồ sơ chưa có số điện thoại', 'err'); if (pw.length < 8) return toast('Mật khẩu tối thiểu 8 ký tự', 'err')
    setBusy(true)
    try { const r = await addStaff('', { name: nv.ten, phone: nv.sdt, password: pw, role: 'driver' }); await sx.patch('nhan-vien', nv.id, { user_id: r.userId }); toast('Đã tạo tài khoản. Báo nhân viên số điện thoại và mật khẩu ban đầu.'); refreshAll(); onClose() }
    catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) }
  }
  return <Sheet open onClose={onClose} title={`Tài khoản app: ${nv.ten}`}>
    {nv.user_id ? <p className="text-[13.5px]">Nhân viên này đã có tài khoản (đăng nhập bằng SĐT {nv.sdt}). Đổi mật khẩu / khoá ở Cài đặt › Người dùng.</p> : <>
      <p className="text-[13px] text-muted mb-2">Đăng nhập app nhân viên bằng SĐT <b>{nv.sdt || '(chưa có)'}</b>. Đặt mật khẩu ban đầu rồi báo trực tiếp cho nhân viên.</p>
      <Field label="Mật khẩu ban đầu (≥ 8 ký tự)"><input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
      <div className="flex justify-end gap-2 mt-3"><button type="button" className="btn-ghost btn-md" onClick={onClose}>Huỷ</button><button type="button" disabled={busy} className="btn-primary btn-md" onClick={() => void go()}>{busy ? 'Đang tạo…' : 'Tạo tài khoản'}</button></div>
    </>}
  </Sheet>
}
