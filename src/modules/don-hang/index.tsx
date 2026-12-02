// Đơn hàng & khách — dữ liệu thật: đơn (sale cố định lúc lập), dòng hàng + giá, khách hàng, công nợ phải thu.
import { useState } from 'react'
import { Handshake, ReceiptText, Users, Wallet } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Toolbar } from '../../ui/ops'
import { num, viDate } from '../../core/format'
import { CongNo } from '../_shared/cong-no'
import { CrudTab, Fields, FormSheet, Loader, nameOf, refreshAll, soPhieu, today, useOpts, useSx, type Row } from '../_shared/crud'
import { Sheet, explainError, toast } from '../../ui/kit'
import { sx } from '../../core/sx-api'

const TTD = [{ v: 'moi', l: 'Mới' }, { v: 'dang-sx', l: 'Đang sản xuất' }, { v: 'da-giao', l: 'Đã giao' }, { v: 'huy', l: 'Huỷ' }]
export default function DonHangPage() {
  return <Hub base="/owner/don-hang" label="Đơn hàng & khách" sections={[
    { k: 'don', label: 'Đơn hàng', icon: Handshake, el: () => <Don /> },
    { k: 'khach', label: 'Khách hàng', icon: Users, el: () => <Khach /> },
    { k: 'cong-no', label: 'Công nợ phải thu', icon: Wallet, el: () => <CongNo loai="khach" /> },
  ]} />
}
function Don() {
  const { items, loading, err, reload } = useSx<Row>('don-hang'), dong = useSx<Row>('don-hang-dong'), kh = useOpts('khach'), [cur, setCur] = useState<Row | null>(null), [moi, setMoi] = useState(false)
  const tong = (id: string) => dong.items.filter((d) => d.don_id === id).reduce((a, d) => a + (d.don_gia ?? 0) * d.so_luong, 0)
  return <><Toolbar><button type="button" className="btn-primary btn-md" onClick={() => setMoi(true)}>Tạo đơn</button><span className="text-[12.5px] text-muted ml-auto">Sale lấy theo khách lúc lập đơn, đổi sale khách không ảnh hưởng đơn cũ.</span></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items} onRow={setCur} empty="Chưa có đơn hàng." cols={[
      { h: 'Số đơn', r: (r) => <b>{r.so}</b> }, { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Khách', r: (r) => nameOf(kh, r.khach_id) }, { h: 'Loại', r: (r) => (r.loai === 'gia-cong' ? 'Gia công' : 'Bán') }, { h: 'Sale', r: (r) => r.sale_id ?? '—' }, { h: 'Giá trị', num: true, r: (r) => num(tong(r.id)) }, { h: 'Trạng thái', r: (r) => TTD.find((t) => t.v === r.trang_thai)?.l ?? r.trang_thai ?? 'Mới' },
    ]} /></Loader>
    <FormSheet open={moi} title="Tạo đơn hàng" init={{ so: soPhieu('DH'), ngay: today(), loai: 'ban', trang_thai: 'moi' }} onClose={() => setMoi(false)} fields={[{ k: 'so', label: 'Số đơn', req: true }, { k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'khach_id', label: 'Khách', type: 'select', opts: kh, req: true }, { k: 'loai', label: 'Loại', type: 'select', opts: [{ v: 'ban', l: 'Bán hàng' }, { v: 'gia-cong', l: 'Gia công' }] }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} onSubmit={(b) => sx.create('don-hang', b)} />
    {cur && <ChiTiet don={cur} dong={dong.items.filter((d) => d.don_id === cur.id)} onClose={() => setCur(null)} />}</>
}
function ChiTiet({ don, dong, onClose }: { don: Row; dong: Row[]; onClose: () => void }) {
  const sp = useOpts('san-pham'), [h, setH] = useState<Row>(don), [l, setL] = useState<Record<string, any>>({ so_luong: 1 }), [busy, setBusy] = useState(false)
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); try { await fn(); toast(ok); refreshAll() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) } }
  return <Sheet open onClose={onClose} title={`Đơn ${don.so}`}>
    <Fields fields={[{ k: 'ngay', label: 'Ngày', type: 'date' }, { k: 'trang_thai', label: 'Trạng thái', type: 'select', opts: TTD }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} f={h} set={(k, v) => setH((o) => ({ ...o, [k]: v }))} />
    <div className="flex justify-end mt-2"><button type="button" disabled={busy} className="btn-ghost btn-md" onClick={() => void run(() => sx.patch('don-hang', don.id, { ngay: h.ngay, trang_thai: h.trang_thai, ghi_chu: h.ghi_chu }), 'Đã lưu đơn')}>Lưu thông tin đơn</button></div>
    <h3 className="font-semibold mt-3 mb-1 flex items-center gap-1.5"><ReceiptText className="w-4 h-4" />Dòng hàng</h3>
    <DataTable rows={dong} empty="Chưa có dòng hàng." cols={[{ h: 'Sản phẩm', r: (d) => nameOf(sp, d.san_pham_id) }, { h: 'SL', num: true, r: (d) => num(d.so_luong) }, { h: 'Đơn giá', num: true, r: (d) => num(d.don_gia ?? 0) }, { h: 'Thành tiền', num: true, r: (d) => num((d.don_gia ?? 0) * d.so_luong) }, { h: '', r: (d) => <button type="button" className="btn-ghost btn-sm" disabled={busy} onClick={() => void run(() => sx.remove('don-hang-dong', d.id), 'Đã xoá dòng')}>Xoá</button> }]} />
    <div className="mt-2"><Fields fields={[{ k: 'san_pham_id', label: 'Sản phẩm', type: 'select', opts: sp }, { k: 'so_luong', label: 'Số lượng', type: 'number' }, { k: 'don_gia', label: 'Đơn giá (đ)', type: 'number' }, { k: 'kg', label: 'Kg (nếu bán theo kg)', type: 'number' }]} f={l} set={(k, v) => setL((o) => ({ ...o, [k]: v }))} /></div>
    <div className="flex justify-end gap-2 mt-3"><button type="button" disabled={busy || !l.san_pham_id || !l.so_luong} className="btn-primary btn-md" onClick={() => void run(async () => { await sx.create('don-hang-dong', { ...l, don_id: don.id }); setL({ so_luong: 1 }) }, 'Đã thêm dòng')}>Thêm dòng</button></div>
  </Sheet>
}
function Khach() {
  return <CrudTab table="khach" title="Khách hàng" addLabel="Thêm khách" cols={[
    { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, { h: 'MST', r: (r) => r.mst ?? '' }, { h: 'Điện thoại', r: (r) => r.dien_thoai ?? '' }, { h: 'Sale phụ trách', r: (r) => r.sale_id ?? '—' }, { h: 'Địa chỉ', r: (r) => r.dia_chi ?? '' },
  ]} fields={[{ k: 'ma', label: 'Mã khách', req: true }, { k: 'ten', label: 'Tên', req: true }, { k: 'mst', label: 'Mã số thuế' }, { k: 'dien_thoai', label: 'Điện thoại' }, { k: 'sale_id', label: 'Sale phụ trách', hint: 'Tên / mã nhân viên sale' }, { k: 'dia_chi', label: 'Địa chỉ', full: true }]} />
}
