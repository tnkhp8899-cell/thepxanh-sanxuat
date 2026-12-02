// Hạng mục Nhập khẩu: lô hàng (ngoại tệ × tỷ giá) + chi phí nhập phân bổ → giá vốn từng mặt hàng; "Về kho" lập phiếu nhập thành phẩm có giá vốn.
import { useState } from 'react'
import { StatRow } from '../../ui/StatRow'
import { PackageCheck } from 'lucide-react'
import { DataTable, Toolbar } from '../../ui/ops'
import { num, viDate } from '../../core/format'
import { Sheet, toast, explainError } from '../../ui/kit'
import { sx } from '../../core/sx-api'
import { CrudTab, Live, Loader, nameOf, refreshAll, today, useOpts, useSx, type Row } from '../_shared/crud'

const CP = [{ v: 'van-chuyen', l: 'Vận chuyển' }, { v: 'thue-nk', l: 'Thuế nhập khẩu' }, { v: 'hai-quan', l: 'Hải quan' }, { v: 'bao-hiem', l: 'Bảo hiểm' }, { v: 'luu-kho', l: 'Lưu kho' }, { v: 'khac', l: 'Khác' }]
const TT: Record<string, [string, string]> = { dat: ['Đang đặt / về', 'pill-warn'], 've-kho': ['Đã về kho', 'pill-ok'], huy: ['Huỷ', 'pill-bad'] }
export default function NkLoPage() {
  const ncc = useOpts('ncc'), [lo, setLo] = useState<Row | null>(null)
  return <><div className="pt-2"><StatRow trang="nk-lo" /></div><Live text="Giá vốn lô = tiền hàng × tỷ giá + chi phí nhập (phân bổ theo giá trị hoặc số lượng). VAT nhập khẩu không vào giá vốn." />
    <CrudTab table="nk-lo" title="Lô hàng" addLabel="Thêm lô" defaults={{ ngay: today(), tien_te: 'USD', ty_gia: 25000, phan_bo: 'gia-tri' }}
      cols={[{ h: 'Số lô', r: (r) => <b>{r.so}</b> }, { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'NCC', r: (r) => nameOf(ncc, r.ncc_id) }, { h: 'Tiền tệ', r: (r) => `${r.tien_te} × ${num(r.ty_gia)}` },
        { h: 'Trạng thái', r: (r) => <span className={`pill ${(TT[r.trang_thai] ?? TT.dat)[1]}`}>{(TT[r.trang_thai] ?? TT.dat)[0]}</span> }, { h: '', r: (r) => <button type="button" className="btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); setLo(r) }}>Hàng & giá vốn</button> }]}
      fields={[{ k: 'so', label: 'Số lô', req: true }, { k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'ncc_id', label: 'Nhà cung cấp', type: 'select', opts: ncc }, { k: 'tien_te', label: 'Tiền tệ' }, { k: 'ty_gia', label: 'Tỷ giá', type: 'number' },
        { k: 'phan_bo', label: 'Phân bổ chi phí theo', type: 'select', opts: [{ v: 'gia-tri', l: 'Giá trị hàng' }, { v: 'so-luong', l: 'Số lượng' }] }, { k: 'ghi_chu', label: 'Ghi chú', full: true }]} />
    <Sheet open={!!lo} onClose={() => setLo(null)} title={`Lô ${lo?.so ?? ''}`}>{lo && <ChiTiet lo={lo} />}</Sheet></>
}
function ChiTiet({ lo }: { lo: Row }) {
  const sp = useOpts('san-pham?nganh=tat-ca'), ncc = useOpts('ncc'), gv = useSx<Row>('nk-gia-von?lo=' + lo.id), [busy, setBusy] = useState(false)
  const veKho = async () => { if (!confirm('Nhập toàn bộ lô vào kho thành phẩm với giá vốn đã tính?')) return; setBusy(true); try { const r = await sx.postPath<any>(`nk-lo/${lo.id}/ve-kho`, { ngay: today() }); toast(`Đã nhập kho ${r.dong} mặt hàng, giá vốn ${num(r.tong)} đ`); refreshAll() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) } }
  const g = gv.data
  return <div className="space-y-4">
    <CrudTab table="nk-dong" title="Mặt hàng" addLabel="Thêm mặt hàng" defaults={{ lo_id: lo.id }} filter={(r) => r.lo_id === lo.id}
      cols={[{ h: 'Mặt hàng', r: (r) => nameOf(sp, r.san_pham_id) }, { h: 'SL', num: true, r: (r) => num(r.so_luong) }, { h: `Đơn giá (${lo.tien_te})`, num: true, r: (r) => num(r.don_gia_nt, 2) }]}
      fields={[{ k: 'lo_id', label: 'Lô', type: 'select', opts: [{ v: lo.id, l: lo.so }], req: true }, { k: 'san_pham_id', label: 'Mặt hàng', type: 'select', opts: sp, req: true }, { k: 'so_luong', label: 'Số lượng', type: 'number', req: true }, { k: 'don_gia_nt', label: `Đơn giá ${lo.tien_te}`, type: 'number' }]} />
    <CrudTab table="nk-chi-phi" title="Chi phí lô" addLabel="Thêm chi phí" defaults={{ lo_id: lo.id, loai: 'van-chuyen' }} filter={(r) => r.lo_id === lo.id}
      cols={[{ h: 'Loại', r: (r) => nameOf(CP, r.loai) }, { h: 'Số tiền', num: true, r: (r) => num(r.so_tien) }, { h: 'NCC dịch vụ', r: (r) => nameOf(ncc, r.ncc_id) }]}
      fields={[{ k: 'lo_id', label: 'Lô', type: 'select', opts: [{ v: lo.id, l: lo.so }], req: true }, { k: 'loai', label: 'Loại', type: 'select', opts: CP, req: true }, { k: 'so_tien', label: 'Số tiền (đ)', type: 'number', req: true }, { k: 'ncc_id', label: 'NCC dịch vụ', type: 'select', opts: ncc }, { k: 'ghi_chu', label: 'Ghi chú', full: true }]} />
    <Loader loading={gv.loading} err={gv.err} reload={gv.reload}>
      <h3 className="font-semibold">Giá vốn: tiền hàng {num(g?.tien_hang ?? 0)} + chi phí {num(g?.chi_phi ?? 0)} = <b>{num(g?.tong ?? 0)} đ</b></h3>
      <DataTable rows={((g?.dong ?? []) as Row[])} cols={[{ h: 'Mặt hàng', r: (r) => `${r.ma ?? ''} ${r.ten ?? ''}` }, { h: 'Tiền hàng', num: true, r: (r) => num(r.tien_hang) }, { h: 'CP phân bổ', num: true, r: (r) => num(r.chi_phi_pb) }, { h: 'Giá vốn / đv', num: true, r: (r) => <b>{num(r.gia_von)}</b> }]} />
    </Loader>
    {lo.trang_thai === 'dat' && <Toolbar><button type="button" disabled={busy} className="btn-primary btn-md" onClick={veKho}><PackageCheck className="w-4 h-4" />Về kho (nhập thành phẩm)</button></Toolbar>}
  </div>
}
