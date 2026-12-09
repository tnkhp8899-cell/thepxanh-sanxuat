// CÔNG NỢ theo file Excel v2: CONG_NO (tổng hợp), CAN_TRU, CT_NO_KHACH / CT_NO_NCC (tuổi nợ), DOI_CHIEU_CN.
// Còn nợ = nợ đầu kỳ + phát sinh (bán / nhập) − đã thu/trả − cấn trừ; tiền trả trừ nợ đầu kỳ trước rồi phiếu cũ nhất (FIFO). API: /sx/cong-no-tuoi, /sx/can-tru, /sx/cong-no.
import { useMemo, useState } from 'react'
import { FileSearch, Scale, Users, Truck, Sigma } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { viDate } from '../../core/format'
import { CrudTab, Loader, today, useOpts, useSx, type Row } from '../_shared/crud'
import { Dai, tien } from '../_shared/excel'
import { CAN_TRU_LOAI, HACH_TOAN, NHOM_TUOI } from '../../../shared/so-excel.js'

const MAU = '#B91C1C'
const CANH: Record<string, [string, string]> = { 'qua-han': ['pill-bad', 'Quá hạn'], 'vuot-han-muc': ['pill-warn', 'Vượt hạn mức'], 'tra-du': ['pill-info', 'Trả dư'], 'no-le': ['pill-warn', 'Nợ lẻ'], 'trong-han': ['pill-ok', 'Trong hạn'], 'het-no': ['pill-ok', 'Hết nợ'] }
export default function CongNoPage() {
  return <Hub base="/owner/cong-no-sx" label="Công nợ" sections={[
    { k: 'tong-hop', label: 'Tổng hợp', icon: Sigma, el: () => <TongHop /> },
    { k: 'tuoi-khach', label: 'Chi tiết nợ khách', icon: Users, el: () => <Tuoi loai="khach" /> },
    { k: 'tuoi-ncc', label: 'Chi tiết nợ NCC', icon: Truck, el: () => <Tuoi loai="ncc" /> },
    { k: 'can-tru', label: 'Cấn trừ / điều chỉnh', icon: Scale, el: () => <CanTru /> },
    { k: 'doi-chieu', label: 'Đối chiếu công nợ', icon: FileSearch, el: () => <DoiChieu /> },
  ]} />
}
const Canh = ({ k }: { k?: string | null }) => (k && CANH[k] ? <span className={`pill ${CANH[k][0]}`}>{CANH[k][1]}</span> : <span className="text-muted">—</span>)
function TongHop() {
  const kh = useSx<Row>('cong-no-tuoi?loai=khach'), ncc = useSx<Row>('cong-no-tuoi?loai=ncc')
  const tong = (rs: Row[], f: (r: Row) => boolean) => rs.filter(f).reduce((a, r) => a + r.con_no, 0)
  const dong = (ten: string, rs: Row[]) => ({ id: ten, ten, dau: rs.reduce((a, r) => a + (r.no_dau_ky || 0), 0), ps: rs.reduce((a, r) => a + r.phat_sinh, 0), tra: rs.reduce((a, r) => a + r.da_tra, 0), ct: rs.reduce((a, r) => a + r.can_tru, 0), con: tong(rs, () => true), qh: rs.reduce((a, r) => a + r.qua_han, 0), du: -tong(rs, (r) => r.con_no < 0), so: rs.filter((r) => r.co_so).length })
  const rows = [dong('Phải thu khách hàng', kh.items), dong('Phải trả nhà cung cấp', ncc.items)]
  return <><Dai mau={MAU}>Tổng hợp công nợ đến hôm nay</Dai>
    <Loader loading={kh.loading || ncc.loading} err={kh.err || ncc.err} reload={() => { kh.reload(); ncc.reload() }}><DataTable rows={rows} cols={[
      { h: 'Loại', r: (r) => <b>{r.ten}</b> }, { h: 'Số đối tác có nợ', num: true, r: (r) => r.so || '—' }, { h: 'Nợ đầu kỳ', num: true, r: (r) => (r.dau ? tien(r.dau) : '—') }, { h: 'Phát sinh', num: true, r: (r) => tien(r.ps) },
      { h: 'Đã thu / trả', num: true, r: (r) => tien(r.tra) }, { h: 'Cấn trừ', num: true, r: (r) => (r.ct ? tien(r.ct) : '—') }, { h: 'Còn nợ', num: true, r: (r) => <b>{tien(r.con)}</b> }, { h: 'Quá hạn', num: true, r: (r) => (r.qh ? <span className="text-[#B91C1C] font-semibold">{tien(r.qh)}</span> : '—') }, { h: 'Trả dư', num: true, r: (r) => (r.du ? tien(r.du) : '—') }]} /></Loader></>
}
function Tuoi({ loai }: { loai: 'khach' | 'ncc' }) {
  const { items, loading, err, reload } = useSx<Row>('cong-no-tuoi?loai=' + loai), [chi, setChi] = useState(true)
  const rows = chi ? items.filter((r) => r.co_so) : items
  return <><Dai mau={MAU} phai={<label className="flex items-center gap-1.5"><input type="checkbox" checked={chi} onChange={(e) => setChi(e.target.checked)} />Chỉ đối tác có số</label>}>{loai === 'khach' ? 'Tuổi nợ khách hàng (phải thu)' : 'Tuổi nợ nhà cung cấp (phải trả)'}</Dai>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={rows} cols={[
      { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten }, { h: 'Hạn (ngày)', num: true, r: (r) => r.han_ngay ?? '—' }, { h: 'Nợ đầu kỳ', num: true, r: (r) => tien(r.no_dau_ky) },
      { h: 'Phát sinh', num: true, r: (r) => (r.phat_sinh ? tien(r.phat_sinh) : '—') }, { h: loai === 'khach' ? 'Đã thu' : 'Đã trả', num: true, r: (r) => (r.da_tra ? tien(r.da_tra) : '—') }, { h: 'Cấn trừ', num: true, r: (r) => (r.can_tru ? tien(r.can_tru) : '—') },
      { h: 'Còn nợ', num: true, r: (r) => <b>{r.co_so ? tien(r.con_no) : '—'}</b> },
      ...NHOM_TUOI.map(([k, l]) => ({ h: l, num: true, r: (r: Row) => (r.nhom?.[k] ? tien(r.nhom[k]) : '—') })),
      { h: 'Hạn gần nhất', r: (r) => viDate(r.han_gan_nhat ?? undefined) }, { h: 'Cảnh báo', r: (r) => <Canh k={r.canh_bao} /> }]} /></Loader></>
}
function CanTru() {
  const kh = useOpts('khach'), ncc = useOpts('ncc')
  return <CrudTab table="can-tru" title="Phiếu cấn trừ công nợ" addLabel="Lập phiếu cấn trừ" defaults={{ ngay: today() }}
    note="Loại điều chỉnh theo bảng Tham số của file Excel: mỗi loại quy định giảm nợ bên khách, NCC hay cả hai và hạch toán vào lãi lỗ (CP tài chính / chi phí khác / thu nhập khác) hay không."
    cols={[{ h: 'Số', r: (r) => <b>{r.so}</b> }, { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Loại', r: (r) => CAN_TRU_LOAI.find((x) => x[0] === r.loai)?.[1] ?? '—' }, { h: 'Khách', r: (r) => kh.find((x) => x.v === r.khach_id)?.l ?? '—' }, { h: 'NCC', r: (r) => ncc.find((x) => x.v === r.ncc_id)?.l ?? '—' },
      { h: 'Số tiền', num: true, r: (r) => tien(r.so_tien) }, { h: 'Hạch toán', r: (r) => HACH_TOAN[CAN_TRU_LOAI.find((x) => x[0] === r.loai)?.[3] ?? ''] ?? '—' }, { h: 'Người duyệt', r: (r) => r.nguoi_duyet ?? '—' }]}
    fields={[{ k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'loai', label: 'Loại điều chỉnh', type: 'select', opts: CAN_TRU_LOAI.map(([v, l]) => ({ v, l })), req: true, full: true }, { k: 'khach_id', label: 'Khách hàng', type: 'select', opts: kh }, { k: 'ncc_id', label: 'Nhà cung cấp', type: 'select', opts: ncc },
      { k: 'so_tien', label: 'Số tiền (đ)', type: 'number', req: true }, { k: 'nguoi_duyet', label: 'Người duyệt' }, { k: 'ghi_chu', label: 'Diễn giải', type: 'area' }]} />
}
function DoiChieu() {
  const [loai, setLoai] = useState<'khach' | 'ncc'>('khach'), [id, setId] = useState(''), [tu, setTu] = useState(today().slice(0, 8) + '01'), [den, setDen] = useState(today())
  const kh = useOpts('khach'), ncc = useOpts('ncc'), ds = loai === 'khach' ? kh : ncc
  const { data, loading, err, reload } = useSx<Row>(id ? `cong-no?loai=${loai}&id=${encodeURIComponent(id)}` : null)
  const { dau, rows, cuoi } = useMemo(() => {
    const all = ((data?.dong ?? []) as Row[]).map((d) => ({ ...d, v: d.kieu === 'ps' ? d.so_tien : -d.so_tien }) as Row)
    const dau = all.filter((d) => !d.ngay || d.ngay < tu).reduce((a, d) => a + d.v, 0)
    let s = dau; const rows = all.filter((d) => d.ngay && d.ngay >= tu && d.ngay <= den).sort((a, b) => a.ngay.localeCompare(b.ngay)).map((d, i) => { s += d.v; return { ...d, id: d.so + i, luy: s } as Row })
    return { dau, rows, cuoi: s }
  }, [data, tu, den])
  return <><Toolbar>
      <Field label="Đối chiếu với"><select className="input" value={loai} onChange={(e) => { setLoai(e.target.value as 'khach' | 'ncc'); setId('') }}><option value="khach">Khách hàng</option><option value="ncc">Nhà cung cấp</option></select></Field>
      <Field label="Đối tác"><select className="input !w-[240px]" value={id} onChange={(e) => setId(e.target.value)}><option value="">— chọn —</option>{ds.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select></Field>
      <Field label="Từ ngày"><input className="input" type="date" value={tu} onChange={(e) => e.target.value && setTu(e.target.value)} /></Field>
      <Field label="Đến ngày"><input className="input" type="date" value={den} onChange={(e) => e.target.value && setDen(e.target.value)} /></Field>
    </Toolbar>
    {!id ? <p className="text-muted text-sm">Chọn đối tác để lập biên bản đối chiếu.</p> : <Loader loading={loading} err={err} reload={reload}>
      <Dai mau={MAU} phai={<>Đầu kỳ: <b>{tien(dau)}</b> · Cuối kỳ: <b>{tien(cuoi)}</b></>}>Sổ chi tiết công nợ {viDate(tu)} – {viDate(den)}</Dai>
      <DataTable rows={rows} cols={[{ h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Số', r: (r) => r.so ?? '—' }, { h: 'Diễn giải', r: (r) => r.dien_giai ?? '—' },
        { h: 'Phát sinh tăng', num: true, r: (r) => (r.v > 0 ? tien(r.v) : '—') }, { h: 'Phát sinh giảm', num: true, r: (r) => (r.v < 0 ? tien(-r.v) : '—') }, { h: 'Còn nợ', num: true, r: (r) => <b>{tien(r.luy)}</b> }]} />
    </Loader>}</>
}
