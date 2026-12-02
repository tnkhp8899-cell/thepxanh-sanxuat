// Lương tháng (tầng chung): tạm tính từ chấm công + sản lượng + khoản lương + ứng; chốt → bảng lương (bản chụp) + phiếu chi lương tự sinh.
// NV nhiều hạng mục: lương chia theo tỷ lệ hạng mục ở hồ sơ NV khi tính lãi lỗ từng hạng mục. Máy chủ chỉ trả NV thuộc hạng mục người xem.
import { lazy, useState } from 'react'
import { Lock, LockOpen, Wallet, Gift, FileSpreadsheet, Send } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num } from '../../core/format'
import { toast, explainError } from '../../ui/kit'
import { sx } from '../../core/sx-api'
import { CrudTab, Live, Loader, monthNow, nameOf, refreshAll, today, useOpts, useSx, type Row } from '../_shared/crud'
import { dacBiet } from '../../core/quyen'
const BaoCaoNv = lazy(() => import('./BaoCaoNv'))

export default function LuongPage() {
  return <Hub base="/owner/luong" label="Lương" sections={[
    { k: 'tam-tinh', label: 'Lương tháng', icon: Wallet, el: () => <TamTinh /> },
    { k: 'khoan', label: 'Thưởng / phạt / phụ cấp', icon: Gift, el: () => <Khoan /> },
    { k: 'bang', label: 'Bảng lương đã chốt', icon: FileSpreadsheet, el: () => <BangChot /> },
    { k: 'bao-cao-nv', label: 'Báo cáo tháng NV', icon: Send, el: () => <BaoCaoNv /> },
  ]} />
}
const d = (n?: number) => num(n ?? 0)
function TamTinh() {
  const [th, setTh] = useState(monthNow()), { items, data, loading, err, reload } = useSx<Row>('luong-tam-tinh?thang=' + th)
  const quy = useOpts('quy'), [qid, setQ] = useState(''), [ngay, setNgay] = useState(today()), [busy, setBusy] = useState(false)
  const chot = data?.ky?.trang_thai === 'chot', khoa = dacBiet('khoa-so') !== false
  const go = async (act: 'chot' | 'mo') => {
    if (act === 'chot' && !confirm(`Chốt lương tháng ${th}? Hệ thống tạo bảng lương + phiếu chi lương cho từng người.`)) return
    if (act === 'mo' && !confirm('Mở lại kỳ lương? Phiếu chi lương đã sinh sẽ bị huỷ.')) return
    setBusy(true); try { const r = await sx.postPath<any>(`ky-luong/${th}/${act}`, { quy_id: qid || undefined, ngay_chi: ngay }); toast(act === 'chot' ? `Đã chốt: tổng ${d(r.tong)} đ, ${r.phieu_chi} phiếu chi` + (r.ung_duyet_chua_chi ? ` · còn ${r.ung_duyet_chua_chi} phiếu ứng đã duyệt chưa chi` : '') : 'Đã mở lại kỳ lương'); refreshAll() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) }
  }
  const f = (k: string) => d(items.reduce((a, r) => a + (r[k] || 0), 0))
  return <><Live text={chot ? 'Tháng đã CHỐT – số dưới đây là tạm tính lại để đối chiếu; bảng chính thức ở tab “Bảng lương đã chốt”.' : 'Tạm tính theo số thật đến hiện tại.'} />
    <Toolbar><Field label="Tháng"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field>
      {khoa && !chot && <><Field label="Chi từ quỹ (tuỳ chọn)"><select className="input" value={qid} onChange={(e) => setQ(e.target.value)}><option value="">— không sinh phiếu chi —</option>{quy.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
        <Field label="Ngày chi"><input className="input" type="date" value={ngay} onChange={(e) => setNgay(e.target.value)} /></Field>
        <button type="button" disabled={busy} className="btn-primary btn-md" onClick={() => go('chot')}><Lock className="w-4 h-4" />Chốt lương</button></>}
      {khoa && chot && <button type="button" disabled={busy} className="btn-ghost btn-md" onClick={() => go('mo')}><LockOpen className="w-4 h-4" />Mở lại kỳ</button>}
      <span className={`pill ${chot ? 'pill-ok' : 'pill-warn'} ml-auto`}>{chot ? 'Đã chốt' : 'Đang mở'}</span></Toolbar>
    <Loader loading={loading} err={err} reload={reload}>
      <DataTable foot rows={items} empty="Chưa có nhân viên đang làm." cols={[
        { h: 'Nhân viên', r: (r) => <b>{r.ma} – {r.ten}</b>, f: 'Cộng' }, { h: 'Công', num: true, r: (r) => num(r.cong, 1) },
        { h: 'Tiền công / cơ bản', num: true, r: (r) => d((r.tien_cong || 0) + (r.co_ban || 0)) }, { h: 'Sản lượng', num: true, r: (r) => d(r.tien_sl) + (r.sl_chua_gia ? ` (${r.sl_chua_gia} chưa có đơn giá)` : '') },
        { h: 'Hoa hồng', num: true, r: (r) => d(r.hoa_hong) }, { h: 'Phụ cấp + thưởng − phạt', num: true, r: (r) => d((r.phu_cap || 0) + (r.thuong || 0) - (r.phat || 0)) },
        { h: 'Tổng thu nhập', num: true, r: (r) => d(r.tong_thu_nhap), f: f('tong_thu_nhap') }, { h: 'Trừ ứng', num: true, r: (r) => d(r.ung), f: f('ung') }, { h: 'BHXH', num: true, r: (r) => d(r.bhxh), f: f('bhxh') },
        { h: 'Thực lĩnh', num: true, r: (r) => <b>{d(r.thuc_linh)}</b>, f: f('thuc_linh') }]} />
    </Loader></>
}
function Khoan() {
  const nv = useOpts('nhan-vien')
  return <CrudTab table="khoan-luong" title="Khoản lương" addLabel="Thêm khoản" defaults={{ thang: monthNow(), loai: 'thuong' }}
    note="Thưởng / phạt / phụ cấp theo tháng; tháng đã chốt lương thì không sửa được."
    cols={[{ h: 'Tháng', r: (r) => r.thang }, { h: 'Nhân viên', r: (r) => nameOf(nv, r.nhan_vien_id) }, { h: 'Loại', r: (r) => ({ thuong: 'Thưởng', phat: 'Phạt', 'phu-cap': 'Phụ cấp' } as Record<string, string>)[r.loai] ?? r.loai }, { h: 'Số tiền', num: true, r: (r) => d(r.so_tien) }, { h: 'Ghi chú', r: (r) => r.ghi_chu ?? '' }]}
    fields={[{ k: 'nhan_vien_id', label: 'Nhân viên', type: 'select', opts: nv, req: true }, { k: 'thang', label: 'Tháng', type: 'month', req: true }, { k: 'loai', label: 'Loại', type: 'select', opts: [{ v: 'thuong', l: 'Thưởng' }, { v: 'phat', l: 'Phạt' }, { v: 'phu-cap', l: 'Phụ cấp' }], req: true }, { k: 'so_tien', label: 'Số tiền (đ)', type: 'number', req: true }, { k: 'ghi_chu', label: 'Ghi chú', full: true }]} />
}
function BangChot() {
  const [th, setTh] = useState(monthNow()), { items, loading, err, reload } = useSx<Row>('bang-luong?thang=' + th)
  const ct = (r: Row) => { try { return JSON.parse(r.chi_tiet || '{}') } catch { return {} } }
  return <><Toolbar><Field label="Tháng"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable foot rows={items} empty="Tháng này chưa chốt lương." cols={[
      { h: 'Nhân viên', r: (r) => <b>{r.ma} – {r.ten}</b>, f: 'Cộng' }, { h: 'Tổng thu nhập', num: true, r: (r) => d(ct(r).tong_thu_nhap), f: d(items.reduce((a, r) => a + (ct(r).tong_thu_nhap || 0), 0)) },
      { h: 'Thực lĩnh', num: true, r: (r) => <b>{d(ct(r).thuc_linh ?? r.thuc_linh)}</b> }, { h: 'Phiếu chi', r: (r) => (r.phieu_chi_id ? 'Đã sinh' : '—') }]} /></Loader></>
}
