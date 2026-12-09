// BÁO CÁO & PHÂN TÍCH theo file Excel v2: BAO_CAO_KQKD_SO_SANH, BC_CDKT, BC_LCTT, PHAN_TICH_TC, DU_BAO_DONG_TIEN, VAY_NH.
// CĐKT / LCTT / dự báo: bản khung quản trị tính từ dữ liệu đã nhập (ghi rõ phần còn dở). API: /sx/kqkd-so-sanh, /sx/bc-tai-chinh, /sx/vay, /sx/vay-tinh.
import { useState } from 'react'
import { Activity, BarChart3, Banknote, Landmark, Scale, Waves } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { viDate } from '../../core/format'
import { CrudTab, Loader, monthNow, useSx, type Row } from '../_shared/crud'
import { Dai, Do, kgs, tien, tyLe } from '../_shared/excel'
import { DONG_KQKD } from '../../../shared/kqkd.js'

const MAU = '#BE185D'
const DG: Record<string, [string, string]> = { tot: ['pill-ok', 'Tốt'], 'theo-doi': ['pill-warn', 'Theo dõi'], 'rui-ro': ['pill-bad', 'Rủi ro'] }
export default function BaoCaoTcPage() {
  return <Hub base="/owner/bao-cao-tc" label="Báo cáo & phân tích" sections={[
    { k: 'so-sanh', label: 'KQKD so sánh', icon: BarChart3, el: () => <SoSanh /> },
    { k: 'cdkt', label: 'Cân đối kế toán', icon: Scale, el: () => <Cdkt /> },
    { k: 'lctt', label: 'Lưu chuyển tiền', icon: Waves, el: () => <Lctt /> },
    { k: 'phan-tich-tc', label: 'Phân tích tài chính', icon: Activity, el: () => <Pttc /> },
    { k: 'du-bao', label: 'Dự báo dòng tiền', icon: Banknote, el: () => <DuBao /> },
    { k: 'vay', label: 'Vay ngân hàng', icon: Landmark, el: () => <Vay /> },
  ]} />
}
function SoSanh() {
  const [th, setTh] = useState(monthNow()), { data, loading, err, reload } = useSx<Row>('kqkd-so-sanh?thang=' + th), c = data?.cot, t = data?.tinh_hinh
  const lech = (k: string) => (c && c.truoc[k] ? (c.chon[k] - c.truoc[k]) / Math.abs(c.truoc[k]) : null)
  const SL: [string, string, (v: unknown) => string][] = [['kg_sx', 'Sản lượng sản xuất', kgs], ['kg_ban', 'Kg bán', kgs], ['kg_gc', 'Kg trả gia công', kgs], ['gia_ban_bq', 'Giá bán BQ (đ/kg)', tien], ['gia_von_bq', 'Giá vốn BQ (đ/kg)', tien], ['bien', 'Biên lãi gộp', tyLe], ['tien_thu', 'Tiền thu khách', tien], ['tien_chi', 'Tổng tiền chi', tien]]
  const rows = [...DONG_KQKD.map(([k, l, d]) => ({ id: k, l, d: !!d, f: tien })), ...SL.map(([k, l, f]) => ({ id: k, l, d: false, f }))]
  return <><Toolbar><Field label="Tháng"><input className="input" type="month" value={th} onChange={(e) => e.target.value && setTh(e.target.value)} /></Field></Toolbar>
    <Loader loading={loading} err={err} reload={reload}>{c && <>
      <Dai mau={MAU}>Kết quả kinh doanh: tháng {th.slice(5)}/{th.slice(0, 4)} so tháng trước và luỹ kế năm</Dai>
      <DataTable rows={rows} cols={[{ h: 'Chỉ tiêu', r: (r) => (r.d ? <b>{r.l}</b> : r.l) }, { h: 'Tháng chọn', num: true, r: (r) => r.f(c.chon[r.id]) }, { h: 'Tháng trước', num: true, r: (r) => r.f(c.truoc[r.id]) },
        { h: '± so tháng trước', num: true, r: (r) => tyLe(lech(r.id)) }, { h: 'Luỹ kế năm', num: true, r: (r) => r.f(c.luy_ke[r.id]) }]} />
      <div className="mt-4"><Dai mau={MAU}>Tình hình đến hôm nay</Dai></div>
      <DataTable rows={[['phai_thu', 'Phải thu khách'], ['qua_han', 'Trong đó quá hạn'], ['khach_tra_du', 'Khách trả dư'], ['phai_tra', 'Phải trả NCC'], ['tra_truoc_ncc', 'Trả trước NCC'], ['tien_quy', 'Tiền quỹ'], ['ton_day_gt', 'Tồn dây (giá trị)'], ['ton_tp_gt', 'Tồn thành phẩm (giá trị)']].map(([id, l]) => ({ id, l }))}
        cols={[{ h: 'Chỉ tiêu', r: (r) => r.l }, { h: 'Giá trị', num: true, r: (r) => tien(t[r.id] || null) }]} />
    </>}</Loader></>
}
function useTc() { const [nam, setNam] = useState(monthNow().slice(0, 4)); return { nam, setNam, ...useSx<Row>('bc-tai-chinh?nam=' + nam) } }
const Nam = ({ nam, setNam }: { nam: string; setNam: (v: string) => void }) => <Toolbar><Field label="Năm"><input className="input !w-[100px]" inputMode="numeric" value={nam} onChange={(e) => /^\d{0,4}$/.test(e.target.value) && setNam(e.target.value)} /></Field></Toolbar>
function Cdkt() {
  const x = useTc()
  return <><Nam nam={x.nam} setNam={x.setNam} /><Do>Bảng cân đối QUẢN TRỊ tính từ quỹ, công nợ, tồn kho, chi phí trả trước, sổ tài sản. Thuế phải nộp và phải trả khác chưa có số («—»); dòng chênh lệch cân đối cho thấy phần chưa ghi nhận.</Do>
    <Loader loading={x.loading} err={x.err} reload={x.reload}>{x.data && <><Dai mau={MAU}>Cân đối kế toán đến {viDate(x.data.den)}</Dai>
      <DataTable rows={(x.data.cdkt as [string, string, number | null, number?][]).map((r, i) => ({ id: String(i), ma: r[0], l: r[1], v: r[2], d: r[3] }))} cols={[{ h: 'Mã', r: (r) => r.ma || '' }, { h: 'Chỉ tiêu', r: (r) => (r.d ? <b>{r.l}</b> : r.l) }, { h: 'Số tiền', num: true, r: (r) => (r.d ? <b>{tien(r.v)}</b> : tien(r.v)) }]} /></>}</Loader></>
}
function Lctt() {
  const x = useTc(), ths: string[] = x.data?.thang ?? []
  return <><Nam nam={x.nam} setNam={x.setNam} /><Do>Lưu chuyển tiền theo khoản mục thu chi (phương pháp trực tiếp). Phân loại hoạt động theo khoản mục; tiền đầu / cuối kỳ xem ở Sổ quỹ.</Do>
    <Loader loading={x.loading} err={x.err} reload={x.reload}>{x.data && <><Dai mau={MAU}>Lưu chuyển tiền tệ năm {x.data.nam}</Dai>
      <DataTable rows={(x.data.lctt as Row[]).map((r) => ({ ...r, id: r.ma }) as Row)} cols={[{ h: 'Mã', r: (r) => r.ma }, { h: 'Chỉ tiêu', r: (r) => r.ten },
        ...ths.map((t, i) => ({ h: 'T' + Number(t.slice(5)), num: true, r: (r: Row) => tien(r.thang[i]) })),
        { h: 'Cả năm', num: true, r: (r) => { const v = (r.thang as (number | null)[]).filter((n) => n != null); return <b>{v.length ? tien(v.reduce((a, n) => a + (n as number), 0)) : '—'}</b> } }]} /></>}</Loader></>
}
function Pttc() {
  const x = useTc()
  return <><Nam nam={x.nam} setNam={x.setNam} /><Loader loading={x.loading} err={x.err} reload={x.reload}>{x.data && <><Dai mau={MAU}>Chỉ số tài chính (ngưỡng theo file Excel)</Dai>
    <DataTable rows={(x.data.pttc as Row[]).map((r) => ({ ...r, id: r.k }) as Row)} cols={[{ h: 'Chỉ số', r: (r) => <b>{r.ten}</b> }, { h: 'Giá trị', num: true, r: (r) => (r.gia_tri == null ? '—' : r.k.startsWith('bien') || r.k === 'vay-nguon' ? tyLe(r.gia_tri) : r.gia_tri.toFixed(2).replace('.', ',')) },
      { h: 'Ngưỡng', r: (r) => <span className="text-muted text-[12.5px]">{r.nguong}</span> }, { h: 'Đánh giá', r: (r) => (r.danh_gia ? <span className={`pill ${DG[r.danh_gia][0]}`}>{DG[r.danh_gia][1]}</span> : '—') }]} /></>}</Loader></>
}
function DuBao() {
  const x = useTc(), d = x.data?.du_bao
  let ton = d?.tien_dau ?? 0
  const rows = ((d?.tuan ?? []) as Row[]).map((w, i) => { ton += w.thu - w.chi_ncc; return { ...w, id: String(i), ton } as Row })
  return <><Do>Dự báo 8 tuần từ hạn thu khách và hạn trả NCC (quá hạn dồn vào tuần đầu). Chưa gồm lương, điện, trả vay, thuế — xem tab Vay ngân hàng.</Do>
    <Loader loading={x.loading} err={x.err} reload={x.reload}>{d && <><Dai mau={MAU} phai={<>Tiền hiện có: <b>{tien(d.tien_dau)}</b></>}>Dự báo dòng tiền theo tuần</Dai>
      <DataTable rows={rows} cols={[{ h: 'Tuần', r: (r) => `${viDate(r.tu)} – ${viDate(r.den)}` }, { h: 'Dự thu khách', num: true, r: (r) => (r.thu ? tien(r.thu) : '—') }, { h: 'Dự trả NCC', num: true, r: (r) => (r.chi_ncc ? tien(r.chi_ncc) : '—') }, { h: 'Tiền cuối tuần', num: true, r: (r) => <b>{tien(r.ton)}</b> }]} /></>}</Loader></>
}
function Vay() {
  const { data } = useSx<Row>('vay-tinh'), by = Object.fromEntries(((data?.items ?? []) as Row[]).map((r) => [r.id, r]))
  return <CrudTab table="vay" title="Khoản vay" addLabel="Thêm khoản vay" defaults={{ cach_tra: 'deu' }}
    note="Gốc đã trả lấy từ phiếu chi «Trả nợ gốc vay», lãi đã trả từ «Chi phí tài chính» có gắn khoản vay (chọn khoản vay khi lập phiếu)."
    cols={[{ h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Bên cho vay', r: (r) => r.ben_cho_vay }, { h: 'Giải ngân', r: (r) => viDate(r.ngay_giai_ngan) }, { h: 'Số tiền', num: true, r: (r) => tien(r.so_tien) }, { h: 'Lãi %/năm', num: true, r: (r) => r.lai_suat ?? '—' },
      { h: 'Dư nợ', num: true, r: (r) => tien(by[r.id]?.du_no) }, { h: 'Đáo hạn', r: (r) => viDate(by[r.id]?.dao_han ?? undefined) }, { h: 'Kỳ tới', r: (r) => viDate(by[r.id]?.ky_toi ?? undefined) }, { h: 'Gốc kỳ tới', num: true, r: (r) => tien(by[r.id]?.goc_ky_toi || null) }, { h: 'Lãi kỳ tới', num: true, r: (r) => tien(by[r.id]?.lai_ky_toi || null) },
      { h: 'Cảnh báo', r: (r) => by[r.id]?.canh_bao || '—' }]}
    fields={[{ k: 'ma', label: 'Mã khoản vay', req: true }, { k: 'ben_cho_vay', label: 'Bên cho vay', req: true }, { k: 'ngay_giai_ngan', label: 'Ngày giải ngân', type: 'date' }, { k: 'so_tien', label: 'Số tiền vay (đ)', type: 'number', req: true }, { k: 'lai_suat', label: 'Lãi suất %/năm', type: 'number' },
      { k: 'ky_han', label: 'Kỳ hạn (tháng)', type: 'number' }, { k: 'cach_tra', label: 'Cách trả gốc', type: 'select', opts: [{ v: 'deu', l: 'Trả đều hằng tháng' }, { v: 'cuoi-ky', l: 'Trả cuối kỳ' }] }, { k: 'ngay_tra', label: 'Ngày trả hằng tháng', type: 'number' }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} />
}
