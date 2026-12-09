// KHO theo file Excel v2: TONG_HOP_KHO (dây + TP tự SX + TP mua ngoài theo loại mạ), XUAT_HAO_HUT, PHE_LIEU, KIEM_KE.
// Hao hụt / kiểm kê ghi thẳng vào kho dây (giá BQ) hoặc kho thành phẩm → tồn kho, KQKD tự cập nhật. API: /sx/tong-hop-kho, hao-hut, phe-lieu, phe-lieu-thang, kiem-ke.
import { useState } from 'react'
import { ClipboardCheck, Layers, Recycle, TrendingDown } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable } from '../../ui/ops'
import { viDate } from '../../core/format'
import { sx } from '../../core/sx-api'
import { explainError, toast } from '../../ui/kit'
import { CrudTab, Loader, Live, refreshAll, today, useOpts, useSx, type Row } from '../_shared/crud'
import { Dai, ThemTab, kgs, so, tien, tyLe } from '../_shared/excel'
import { kiemKeDong, PHE_LOAI, PHE_XU_LY } from '../../../shared/so-excel.js'
import { LOAI_MA } from '../../../shared/sx-logic.js'

const MAU = '#C2410C', o = (a: [string, string][]) => a.map(([v, l]) => ({ v, l })), ten = (a: [string, string][], k?: string) => a.find((x) => x[0] === k)?.[1] ?? '—'
const LM = Object.entries(LOAI_MA as Record<string, string>).map(([v, l]) => ({ v, l }))
export default function KhoSxPage() {
  return <Hub base="/owner/kho-sx" label="Kho" sections={[
    { k: 'tong-hop', label: 'Tổng hợp kho', icon: Layers, el: () => <TongHop /> },
    { k: 'hao-hut', label: 'Xuất hao hụt', icon: TrendingDown, el: () => <HaoHut /> },
    { k: 'phe-lieu', label: 'Phế liệu & hàng lỗi', icon: Recycle, el: () => <PheLieu /> },
    { k: 'kiem-ke', label: 'Kiểm kê', icon: ClipboardCheck, el: () => <KiemKe /> },
  ]} />
}
function TongHop() {
  const { items, loading, err, reload } = useSx<Row>('tong-hop-kho')
  return <><Dai mau={MAU}>Tổng hợp tồn kho theo loại mạ (kg)</Dai>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items.map((r) => ({ ...r, id: r.loai_ma || '-' }) as Row)} cols={[
      { h: 'Loại mạ', r: (r) => <b>{r.ten}</b> }, { h: 'Dây nguyên liệu', num: true, r: (r) => kgs(r.day_kg) }, { h: 'TP tự sản xuất', num: true, r: (r) => kgs(r.tp_tu_sx_kg) },
      { h: 'TP mua ngoài', num: true, r: (r) => kgs(r.tp_mua_kg) }, { h: 'Tổng kg', num: true, r: (r) => <b>{kgs(r.tong_kg)}</b> }, { h: 'Giá trị', num: true, r: (r) => tien(r.gia_tri) },
      { h: 'Kiểm tra', r: (r) => (r.canh === 'am' ? <span className="pill pill-bad">Có tồn âm</span> : <span className="pill pill-ok">OK</span>) },
    ]} /></Loader></>
}
function HaoHut() {
  const day = useOpts('ma-day'), sp = useOpts('san-pham')
  return <ThemTab table="hao-hut" title="phiếu hao hụt" addLabel="Xuất hao hụt" defaults={{ ngay: today(), loai_hang: 'day' }}
    note="Số dương = hụt (xuất khỏi kho), số âm = thừa (nhập lại). Dây trừ theo giá bình quân; thành phẩm thành phiếu kho TP. Giá trị hao hụt dây vào CP sản xuất khác trong Lãi lỗ."
    cols={[{ h: 'Số', r: (r) => <b>{r.so}</b> }, { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Loại', r: (r) => (r.loai_hang === 'day' ? 'Dây' : 'Thành phẩm') },
      { h: 'Mã', r: (r) => (r.loai_hang === 'day' ? day.find((x) => x.v === r.ma_day_id)?.l : sp.find((x) => x.v === r.san_pham_id)?.l) ?? '—' },
      { h: 'Số lượng', num: true, r: (r) => so(r.so_luong) }, { h: 'Kg', num: true, r: (r) => kgs(r.kg) }, { h: 'Giá trị', num: true, r: (r) => tien(r.gia_tri) }, { h: 'Lý do', r: (r) => r.ly_do ?? '—' }, { h: 'Người duyệt', r: (r) => r.nguoi_duyet ?? '—' }]}
    fields={[{ k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'loai_hang', label: 'Loại hàng', type: 'select', opts: [{ v: 'day', l: 'Dây nguyên liệu' }, { v: 'tp', l: 'Thành phẩm' }], req: true },
      { k: 'ma_day_id', label: 'Mã dây (nếu là dây)', type: 'select', opts: day }, { k: 'san_pham_id', label: 'Sản phẩm (nếu là TP)', type: 'select', opts: sp },
      { k: 'so_luong', label: 'Số lượng (kg dây / cái TP; âm = thừa)', type: 'number', req: true }, { k: 'ly_do', label: 'Lý do' }, { k: 'nguoi_duyet', label: 'Người duyệt' }]} />
}
function PheLieu() {
  const [nam, setNam] = useState(today().slice(0, 4)), t = useSx<Row>('phe-lieu-thang?nam=' + nam), sp = useOpts('san-pham')
  return <>
    <CrudTab table="phe-lieu" title="Phế liệu / hàng lỗi" addLabel="Ghi phế liệu" defaults={{ ngay: today(), loai: 'phe-sx', cach_xu_ly: 'luu-kho' }}
      cols={[{ h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Loại', r: (r) => ten(PHE_LOAI, r.loai) }, { h: 'Loại mạ', r: (r) => (LOAI_MA as Record<string, string>)[r.loai_ma] ?? '—' }, { h: 'Sản phẩm', r: (r) => sp.find((x) => x.v === r.san_pham_id)?.l ?? '—' },
        { h: 'Kg', num: true, r: (r) => kgs(r.kg) }, { h: 'Nguyên nhân', r: (r) => r.nguyen_nhan ?? '—' }, { h: 'Xử lý', r: (r) => ten(PHE_XU_LY, r.cach_xu_ly) }, { h: 'Tiền bán', num: true, r: (r) => (r.cach_xu_ly === 'ban' && r.kg && r.gia_ban ? tien(r.kg * r.gia_ban) : '—') }]}
      fields={[{ k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'loai', label: 'Loại', type: 'select', opts: o(PHE_LOAI), req: true }, { k: 'loai_ma', label: 'Loại mạ', type: 'select', opts: LM }, { k: 'san_pham_id', label: 'Sản phẩm', type: 'select', opts: sp },
        { k: 'so_luong', label: 'Số lượng (cái)', type: 'number' }, { k: 'kg', label: 'Kg', type: 'number', req: true }, { k: 'nguyen_nhan', label: 'Nguyên nhân' }, { k: 'cach_xu_ly', label: 'Cách xử lý', type: 'select', opts: o(PHE_XU_LY) }, { k: 'gia_ban', label: 'Giá bán phế (đ/kg)', type: 'number' }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} />
    <div className="mt-4"><Dai mau={MAU} phai={<input className="input !w-[90px] !min-h-8 text-ink" aria-label="Năm" value={nam} onChange={(e) => /^\d{0,4}$/.test(e.target.value) && setNam(e.target.value)} />}>Tổng hợp theo tháng – tỷ lệ phế + lỗi trên kg sản xuất</Dai>
      <Loader loading={t.loading} err={t.err} reload={t.reload}><DataTable rows={(t.items as Row[]).map((r) => ({ ...r, id: r.thang }) as Row)} cols={[
        { h: 'Tháng', r: (r) => r.thang.slice(5) + '/' + r.thang.slice(0, 4) }, { h: 'Phế SX', num: true, r: (r) => (r.co_so ? kgs(r.phe) : '—') }, { h: 'Hàng lỗi', num: true, r: (r) => (r.co_so ? kgs(r.loi) : '—') },
        { h: 'Khách trả lỗi', num: true, r: (r) => (r.co_so ? kgs(r.khach_tra) : '—') }, { h: 'Kg sản xuất', num: true, r: (r) => (r.kg_sx ? kgs(r.kg_sx) : '—') }, { h: 'Tỷ lệ phế + lỗi', num: true, r: (r) => tyLe(r.ty_le) }, { h: 'Tiền bán phế', num: true, r: (r) => (r.tien_ban ? tien(r.tien_ban) : '—') }]} /></Loader></div>
  </>
}
function KiemKe() {
  const day = useOpts('ma-day'), [busy, setBusy] = useState(false)
  const dc = async (r: Row) => { setBusy(true); try { await sx.postPath(`kiem-ke/${r.id}/dieu-chinh`, {}); toast('Đã điều chỉnh kho theo số cân'); refreshAll() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) } }
  return <><Live text="Nhập số cân thực tế; sổ sách và giá BQ chụp lúc lập phiếu. Bấm «Điều chỉnh kho» để ghi chênh lệch thành phiếu hao hụt (kho dây khớp số cân)." />
    <CrudTab table="kiem-ke" title="Phiếu kiểm kê dây" addLabel="Kiểm kê" defaults={{ ngay: today() }}
      cols={[{ h: 'Số', r: (r) => <b>{r.so}</b> }, { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Mã dây', r: (r) => day.find((x) => x.v === r.ma_day_id)?.l ?? '—' }, { h: 'Sổ sách', num: true, r: (r) => kgs(r.so_sach_kg) }, { h: 'Cân thực tế', num: true, r: (r) => kgs(r.can_kg) },
        { h: 'Chênh lệch', num: true, r: (r) => kgs(kiemKeDong(r.so_sach_kg, r.can_kg, r.gia_bq, 0).chenh) }, { h: 'Giá trị', num: true, r: (r) => tien(kiemKeDong(r.so_sach_kg, r.can_kg, r.gia_bq, 0).gia_tri) },
        { h: 'Xử lý', r: (r) => (r.hao_hut_id ? <span className="pill pill-ok">Đã điều chỉnh</span> : kiemKeDong(r.so_sach_kg, r.can_kg, r.gia_bq, 0).chenh ? <button type="button" disabled={busy} className="btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); void dc(r) }}>Điều chỉnh kho</button> : <span className="pill pill-ok">Khớp</span>) }]}
      fields={[{ k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'ma_day_id', label: 'Mã dây', type: 'select', opts: day, req: true }, { k: 'can_kg', label: 'Kg cân thực tế', type: 'number', req: true }, { k: 'nguoi_kiem', label: 'Người kiểm' }, { k: 'nguoi_duyet', label: 'Người duyệt' }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} /></>
}
