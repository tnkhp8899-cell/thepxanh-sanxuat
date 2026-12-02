// Danh mục MỌI loại hàng bán, chung toàn công ty: tự sản xuất, nhập khẩu, mua về bán lại. Nhóm hàng + đơn vị tính do người dùng tự thêm,
// thuộc tính tuỳ chọn theo nhóm (vd Màu, Kích thước). Giá bán và giá vốn tách riêng (giá vốn chỉ hiện với ai có quyền xem giá vốn).
import { useMemo, useState } from 'react'
import { Boxes, Package, Ruler, Tags } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num } from '../../core/format'
import { sx } from '../../core/sx-api'
import { dacBiet, useQuyen } from '../../core/quyen'
import { AREAS } from '../../areas'
import { FormSheet, Live, Loader, refreshAll, useOpts, useSx, type FieldSpec, type Row } from '../_shared/crud'

const MANG = AREAS.filter((a) => a.tang === 'mang' && a.nganh).map((a) => ({ v: a.nganh!, l: a.label }))
const tenMang = (id: string) => MANG.find((m) => m.v === id)?.l ?? id
export const NGUON = [{ v: 'tu-sx', l: 'Tự sản xuất' }, { v: 'nhap-khau', l: 'Nhập khẩu' }, { v: 'mua-ban', l: 'Mua về bán lại' }]
const tenNguon = (v?: string) => NGUON.find((x) => x.v === v)?.l ?? 'Tự sản xuất'
const docJson = (s: unknown) => { if (s && typeof s === 'object') return s as any; try { return s ? JSON.parse(String(s)) : null } catch { return null } }
/** "Màu: Đỏ; Size: L" ⇄ { Màu: 'Đỏ', Size: 'L' } */
const ttChu = (o: any) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o).map(([k, v]) => `${k}: ${v}`).join('; ') : '')
const ttObj = (s: string) => { const o: Record<string, string> = {}; for (const p of String(s || '').split(';')) { const [k, ...v] = p.split(':'); if (k?.trim() && v.join(':').trim()) o[k.trim()] = v.join(':').trim() } return Object.keys(o).length ? o : null }

export default function DanhMucHangPage() {
  return <Hub base="/owner/danh-muc-hang" label="Danh mục mã hàng" sections={[
    { k: 'san-pham', label: 'Mã hàng bán', icon: Package, el: () => <MaHang /> },
    { k: 'vat-tu', label: 'Vật tư / nguyên liệu', icon: Boxes, el: () => <VatTu /> },
    { k: 'nhom-hang', label: 'Nhóm hàng & thuộc tính', icon: Tags, el: () => <NhomHang /> },
    { k: 'dvt', label: 'Đơn vị tính', icon: Ruler, el: () => <Dvt /> },
  ]} />
}
function MaHang() {
  useQuyen(); const gv = dacBiet('xem-gia-von') === true, { items, loading, err, reload } = useSx<Row>('san-pham?nganh=tat-ca'), nhom = useSx<Row>('nhom-hang'), dvt = useSx<Row>('dvt'), ncc = useOpts('ncc')
  const [mang, setMang] = useState(''), [nguon, setNguon] = useState(''), [sua, setSua] = useState<Row | null>(null), [moi, setMoi] = useState(false)
  const nhomOpts = useMemo(() => nhom.items.map((n) => ({ v: n.ten, l: n.ten })), [nhom.items]), dvtOpts = useMemo(() => dvt.items.map((n) => ({ v: n.ten, l: n.ten })), [dvt.items])
  const rows = items.filter((r) => (!mang || r.nganh_id === mang) && (!nguon || (r.nguon || 'tu-sx') === nguon))
  const fields: FieldSpec[] = [
    { k: 'ma', label: 'Mã', req: true }, { k: 'ten', label: 'Tên', req: true },
    { k: 'nguon', label: 'Nguồn hàng', type: 'select', opts: NGUON, req: true }, { k: 'nhom', label: 'Nhóm hàng', type: 'select', opts: nhomOpts, req: true, hint: 'Thêm nhóm mới ở mục Nhóm hàng' },
    { k: 'dvt', label: 'Đơn vị tính', type: 'select', opts: dvtOpts }, { k: 'kg_dv', label: 'Kg / đơn vị', type: 'number' },
    { k: 'gia_ban', label: 'Giá bán (đ)', type: 'number' }, ...(gv ? [{ k: 'gia_von', label: 'Giá vốn tham khảo (đ)', type: 'number' as const, hint: 'Dùng khi chưa có phiếu nhập / sản lượng' }] : []),
    { k: 'ncc_id', label: 'Nhà cung cấp (hàng mua)', type: 'select', opts: ncc }, { k: 'tt', label: 'Thuộc tính', full: true, hint: 'vd Màu: Đỏ; Kích thước: 2×1 m' },
  ]
  const body = ({ tt, mang: _m, ...b }: Record<string, any>) => ({ ...b, thuoc_tinh: ttObj(tt) })
  return <><Live text="Một danh mục cho mọi loại hàng bán của công ty: tự sản xuất, nhập khẩu, mua về bán lại. Bấm 1 dòng để sửa." />
    <Toolbar>
      <Field label="Hạng mục"><select className="input" value={mang} onChange={(e) => setMang(e.target.value)}><option value="">Tất cả hạng mục</option>{MANG.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}</select></Field>
      <Field label="Nguồn hàng"><select className="input" value={nguon} onChange={(e) => setNguon(e.target.value)}><option value="">Mọi nguồn</option>{NGUON.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}</select></Field>
      <button type="button" className="btn-primary btn-md" onClick={() => setMoi(true)}>Thêm mã hàng</button>
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={rows} empty="Chưa có mã hàng." onRow={(r) => setSua(r)} cols={[
      { h: 'Hạng mục', r: (r) => tenMang(r.nganh_id) }, { h: 'Nguồn', r: (r) => tenNguon(r.nguon) }, { h: 'Nhóm', r: (r) => r.nhom ?? '' }, { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten ?? '' }, { h: 'ĐVT', r: (r) => r.dvt ?? '' },
      { h: 'Thuộc tính', r: (r) => ttChu(docJson(r.thuoc_tinh)) },
      { h: 'Giá bán', num: true, r: (r) => (r.gia_ban ? num(r.gia_ban) + ' đ' : '') }, ...(gv ? [{ h: 'Giá vốn TK', num: true, r: (r: Row) => (r.gia_von ? num(r.gia_von) + ' đ' : '') }] : []),
    ]} /></Loader>
    <FormSheet open={moi} title="Thêm mã hàng" init={{ mang: mang || MANG[0]?.v, nguon: 'tu-sx' }} onClose={() => setMoi(false)} fields={[{ k: 'mang', label: 'Thuộc hạng mục', type: 'select', opts: MANG, req: true }, ...fields]}
      onSubmit={async (b) => { const r = await sx.create(`san-pham?nganh=${encodeURIComponent(String(b.mang))}`, body(b)); refreshAll(); return r }} />
    <FormSheet open={!!sua} title={`Sửa ${sua?.ma ?? ''}`} init={{ ...sua, nguon: sua?.nguon || 'tu-sx', tt: ttChu(docJson(sua?.thuoc_tinh)) }} onClose={() => setSua(null)} fields={fields}
      onSubmit={async (b) => { const r = await sx.patch(`san-pham`, sua!.id, body(b)); refreshAll(); return r }} />
  </>
}
function VatTu() {
  const { items, loading, err, reload } = useSx<Row>('ma-day?nganh=tat-ca'), [mang, setMang] = useState(''), [moi, setMoi] = useState(false)
  const rows = items.filter((r) => !mang || r.nganh_id === mang)
  return <><Live text="Vật tư / nguyên liệu đầu vào của các hạng mục. Sửa chi tiết (định mức, quy cách) trong từng hạng mục." />
    <Toolbar><Field label="Hạng mục"><select className="input" value={mang} onChange={(e) => setMang(e.target.value)}><option value="">Tất cả hạng mục</option>{MANG.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}</select></Field>
      <button type="button" className="btn-primary btn-md" onClick={() => setMoi(true)}>Thêm vật tư</button></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={rows} empty="Chưa có vật tư." cols={[
      { h: 'Hạng mục', r: (r) => tenMang(r.nganh_id) }, { h: 'Nhóm', r: (r) => r.nhom ?? r.loai_ma ?? '' }, { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten ?? '' }, { h: 'ĐVT', r: (r) => r.dvt ?? '' },
      { h: 'Tồn', num: true, r: (r) => (r.ton_kg != null ? num(r.ton_kg) : '—') },
    ]} /></Loader>
    <FormSheet open={moi} title="Thêm vật tư" init={{ mang: mang || MANG[0]?.v }} onClose={() => setMoi(false)} fields={[{ k: 'mang', label: 'Thuộc hạng mục', type: 'select', opts: MANG, req: true }, { k: 'ma', label: 'Mã', req: true }, { k: 'ten', label: 'Tên' }, { k: 'nhom', label: 'Nhóm' }, { k: 'dvt', label: 'ĐVT' }, { k: 'duong_kinh_mm', label: 'Đường kính (mm, dây)', type: 'number' }]}
      onSubmit={async ({ mang: m, ...b }) => { const r = await sx.create(`ma-day?nganh=${encodeURIComponent(String(m))}`, b); refreshAll(); return r }} />
  </>
}
function NhomHang() {
  const { items, loading, err, reload } = useSx<Row>('nhom-hang'), sp = useSx<Row>('san-pham?nganh=tat-ca'), [sua, setSua] = useState<Row | null>(null), [moi, setMoi] = useState(false)
  const dem = useMemo(() => { const m: Record<string, number> = {}; for (const r of sp.items) m[r.nhom] = (m[r.nhom] || 0) + 1; return m }, [sp.items])
  const ttDs = (r: Row) => (docJson(r.thuoc_tinh) || []).map((x: any) => (typeof x === 'string' ? x : x.ten)).filter(Boolean).join(', ')
  const fields: FieldSpec[] = [{ k: 'ten', label: 'Tên nhóm', req: true }, { k: 'tt', label: 'Thuộc tính tuỳ chọn', hint: 'cách nhau dấu phẩy, vd Màu, Kích thước' }, { k: 'thu_tu', label: 'Thứ tự', type: 'number' }, { k: 'ghi_chu', label: 'Ghi chú', full: true }]
  const body = ({ tt, ...b }: Record<string, any>) => ({ ten: b.ten, thu_tu: b.thu_tu, ghi_chu: b.ghi_chu, thuoc_tinh: String(tt || '').split(',').map((s) => s.trim()).filter(Boolean).map((ten) => ({ ten })) })
  return <><Live text="Nhóm hàng do công ty tự đặt (vd Rọ đá, Phụ kiện, Hàng nhập). Thuộc tính gợi ý khi nhập mã hàng của nhóm." />
    <Toolbar><button type="button" className="btn-primary btn-md" onClick={() => setMoi(true)}>Thêm nhóm hàng</button></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items} empty="Chưa có nhóm hàng." onRow={(r) => setSua(r)} cols={[
      { h: 'Nhóm', r: (r) => <b>{r.ten}</b> }, { h: 'Thuộc tính', r: ttDs }, { h: 'Số mã hàng', num: true, r: (r) => num(dem[r.ten] || 0) }, { h: 'Ghi chú', r: (r) => r.ghi_chu ?? '' },
    ]} /></Loader>
    <FormSheet open={moi} title="Thêm nhóm hàng" init={{}} onClose={() => setMoi(false)} fields={fields} onSubmit={(b) => sx.create('nhom-hang', body(b))} />
    <FormSheet open={!!sua} title={`Sửa nhóm ${sua?.ten ?? ''}`} init={{ ...sua, tt: sua ? ttDs(sua) : '' }} onClose={() => setSua(null)} fields={fields} onSubmit={(b) => sx.patch('nhom-hang', sua!.id, body(b))} onDelete={sua && !dem[sua.ten] ? () => sx.remove('nhom-hang', sua.id) : undefined} />
  </>
}
function Dvt() {
  const { items, loading, err, reload } = useSx<Row>('dvt'), [moi, setMoi] = useState(false), [sua, setSua] = useState<Row | null>(null)
  return <><Live text="Đơn vị tính dùng khi nhập mã hàng (cái, kg, m, cuộn, bộ…). Thêm đơn vị mới khi cần." />
    <Toolbar><button type="button" className="btn-primary btn-md" onClick={() => setMoi(true)}>Thêm đơn vị tính</button></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items} empty="Chưa có đơn vị." onRow={(r) => setSua(r)} cols={[{ h: 'Đơn vị tính', r: (r) => <b>{r.ten}</b> }]} /></Loader>
    <FormSheet open={moi} title="Thêm đơn vị tính" init={{}} onClose={() => setMoi(false)} fields={[{ k: 'ten', label: 'Tên đơn vị', req: true }]} onSubmit={(b) => sx.create('dvt', b)} />
    <FormSheet open={!!sua} title={`Sửa ${sua?.ten ?? ''}`} init={{ ...sua }} onClose={() => setSua(null)} fields={[{ k: 'ten', label: 'Tên đơn vị', req: true }]} onSubmit={(b) => sx.patch('dvt', sua!.id, { ten: b.ten })} onDelete={sua ? () => sx.remove('dvt', sua.id) : undefined} />
  </>
}
