// Đơn hàng & khách — dữ liệu thật: đơn (sale cố định lúc lập), dòng hàng + giá, khách hàng, công nợ phải thu.
import { useState } from 'react'
import { FileSignature, Handshake, ReceiptText, Truck } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, PrintBtn, Toolbar } from '../../ui/ops'
import { TepDinhKem } from '../_shared/tep'
import { addDays, num, viDate } from '../../core/format'
import { Fields, FormSheet, Loader, nameOf, refreshAll, today, useOpts, useSx, type Row } from '../_shared/crud'
import { Sheet, explainError, toast } from '../../ui/kit'
import { getNganh, sx } from '../../core/sx-api'

const TTD = [{ v: 'bao-gia', l: 'Báo giá' }, { v: 'moi', l: 'Mới' }, { v: 'dang-sx', l: 'Đang sản xuất' }, { v: 'da-giao', l: 'Đã giao' }, { v: 'huy', l: 'Huỷ' }]
export default function DonHangPage() {
  return <Hub base="/owner/don-hang" label="Đơn hàng & khách" sections={[
    { k: 'don', label: 'Đơn hàng', icon: Handshake, el: () => <Don /> },
    { k: 'bao-gia', label: 'Báo giá & hợp đồng', icon: FileSignature, el: () => <Don bg /> },
  ]} />
}
function Don({ bg = false }: { bg?: boolean }) {
  const { items, loading, err, reload } = useSx<Row>('don-hang'), dong = useSx<Row>('don-hang-dong'), kh = useOpts('khach'), [cur, setCur] = useState<Row | null>(null), [moi, setMoi] = useState(false)
  const tong = (id: string) => dong.items.filter((d) => d.don_id === id).reduce((a, d) => a + (d.don_gia ?? 0) * d.so_luong, 0)
  const rows = items.filter((r) => (r.trang_thai === 'bao-gia') === bg), hom = new Date().toISOString().slice(0, 10)
  return <><Toolbar><button type="button" className="btn-primary btn-md" onClick={() => setMoi(true)}>{bg ? 'Lập báo giá' : 'Tạo đơn'}</button><span className="text-[12.5px] text-muted ml-auto">{bg ? 'Báo giá in / lưu PDF gửi khách; khách đồng ý → “Chốt thành đơn” (cấp số đơn, giữ số báo giá), in hợp đồng.' : 'Sale lấy theo khách lúc lập đơn, đổi sale khách không ảnh hưởng đơn cũ.'}</span></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={rows} onRow={setCur} empty={bg ? 'Chưa có báo giá.' : 'Chưa có đơn hàng.'} cols={[
      { h: bg ? 'Số BG' : 'Số đơn', r: (r) => <b>{r.so}</b> }, { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Khách', r: (r) => nameOf(kh, r.khach_id) }, { h: 'Loại', r: (r) => (r.loai === 'gia-cong' ? 'Gia công' : 'Bán') },
      ...(bg ? [{ h: 'Hiệu lực đến', r: (r: Row) => (r.han_bao_gia ? <span className={r.han_bao_gia < hom ? 'text-[var(--bad)] font-semibold' : ''}>{viDate(r.han_bao_gia)}{r.han_bao_gia < hom ? ' (hết hạn)' : ''}</span> : '—') }]
        : [{ h: 'Sale', r: (r: Row) => r.sale_id ?? '—' }, { h: 'HĐ / BG', r: (r: Row) => [r.so_hop_dong, r.so_bao_gia].filter(Boolean).join(' · ') || '—' }]),
      { h: 'Giá trị', num: true, r: (r) => num(tong(r.id)) }, ...(bg ? [] : [{ h: 'Trạng thái', r: (r: Row) => TTD.find((t) => t.v === r.trang_thai)?.l ?? r.trang_thai ?? 'Mới' }]),
    ]} /></Loader>
    <FormSheet open={moi} title={bg ? 'Lập báo giá' : 'Tạo đơn hàng'} init={{ ngay: today(), loai: 'ban', trang_thai: bg ? 'bao-gia' : 'moi', ...(bg ? { han_bao_gia: addDays(today(), 15) } : {}) }} onClose={() => setMoi(false)} fields={[{ k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'khach_id', label: 'Khách', type: 'select', opts: kh, req: true }, { k: 'loai', label: 'Loại', type: 'select', opts: [{ v: 'ban', l: 'Bán hàng' }, { v: 'gia-cong', l: 'Gia công' }] },
      ...(bg ? [{ k: 'han_bao_gia', label: 'Hiệu lực đến', type: 'date' as const }, { k: 'dieu_khoan', label: 'Điều kiện giao hàng / thanh toán', type: 'area' as const }] : []), { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} onSubmit={(b) => sx.create('don-hang', b)} />
    {cur && <ChiTiet don={items.find((x) => x.id === cur.id) ?? cur} dong={dong.items.filter((d) => d.don_id === cur.id)} onClose={() => setCur(null)} />}</>
}
function ChiTiet({ don, dong, onClose }: { don: Row; dong: Row[]; onClose: () => void }) {
  const sp = useOpts('san-pham?nganh=tat-ca'), [h, setH] = useState<Row>(don), [l, setL] = useState<Record<string, any>>({ so_luong: 1 }), [busy, setBusy] = useState(false)
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); try { await fn(); toast(ok); refreshAll() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) } }
  const bg = don.trang_thai === 'bao-gia', q = 'nganh=' + encodeURIComponent(getNganh()), [soHd, setSoHd] = useState('')
  return <Sheet open onClose={onClose} title={`${bg ? 'Báo giá' : 'Đơn'} ${don.so}${don.so_bao_gia ? ' (từ ' + don.so_bao_gia + ')' : ''}`}>
    <Fields fields={[{ k: 'ngay', label: 'Ngày', type: 'date' }, ...(bg ? [{ k: 'han_bao_gia', label: 'Hiệu lực đến', type: 'date' as const }] : [{ k: 'trang_thai', label: 'Trạng thái', type: 'select' as const, opts: TTD.filter((t) => t.v !== 'bao-gia') }, { k: 'so_hop_dong', label: 'Số hợp đồng' }]),
      { k: 'dieu_khoan', label: 'Điều kiện giao hàng / thanh toán (in trên BG, HĐ)', type: 'area' }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} f={h} set={(k, v) => setH((o) => ({ ...o, [k]: v }))} />
    <div className="flex flex-wrap justify-end gap-2 mt-2">
      <PrintBtn kind="bao-gia" id={don.id} q={q} label="In báo giá" />{!bg && <PrintBtn kind="hop-dong" id={don.id} q={q} label="In hợp đồng" />}
      <button type="button" disabled={busy} className="btn-ghost btn-md" onClick={() => void run(() => sx.patch('don-hang', don.id, bg ? { ngay: h.ngay, han_bao_gia: h.han_bao_gia, dieu_khoan: h.dieu_khoan, ghi_chu: h.ghi_chu } : { ngay: h.ngay, trang_thai: h.trang_thai, so_hop_dong: h.so_hop_dong, dieu_khoan: h.dieu_khoan, ghi_chu: h.ghi_chu }), 'Đã lưu')}>Lưu</button></div>
    {bg && <div className="flex flex-wrap items-end justify-end gap-2 mt-2 p-2 rounded-lg bg-[var(--surface-2,#f4f6f8)]"><label className="text-[12.5px]">Số hợp đồng (tuỳ chọn)<input className="input mt-0.5" value={soHd} onChange={(e) => setSoHd(e.target.value)} placeholder="VD 12/2026/HĐMB" /></label>
      <button type="button" disabled={busy || !dong.length} className="btn-primary btn-md" onClick={() => void run(async () => { await sx.postPath(`don-hang/${encodeURIComponent(don.id)}/chot`, { so_hop_dong: soHd || undefined }); onClose() }, 'Đã chốt thành đơn hàng')}>Chốt thành đơn</button></div>}
    <h3 className="font-semibold mt-3 mb-1 flex items-center gap-1.5"><ReceiptText className="w-4 h-4" />Dòng hàng</h3>
    <DataTable rows={dong} empty="Chưa có dòng hàng." cols={[{ h: 'Sản phẩm', r: (d) => nameOf(sp, d.san_pham_id) }, { h: 'SL', num: true, r: (d) => num(d.so_luong) }, { h: 'Đơn giá', num: true, r: (d) => num(d.don_gia ?? 0) }, { h: 'Thành tiền', num: true, r: (d) => num((d.don_gia ?? 0) * d.so_luong) }, { h: '', r: (d) => <button type="button" className="btn-ghost btn-sm" disabled={busy} onClick={() => void run(() => sx.remove('don-hang-dong', d.id), 'Đã xoá dòng')}>Xoá</button> }]} />
    <div className="mt-2"><Fields fields={[{ k: 'san_pham_id', label: 'Sản phẩm', type: 'select', opts: sp }, { k: 'so_luong', label: 'Số lượng', type: 'number' }, { k: 'don_gia', label: 'Đơn giá (đ)', type: 'number' }, { k: 'kg', label: 'Kg (nếu bán theo kg)', type: 'number' }]} f={l} set={(k, v) => setL((o) => ({ ...o, [k]: v }))} /></div>
    <div className="flex justify-end gap-2 mt-3"><button type="button" disabled={busy || !l.san_pham_id || !l.so_luong} className="btn-primary btn-md" onClick={() => void run(async () => { await sx.create('don-hang-dong', { ...l, don_id: don.id }); setL({ so_luong: 1 }) }, 'Đã thêm dòng')}>Thêm dòng</button></div>
    {!bg && <ChuyenCuaDon donId={don.id} />}
    <TepDinhKem bang="don-hang" id={don.id} label={bg ? 'File báo giá / thư khách' : 'Hồ sơ đơn (HĐ ký, PO, biên bản…)'} />
  </Sheet>
}
/** Chuyến giao của đơn: cước + xăng dầu + phí khác (nhập ở Thành phẩm › Chuyến xe). */
function ChuyenCuaDon({ donId }: { donId: string }) {
  const { items } = useSx<Row>('chuyen-giao'), ds = items.filter((c) => c.don_id === donId)
  if (!ds.length) return null
  const t = (r: Row) => (r.cuoc ?? 0) + (r.nhien_lieu ?? 0) + (r.phi_khac ?? 0)
  return <><h3 className="font-semibold mt-3 mb-1 flex items-center gap-1.5"><Truck className="w-4 h-4" />Chuyến giao · {num(ds.reduce((a, r) => a + t(r), 0))} đ</h3>
    <DataTable rows={ds} cols={[{ h: 'Số', r: (r) => r.so }, { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Km', num: true, r: (r) => num(r.km ?? 0) }, { h: 'Kg', num: true, r: (r) => num(r.kg ?? 0) }, { h: 'Chi phí', num: true, r: (r) => num(t(r)) }]} /></>
}
