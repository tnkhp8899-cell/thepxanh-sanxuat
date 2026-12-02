// THUẾ & HOÁ ĐƠN (đợt thuế): hoá đơn bán ra / mua vào gắn phiếu sẵn có, nhập XML hoá đơn điện tử, quét QR (ảnh), VAT tạm tính, xuất cho MISA / Fast.
// KHÔNG nộp thuế, KHÔNG OCR. API /api/sx/hoa-don, /vat, /xuat-ke-toan (server/thue.js). File gốc PDF / ảnh: sx_tep bang='hoa-don'.
import { lazy, useRef, useState } from 'react'
import { FileDown, FileInput, Plus, QrCode, ReceiptText, RotateCw, ShoppingCart, Calculator } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Toolbar, RangePicker, useRange } from '../../ui/ops'
import { num, viDate } from '../../core/format'
import { explainError, toast } from '../../ui/kit'
import { Pill } from '../_shared/bits'
import { Loader, refreshAll, useSx, type Row } from '../_shared/crud'
import { docQrHoaDon } from '../../../shared/hoa-don.js'
import { HoaDonSheet, NhapXmlSheet, docAnhQr } from './HoaDon'
const Vat = lazy(() => import('./Vat'))
const XuatKeToan = lazy(() => import('./XuatKeToan'))

export default function ThuePage() {
  return <Hub base="/owner/hoa-don" label="Thuế & hoá đơn" sections={[
    { k: 'ra', label: 'Hoá đơn bán ra', icon: ReceiptText, el: () => <DsHoaDon loai="ra" /> },
    { k: 'vao', label: 'Hoá đơn mua vào', icon: ShoppingCart, el: () => <DsHoaDon loai="vao" /> },
    { k: 'vat', label: 'VAT tạm tính', icon: Calculator, el: () => <Vat /> },
    { k: 'xuat', label: 'Xuất kế toán', icon: FileDown, el: () => <XuatKeToan /> },
  ]} />
}
export const TRANG_THAI: Record<string, [string, string]> = { 'hop-le': ['Hợp lệ', 'pill-ok'], huy: ['Đã huỷ', 'pill-bad'], 'thay-the': ['Thay thế', 'pill-warn'], 'dieu-chinh': ['Điều chỉnh', 'pill-warn'] }
const NGUON: Record<string, string> = { tay: 'Nhập tay', xml: 'XML', qr: 'QR' }
function DsHoaDon({ loai }: { loai: 'ra' | 'vao' }) {
  const { from, to, set } = useRange('m'), { data, loading, err, reload } = useSx<Row>(`hoa-don?loai=${loai}&tu=${from}&den=${to}`)
  const items = (data?.items ?? []) as Row[], [cur, setCur] = useState<Row | Record<string, any> | null>(null), [xml, setXml] = useState<string[] | null>(null)
  const fXml = useRef<HTMLInputElement>(null), fQr = useRef<HTMLInputElement>(null), ra = loai === 'ra'
  const tong = items.filter((r) => r.trang_thai !== 'huy').reduce((s, r) => ({ h: s.h + r.tien_hang, t: s.t + r.tien_thue }), { h: 0, t: 0 })
  const moXml = async (fs: FileList | null) => {
    if (!fs?.length) return
    const txt = await Promise.all([...fs].slice(0, 50).map((f) => (f.size > 3_000_000 ? Promise.resolve('') : f.text())))
    setXml(txt); if (fXml.current) fXml.current.value = ''
  }
  const quetQr = async (f?: File) => {
    if (!f) return
    try {
      const s = await docAnhQr(f); if (fQr.current) fQr.current.value = ''
      if (!s) return toast('Không đọc được mã QR trong ảnh – chụp gần, rõ hơn', 'err')
      const q = docQrHoaDon(s); setCur({ loai, nguon: 'qr', so: q.so, ky_hieu: q.ky_hieu, ngay: q.ngay, [ra ? 'mst_mua' : 'mst_ban']: ra ? undefined : q.mst_ban, mst_ban: q.mst_ban, tong: q.tong, ghi_chu: q.tra_cuu ? `Tra cứu: ${q.tra_cuu}` : undefined, _qr: s })
    } catch (e) { toast(explainError(e), 'err') }
  }
  return <>
    <Toolbar>
      <button type="button" className="btn-primary btn-md" onClick={() => setCur({ loai, nguon: 'tay', thue_suat: '10%' })}><Plus className="w-4 h-4" />Nhập tay</button>
      <button type="button" className="btn-ghost btn-md" onClick={() => fXml.current?.click()}><FileInput className="w-4 h-4" />Nhập XML</button>
      <button type="button" className="btn-ghost btn-md" onClick={() => fQr.current?.click()}><QrCode className="w-4 h-4" />Quét QR</button>
      <input ref={fXml} type="file" accept=".xml,text/xml,application/xml" multiple className="hidden" onChange={(e) => void moXml(e.target.files)} />
      <input ref={fQr} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void quetQr(e.target.files?.[0])} />
      <RangePicker from={from} to={to} on={set} />
      <button type="button" className="btn-ghost btn-md" aria-label="Tải lại" onClick={reload}><RotateCw className="w-4 h-4" /></button>
      <span className="text-[12.5px] text-muted ml-auto">{items.length} HĐ · {num(tong.h)} + VAT {num(tong.t)}</span>
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}>
      <DataTable rows={items} onRow={(r) => setCur(r)} empty={ra ? 'Chưa có hoá đơn bán ra trong kỳ – nhập tay, nhập XML hoặc quét QR.' : 'Chưa có hoá đơn mua vào trong kỳ – nhập XML (tải từ email / cổng hoá đơn), quét QR hoặc nhập tay.'}
        rowCls={(r) => (r.trang_thai === 'huy' ? 'opacity-50' : '')}
        cols={[
          { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Ký hiệu', r: (r) => r.ky_hieu ?? '' }, { h: 'Số', r: (r) => <b>{r.so}</b> },
          { h: ra ? 'Người mua' : 'Người bán', r: (r) => <span className="line-clamp-1">{ra ? r.ten_mua : r.ten_ban}</span> }, { h: 'MST', r: (r) => (ra ? r.mst_mua : r.mst_ban) ?? '' },
          { h: 'Tiền hàng', num: true, r: (r) => num(r.tien_hang) }, { h: 'TS', r: (r) => (r.thue_suat === 'nhieu' ? 'Nhiều' : r.thue_suat ?? '') }, { h: 'VAT', num: true, r: (r) => num(r.tien_thue) }, { h: 'Tổng', num: true, r: (r) => num(r.tong) },
          { h: 'Phiếu', num: true, r: (r) => (r.so_phieu ? r.so_phieu : <span className="text-[var(--warn)]">chưa</span>) }, { h: 'Nguồn', r: (r) => NGUON[r.nguon] ?? r.nguon },
          { h: '', r: (r) => (r.trang_thai !== 'hop-le' ? <Pill cls={TRANG_THAI[r.trang_thai]?.[1] ?? ''}>{TRANG_THAI[r.trang_thai]?.[0]}</Pill> : null) },
        ]} />
    </Loader>
    <HoaDonSheet cur={cur} onClose={() => setCur(null)} />
    <NhapXmlSheet ds={xml} onClose={() => { setXml(null); refreshAll() }} onMo={(r) => { setXml(null); setCur(r) }} />
  </>
}
