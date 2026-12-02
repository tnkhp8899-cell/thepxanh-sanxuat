// Chi tiết hoá đơn (sửa đầu HĐ, dòng hàng, gắn phiếu + gợi ý, file gốc), nhập XML (1 hoặc nhiều file), đọc QR từ ảnh.
import { useEffect, useState } from 'react'
import { Link2, Trash2 } from 'lucide-react'
import { DataTable } from '../../ui/ops'
import { Sheet, explainError, toast } from '../../ui/kit'
import { num, viDate, todayISO } from '../../core/format'
import { sx, getNganh } from '../../core/sx-api'
import { call } from '../../core/api'
import { Fields, FormSheet, refreshAll, useOpts, nameOf, type FieldSpec, type Row } from '../_shared/crud'
import { TepDinhKem } from '../_shared/tep'
import { Note } from '../../ui/Note'

const SUAT = ['10%', '8%', '5%', '0%', 'KCT', 'KKKNT'].map((v) => ({ v, l: v }))
const LOAI_PHIEU: Record<string, string> = { 'kho-tp': 'Kho TP', 'kho-day': 'Kho dây', 'thu-chi': 'Thu chi', 'nk-lo': 'Nhập khẩu' }
type ChiTiet = { item: Row; dong: Row[]; phieu: Row[]; goi_y: Row[] }

/** Đọc QR trong ảnh: BarcodeDetector (nếu trình duyệt có) → jsQR (tải khi cần). */
export async function docAnhQr(f: File): Promise<string | null> {
  const bmp = await createImageBitmap(f)
  const BD = (globalThis as any).BarcodeDetector
  if (BD) { try { const r = await new BD({ formats: ['qr_code'] }).detect(bmp); if (r?.[0]?.rawValue) return r[0].rawValue } catch { /* rơi về jsQR */ } }
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k)
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.drawImage(bmp, 0, 0, w, h)
  const { default: jsQR } = await import('jsqr'), d = g.getImageData(0, 0, w, h)
  return jsQR(d.data, w, h, { inversionAttempts: 'attemptBoth' })?.data ?? null
}
const dauFields = (ra: boolean, khach: { v: string; l: string }[], ncc: { v: string; l: string }[]): FieldSpec[] => [
  { k: 'ngay', label: 'Ngày lập', type: 'date', req: true }, { k: 'ky_hieu', label: 'Ký hiệu', hint: 'vd 1C26TAA' }, { k: 'so', label: 'Số hoá đơn', req: true }, { k: 'mau_so', label: 'Mẫu số' },
  ...(ra ? [{ k: 'khach_id', label: 'Khách hàng', type: 'select' as const, opts: khach, hint: 'Trống = tự khớp theo MST người mua' }, { k: 'ten_mua', label: 'Tên người mua' }, { k: 'mst_mua', label: 'MST người mua' }]
    : [{ k: 'ncc_id', label: 'Nhà cung cấp', type: 'select' as const, opts: ncc, hint: 'Trống = tự khớp theo MST người bán' }, { k: 'ten_ban', label: 'Tên người bán' }, { k: 'mst_ban', label: 'MST người bán' }]),
  { k: 'tien_hang', label: 'Tiền hàng (chưa thuế)', type: 'number', req: true }, { k: 'thue_suat', label: 'Thuế suất', type: 'select', opts: [...SUAT, { v: 'nhieu', l: 'Nhiều thuế suất' }] },
  { k: 'tien_thue', label: 'Tiền thuế GTGT', type: 'number' }, { k: 'tong', label: 'Tổng thanh toán', type: 'number', hint: 'Trống = tiền hàng + thuế' },
  { k: 'trang_thai', label: 'Trạng thái', type: 'select', opts: [{ v: 'hop-le', l: 'Hợp lệ' }, { v: 'huy', l: 'Đã huỷ' }, { v: 'thay-the', l: 'Thay thế' }, { v: 'dieu-chinh', l: 'Điều chỉnh' }] },
  { k: 'ma_cqt', label: 'Mã CQT' }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' },
]
/** Mở hoá đơn: mới (nhập tay / từ QR) → form; đã có → chi tiết + gắn phiếu. */
export function HoaDonSheet({ cur, onClose }: { cur: Row | Record<string, any> | null; onClose: () => void }) {
  const khach = useOpts('khach'), ncc = useOpts('ncc'), moi = !!cur && !cur.id, ra = cur?.loai === 'ra'
  const [ct, setCt] = useState<ChiTiet | null>(null)
  const tai = (id: string) => sx.get<Row>('hoa-don', id).then((r) => setCt(r as unknown as ChiTiet)).catch((e) => toast(explainError(e), 'err'))
  useEffect(() => { setCt(null); if (cur?.id) void tai(cur.id) }, [cur?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const fields = dauFields(ra, khach, ncc)
  if (moi) {
    const init = { ngay: todayISO(), trang_thai: 'hop-le', ...cur }
    return <FormSheet open title={`${ra ? 'Hoá đơn bán ra' : 'Hoá đơn mua vào'}${cur.nguon === 'qr' ? ' – từ QR (kiểm tra lại)' : ''}`} fields={fields} init={init} onClose={onClose}
      extra={cur._qr ? <Note>Đã đọc QR: {String(cur._qr).slice(0, 160)}. Ô nào trống là QR không có – nhập theo bản in.</Note> : undefined}
      onSubmit={(b) => sx.create('hoa-don', { ...b, loai: cur.loai, nguon: cur.nguon || 'tay' })} />
  }
  const it = ct?.item
  const gan = async (g: Row) => { try { setCt(await sx.postPath<ChiTiet>(`hoa-don/${encodeURIComponent(cur!.id)}/gan`, { loai_phieu: g.loai_phieu, phieu_id: g.phieu_id })); refreshAll() } catch (e) { toast(explainError(e), 'err') } }
  return <Sheet open={!!cur} onClose={onClose} title={it ? `HĐ ${it.ky_hieu ?? ''} số ${it.so} · ${viDate(it.ngay)}` : 'Hoá đơn'}>
    {!it ? <div className="text-[12.5px] text-muted">Đang tải…</div> : <ChiTietHd ct={ct!} fields={fields} khach={khach} ncc={ncc} onGan={gan} onDoi={setCt} onClose={onClose} />}
  </Sheet>
}
function ChiTietHd({ ct, fields, khach, ncc, onGan, onDoi, onClose }: { ct: ChiTiet; fields: FieldSpec[]; khach: { v: string; l: string }[]; ncc: { v: string; l: string }[]; onGan: (g: Row) => void; onDoi: (c: ChiTiet) => void; onClose: () => void }) {
  const it = ct.item, ra = it.loai === 'ra', [sua, setSua] = useState(false), [f, setF] = useState<Row>(it), [busy, setBusy] = useState(false)
  useEffect(() => setF(it), [it])
  const luu = async () => { setBusy(true); try { const b: Record<string, any> = {}; for (const x of fields) b[x.k] = f[x.k] === '' ? null : f[x.k]; onDoi(await sx.patch('hoa-don', it.id, b) as unknown as ChiTiet); setSua(false); toast('Đã lưu'); refreshAll() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) } }
  const xoa = async () => { if (!confirm('Xoá hoá đơn này? (gỡ cả liên kết phiếu)')) return; try { await sx.remove('hoa-don', it.id); toast('Đã xoá'); refreshAll(); onClose() } catch (e) { toast(explainError(e), 'err') } }
  const boGan = async (p: Row) => { if (!confirm(`Bỏ gắn phiếu ${p.so}?`)) return; try { const r = await fetchDel(it.id, p.lk); onDoi(r); refreshAll() } catch (e) { toast(explainError(e), 'err') } }
  const dt = ra ? (it.khach_id ? nameOf(khach, it.khach_id) : it.ten_mua) : (it.ncc_id ? nameOf(ncc, it.ncc_id) : it.ten_ban)
  return <>
    {!sua ? <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1 text-[12.5px]">
      <span className="text-muted">{ra ? 'Người mua' : 'Người bán'}</span><b className="col-span-1 sm:col-span-3">{dt || '—'} {(ra ? it.mst_mua : it.mst_ban) && <span className="text-muted font-normal">· MST {ra ? it.mst_mua : it.mst_ban}</span>}</b>
      <span className="text-muted">Tiền hàng</span><b className="num">{num(it.tien_hang)}</b><span className="text-muted">VAT {it.thue_suat === 'nhieu' ? '(nhiều)' : it.thue_suat ?? ''}</span><b className="num">{num(it.tien_thue)}</b>
      <span className="text-muted">Tổng</span><b className="num">{num(it.tong)}</b><span className="text-muted">Nguồn</span><span>{it.nguon === 'xml' ? 'XML' : it.nguon === 'qr' ? 'QR' : 'Nhập tay'}{it.ma_cqt ? ` · CQT ${it.ma_cqt}` : ''}</span>
      {it.trang_thai !== 'hop-le' && <><span className="text-muted">Trạng thái</span><b className="text-[var(--bad)]">{({ huy: 'Đã huỷ', 'thay-the': 'Thay thế', 'dieu-chinh': 'Điều chỉnh' } as Record<string, string>)[it.trang_thai]}</b></>}
      {it.theo_suat?.length > 1 && <span className="col-span-2 sm:col-span-4 text-muted">{it.theo_suat.map((t: Row) => `${t.thue_suat}: ${num(t.tien_hang)} / VAT ${num(t.tien_thue)}`).join(' · ')}</span>}
    </div> : <Fields fields={fields} f={f} set={(k, v) => setF((o) => ({ ...o, [k]: v }))} />}
    <div className="flex gap-2 mt-2">
      {!sua ? <button type="button" className="btn-ghost btn-sm" onClick={() => setSua(true)}>Sửa đầu hoá đơn</button> : <><button type="button" className="btn-primary btn-sm" disabled={busy} onClick={() => void luu()}>Lưu</button><button type="button" className="btn-ghost btn-sm" onClick={() => { setSua(false); setF(it) }}>Huỷ</button></>}
      <button type="button" className="btn-ghost btn-sm text-[var(--bad)] ml-auto" onClick={() => void xoa()}><Trash2 />Xoá</button>
    </div>
    {ct.dong.length > 0 && <div className="mt-3"><b className="text-[13px]">Dòng hàng ({ct.dong.length})</b>
      <DataTable rows={ct.dong} maxH="30vh" cols={[{ h: 'Tên', r: (d) => d.ten }, { h: 'ĐVT', r: (d) => d.dvt ?? '' }, { h: 'SL', num: true, r: (d) => (d.so_luong != null ? num(d.so_luong, 3) : '') }, { h: 'Đơn giá', num: true, r: (d) => (d.don_gia != null ? num(d.don_gia, 2) : '') }, { h: 'Thành tiền', num: true, r: (d) => num(d.thanh_tien) }, { h: 'TS', r: (d) => d.thue_suat ?? '' }]} /></div>}
    <div className="mt-3 border-t border-line pt-2"><b className="text-[13px]">Phiếu đã gắn ({ct.phieu.length})</b>
      {ct.phieu.length ? <ul className="divide-y divide-line text-[12.5px]">{ct.phieu.map((p) => <li key={p.lk} className="flex items-center gap-2 py-1"><span className="text-muted w-20 shrink-0">{LOAI_PHIEU[p.loai_phieu]}</span><b>{p.so}</b><span className="text-muted">{viDate(p.ngay)}</span><span className="num ml-auto">{p.tien != null ? num(p.tien) : ''}</span><button type="button" className="p-1" aria-label={`Bỏ gắn ${p.so}`} onClick={() => void boGan(p)}><Trash2 className="w-4 h-4 text-[var(--bad)]" /></button></li>)}</ul>
        : <div className="text-[12.5px] text-muted">Chưa gắn phiếu nào.</div>}
      {ct.goi_y.length > 0 && <><div className="text-[12.5px] mt-2 font-semibold">Gợi ý (cùng đối tác, ±20 ngày, gần số tiền nhất)</div>
        <ul className="divide-y divide-line text-[12.5px]">{ct.goi_y.slice(0, 8).map((g) => <li key={g.loai_phieu + g.phieu_id} className="flex items-center gap-2 py-1"><span className="text-muted w-20 shrink-0">{g.kieu}</span><b>{g.so}</b><span className="text-muted">{viDate(g.ngay)}</span><span className="num ml-auto">{g.tien != null ? num(g.tien) : ''}</span><button type="button" className="btn-ghost btn-sm" onClick={() => onGan(g)}><Link2 />Gắn</button></li>)}</ul></>}
    </div>
    <TepDinhKem bang="hoa-don" id={it.id} label="Bản PDF / ảnh hoá đơn" />
  </>
}
const fetchDel = (id: string, lk: string) => call<ChiTiet>('DELETE', `/sx/hoa-don/${encodeURIComponent(id)}/gan?lk=${encodeURIComponent(lk)}&nganh=${encodeURIComponent(getNganh())}`)

/** Nhập XML: 1 file → xem trước rồi lưu; nhiều file → lưu lần lượt các HĐ đoán được ra/vào và chưa trùng, báo kết quả. */
export function NhapXmlSheet({ ds, onClose, onMo }: { ds: string[] | null; onClose: () => void; onMo: (r: Row) => void }) {
  const [kq, setKq] = useState<Row[]>([]), [busy, setBusy] = useState(false), [taoNcc, setTaoNcc] = useState(true), [loaiTay, setLoaiTay] = useState<Record<number, string>>({})
  useEffect(() => {
    if (!ds) return; setKq([]); setLoaiTay({})
    void (async () => { const out: Row[] = []; for (let i = 0; i < ds.length; i++) { try { out.push({ ...(await sx.postPath<Record<string, any>>('hoa-don/doc-xml', { xml: ds[i] })), id: String(i) }) } catch (e) { out.push({ id: String(i), err: explainError(e) }) } setKq([...out]) } })()
  }, [ds])
  const body = (r: Row, loai: string) => ({ loai, nguon: 'xml', so: r.hd.so, ky_hieu: r.hd.ky_hieu, mau_so: r.hd.mau_so, ngay: r.hd.ngay, mst_ban: r.hd.ban.mst, ten_ban: r.hd.ban.ten, dia_chi_ban: r.hd.ban.dia_chi, mst_mua: r.hd.mua.mst, ten_mua: r.hd.mua.ten, tien_hang: r.hd.tien_hang, tien_thue: r.hd.tien_thue, tong: r.hd.tong, ma_cqt: r.hd.ma_cqt, tien_te: r.hd.tien_te, ty_gia: r.hd.ty_gia, dong: r.hd.dong, theo_suat: r.hd.theo_suat, tao_doi_tac: taoNcc })
  const luu = async () => {
    setBusy(true); let n = 0, cuoi: Row | null = null
    for (const r of kq) {
      const loai = r.loai || loaiTay[+r.id]; if (r.err || r.trung || !loai || r.da) continue
      try { const x = await sx.create<Row>('hoa-don', body(r, loai)) as unknown as Row; r.da = true; n++; cuoi = x.item } catch (e) { r.err = explainError(e) }
    }
    setKq([...kq]); setBusy(false); toast(`Đã lưu ${n} hoá đơn`); refreshAll()
    if (n === 1 && kq.length === 1 && cuoi) onMo(cuoi)
  }
  const sanSang = kq.filter((r) => !r.err && !r.trung && !r.da && (r.loai || loaiTay[+r.id])).length
  return <Sheet open={!!ds} onClose={onClose} title={`Nhập XML hoá đơn điện tử (${ds?.length ?? 0} file)`}>
    <Note>Đọc thẳng file XML (không OCR). Bán ra / mua vào đoán theo MST công ty; trùng số + ký hiệu + MST người bán sẽ bỏ qua.</Note>
    {kq[0]?.canh && <div className="text-[12.5px] text-[var(--warn)] mb-1">{kq[0].canh}</div>}
    <DataTable rows={kq} maxH="50vh" empty="Đang đọc…" cols={[
      { h: 'Số', r: (r) => (r.err ? <span className="text-[var(--bad)]">Lỗi</span> : <b>{r.hd.ky_hieu} {r.hd.so}</b>) },
      { h: 'Ngày', r: (r) => (r.hd ? viDate(r.hd.ngay) : '') },
      { h: 'Đối tác', r: (r) => (r.err ? r.err : <span className="line-clamp-1">{(r.loai || loaiTay[+r.id]) === 'ra' ? r.hd.mua.ten : r.hd.ban.ten}{r.doi_tac ? ' ✓' : ''}</span>) },
      { h: 'Tổng', num: true, r: (r) => (r.hd ? num(r.hd.tong) : '') },
      { h: 'Loại', r: (r) => (r.err ? '' : r.loai ? (r.loai === 'ra' ? 'Bán ra' : 'Mua vào') : <select className="input !h-[26px] !py-0" aria-label="Loại" value={loaiTay[+r.id] ?? ''} onChange={(e) => setLoaiTay((o) => ({ ...o, [+r.id]: e.target.value }))}><option value="">Chọn…</option><option value="vao">Mua vào</option><option value="ra">Bán ra</option></select>) },
      { h: '', r: (r) => (r.da ? <span className="text-[var(--ok)]">Đã lưu</span> : r.trung ? <span className="text-[var(--warn)]">Trùng</span> : '') },
    ]} />
    <label className="flex items-center gap-1.5 text-[12.5px] mt-2"><input type="checkbox" className="w-4 h-4" checked={taoNcc} onChange={(e) => setTaoNcc(e.target.checked)} />Tạo nhà cung cấp mới khi MST người bán chưa có</label>
    <div className="flex gap-2 mt-3 justify-end"><button type="button" className="btn-ghost btn-md" onClick={onClose}>Đóng</button><button type="button" className="btn-primary btn-md" disabled={busy || !sanSang} onClick={() => void luu()}>{busy ? 'Đang lưu…' : `Lưu ${sanSang} hoá đơn`}</button></div>
  </Sheet>
}
