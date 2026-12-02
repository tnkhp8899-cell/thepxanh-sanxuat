// Lệnh sản xuất — dữ liệu thật: lệnh (gắn đơn/sản phẩm/quy cách), báo sản lượng theo công đoạn (tự trừ dây + nhập thành phẩm), tiến độ.
import { lazy, useMemo, useState } from 'react'
import { ClipboardList, Columns3, Gauge, PencilLine } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Toolbar } from '../../ui/ops'
import { num, viDate } from '../../core/format'
import { Pill } from '../_shared/bits'
import { CrudTab, FormSheet, Live, Loader, nameOf, today, useOpts, useSx, type Row } from '../_shared/crud'
import { sx } from '../../core/sx-api'
const Kanban = lazy(() => import('./Kanban'))

export const TT: Record<string, [string, string]> = { moi: ['Mới', 'pill-mute'], 'da-duyet': ['Đã duyệt', 'pill-info'], 'dang-sx': ['Đang SX', 'pill-warn'], 'tam-dung': ['Tạm dừng', 'pill-mute'], 'hoan-thanh': ['Hoàn thành', 'pill-ok'], huy: ['Huỷ', 'pill-bad'] }
const TTO = Object.entries(TT).map(([v, [l]]) => ({ v, l }))
export default function LenhSxPage() {
  return <Hub base="/owner/lenh-sx" label="Lệnh sản xuất" sections={[
    { k: 'danh-sach', label: 'Danh sách lệnh', icon: ClipboardList, el: () => <DanhSach /> },
    { k: 'kanban', label: 'Kanban', icon: Columns3, el: () => <KanbanTab /> },
    { k: 'bao-san-luong', label: 'Báo sản lượng', icon: PencilLine, el: () => <BaoSanLuong /> },
    { k: 'tien-do', label: 'Tiến độ công đoạn', icon: Gauge, el: () => <TienDo /> },
  ]} />
}
/** Tổng SL đạt theo lệnh (chỉ công đoạn trừ kho, hoặc báo tổng không công đoạn) → % hoàn thành. */
function useDaLam() {
  const td = useSx<Row>('tien-do'), cd = useSx<Row>('cong-doan')
  return useMemo(() => { const tk = new Set(cd.items.filter((c) => c.tru_kho).map((c) => c.id)), m: Record<string, number> = {}; for (const r of td.items) if (!r.cong_doan_id || tk.has(r.cong_doan_id)) m[r.lenh_id] = (m[r.lenh_id] ?? 0) + (r.sl || 0); return m }, [td.items, cd.items])
}
function KanbanTab() { return <Kanban daLam={useDaLam()} /> }
function DanhSach() {
  const qc = useOpts('quy-cach'), sp = useOpts('san-pham'), dh = useOpts('don-hang', (r) => r.so), kh = useOpts('khach'), da = useDaLam()
  return <CrudTab table="lenh" title="Lệnh sản xuất" addLabel="Tạo lệnh" defaults={{ ngay_bat_dau: today(), trang_thai: 'moi', uu_tien: 'thuong', gia_cong: 0 }} cols={[
    { h: 'Số lệnh', r: (r) => <b>{r.so}</b> }, { h: 'Sản phẩm / quy cách', r: (r) => r.san_pham_id ? nameOf(sp, r.san_pham_id) : nameOf(qc, r.quy_cach_id) }, { h: 'Đơn', r: (r) => nameOf(dh, r.don_id) },
    { h: 'SL', num: true, r: (r) => `${num(r.so_luong)} ${r.dvt ?? ''}` }, { h: 'Đã làm', num: true, r: (r) => { const d = da[r.id] ?? 0; return `${num(d)} (${num(r.so_luong ? (d / r.so_luong) * 100 : 0)}%)` } },
    { h: 'Hạn', r: (r) => viDate(r.han_hoan_thanh) }, { h: 'Loại', r: (r) => (r.gia_cong ? `Gia công – ${nameOf(kh, r.khach_gc_id)}` : 'Hàng công ty') }, { h: 'Trạng thái', r: (r) => { const t = TT[r.trang_thai] ?? [r.trang_thai, 'pill-mute']; return <Pill cls={t[1]}>{t[0]}</Pill> } },
  ]} fields={[{ k: 'don_id', label: 'Đơn hàng', type: 'select', opts: dh, empty: '— không theo đơn —' }, { k: 'san_pham_id', label: 'Sản phẩm', type: 'select', opts: sp, hint: 'Có sản phẩm thì báo sản lượng tự nhập kho thành phẩm' }, { k: 'quy_cach_id', label: 'Quy cách (định mức dây)', type: 'select', opts: qc }, { k: 'so_luong', label: 'Số lượng', type: 'number', req: true }, { k: 'dvt', label: 'Đơn vị' }, { k: 'ngay_bat_dau', label: 'Bắt đầu', type: 'date' }, { k: 'han_hoan_thanh', label: 'Hạn hoàn thành', type: 'date' }, { k: 'trang_thai', label: 'Trạng thái', type: 'select', opts: TTO }, { k: 'uu_tien', label: 'Ưu tiên', type: 'select', opts: [{ v: 'thuong', l: 'Thường' }, { v: 'cao', l: 'Cao' }, { v: 'khan', l: 'Khẩn' }] }, { k: 'gia_cong', label: 'Gia công', type: 'check', hint: 'Dây của khách → trừ sổ gia công, không trừ kho' }, { k: 'khach_gc_id', label: 'Khách gia công', type: 'select', opts: kh }, { k: 'ghi_chu', label: 'Ghi chú', type: 'area' }]} />
}
function BaoSanLuong() {
  const { items, loading, err, reload } = useSx<Row>('san-luong'), le = useOpts('lenh', (r) => r.so), cd = useOpts('cong-doan', (r) => r.ten), [open, setOpen] = useState(false), [kq, setKq] = useState<Row | null>(null)
  return <><Live text="Báo ở công đoạn “trừ kho”: tự xuất dây theo định mức (lệnh gia công trừ sổ dây khách) và tự nhập kho thành phẩm." />
    <Toolbar><button type="button" className="btn-primary btn-md" onClick={() => setOpen(true)}>Báo sản lượng</button></Toolbar>
    {kq && <div className="card p-3 mb-3 text-[13px]" role="status"><b>Đã ghi.</b> {kq.tieu_hao?.length ? <>Trừ dây: {kq.tieu_hao.map((t: Row) => `${t.ma_day} ${num(t.kg, 2)} kg`).join(', ')}.</> : 'Công đoạn không trừ kho.'} {kq.nhap_tp && <>Nhập thành phẩm {num(kq.nhap_tp.so_luong)} (phiếu {kq.nhap_tp.so}).</>}</div>}
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items} empty="Chưa có báo sản lượng." cols={[
      { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Ca', r: (r) => r.ca ?? '' }, { h: 'Lệnh', r: (r) => <b>{nameOf(le, r.lenh_id)}</b> }, { h: 'Công đoạn', r: (r) => nameOf(cd, r.cong_doan_id) },
      { h: 'SL đạt', num: true, r: (r) => num(r.sl_dat) }, { h: 'Lỗi', num: true, r: (r) => num(r.sl_loi ?? 0) }, { h: 'Kg cân', num: true, r: (r) => r.kg_can != null ? num(r.kg_can, 1) : '—' }, { h: 'Giá vốn ĐM', num: true, r: (r) => num(r.gia_von_dm ?? 0) },
    ]} /></Loader>
    <FormSheet open={open} title="Báo sản lượng" init={{ ngay: today(), ca: 'Ca 1' }} onClose={() => setOpen(false)} submitLabel="Ghi sản lượng"
      fields={[{ k: 'lenh_id', label: 'Lệnh sản xuất', type: 'select', opts: le, req: true }, { k: 'cong_doan_id', label: 'Công đoạn', type: 'select', opts: cd, empty: '— báo tổng (trừ kho) —' }, { k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'ca', label: 'Ca' }, { k: 'sl_dat', label: 'SL đạt', type: 'number', req: true }, { k: 'sl_loi', label: 'SL lỗi', type: 'number' }, { k: 'kg_can', label: 'Kg cân thực tế', type: 'number', hint: 'Để trống = tính theo định mức' }, { k: 'ghi_chu', label: 'Ghi chú', full: true }]}
      onSubmit={async (b) => setKq(await sx.create<Row>('san-luong', b) as unknown as Row)} />
  </>
}
function TienDo() {
  const lenh = useSx<Row>('lenh'), td = useSx<Row>('tien-do'), cds = useSx<Row>('cong-doan')
  const cd = cds.items.filter((c) => c.active !== 0), map = useMemo(() => Object.fromEntries(td.items.map((r) => [`${r.lenh_id}|${r.cong_doan_id ?? ''}`, r])), [td.items])
  const rows = lenh.items.filter((l) => !['huy', 'hoan-thanh'].includes(l.trang_thai))
  return <><Live text="Số lượng đạt cộng dồn theo từng công đoạn của lệnh đang chạy." /><Loader loading={lenh.loading || td.loading} err={lenh.err || td.err} reload={() => { lenh.reload(); td.reload() }}><DataTable rows={rows} empty="Không có lệnh đang chạy." cols={[
    { h: 'Lệnh', r: (l) => <b>{l.so}</b> }, { h: 'SL lệnh', num: true, r: (l) => num(l.so_luong) },
    ...cd.map((c) => ({ h: c.ten, num: true, r: (l: Row) => { const x = map[`${l.id}|${c.id}`]; return x ? `${num(x.sl)} (${num(l.so_luong ? (x.sl / l.so_luong) * 100 : 0)}%)` : '—' } })),
    { h: 'Báo tổng', num: true, r: (l) => num(map[`${l.id}|`]?.sl ?? 0) },
  ]} /></Loader></>
}
