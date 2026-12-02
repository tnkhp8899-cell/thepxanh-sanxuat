// Danh mục mã hàng chung toàn công ty, chia nhóm theo hạng mục (Rọ đá: dây, lưới hàn…; Nhập khẩu: hàng nhập). Đọc nganh=tat-ca.
import { useState } from 'react'
import { Boxes, Package } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num } from '../../core/format'
import { sx } from '../../core/sx-api'
import { AREAS } from '../../areas'
import { FormSheet, Live, Loader, refreshAll, useSx, type FieldSpec } from '../_shared/crud'

const MANG = AREAS.filter((a) => a.tang === 'mang' && a.nganh).map((a) => ({ v: a.nganh!, l: a.label }))
const tenMang = (id: string) => MANG.find((m) => m.v === id)?.l ?? id
export default function DanhMucHangPage() {
  return <Hub base="/owner/danh-muc-hang" label="Danh mục mã hàng" sections={[
    { k: 'san-pham', label: 'Hàng bán / thành phẩm', icon: Package, el: () => <Ds table="san-pham" ten="mã hàng" fields={[{ k: 'ma', label: 'Mã', req: true }, { k: 'ten', label: 'Tên', req: true }, { k: 'nhom', label: 'Nhóm', req: true, hint: 'vd Rọ đá, Lưới hàn, Hàng nhập' }, { k: 'dvt', label: 'ĐVT' }, { k: 'kg_dv', label: 'Kg / đơn vị', type: 'number' }, { k: 'gia_ban', label: 'Giá bán (đ)', type: 'number' }]} /> },
    { k: 'vat-tu', label: 'Vật tư / hàng nhập', icon: Boxes, el: () => <Ds table="ma-day" ten="vật tư" fields={[{ k: 'ma', label: 'Mã', req: true }, { k: 'ten', label: 'Tên' }, { k: 'nhom', label: 'Nhóm' }, { k: 'dvt', label: 'ĐVT' }, { k: 'duong_kinh_mm', label: 'Đường kính (mm, dây)', type: 'number' }, { k: 'ton_toi_thieu_kg', label: 'Tồn tối thiểu', type: 'number' }]} /> },
  ]} />
}
function Ds({ table, ten, fields }: { table: string; ten: string; fields: FieldSpec[] }) {
  const { items, loading, err, reload } = useSx<any>(`${table}?nganh=tat-ca`), [mang, setMang] = useState(''), [moi, setMoi] = useState(false)
  const rows = items.filter((r) => !mang || r.nganh_id === mang)
  return <><Live text="Một danh mục cho cả công ty. Sửa chi tiết (định mức, quy cách) trong từng hạng mục." />
    <Toolbar><Field label="Hạng mục"><select className="input" value={mang} onChange={(e) => setMang(e.target.value)}><option value="">Tất cả hạng mục</option>{MANG.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}</select></Field>
      <button type="button" className="btn-primary btn-md" onClick={() => setMoi(true)}>Thêm {ten}</button></Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={rows} empty={`Chưa có ${ten}.`} cols={[
      { h: 'Hạng mục', r: (r) => tenMang(r.nganh_id) }, { h: 'Nhóm', r: (r) => r.nhom ?? r.loai_ma ?? '' }, { h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên', r: (r) => r.ten ?? '' }, { h: 'ĐVT', r: (r) => r.dvt ?? '' },
      { h: table === 'san-pham' ? 'Giá bán' : 'Tồn', num: true, r: (r) => (table === 'san-pham' ? (r.gia_ban ? num(r.gia_ban) + 'đ' : '') : (r.ton_kg != null ? num(r.ton_kg) : '—')) },
    ]} /></Loader>
    <FormSheet open={moi} title={`Thêm ${ten}`} init={{ mang: mang || MANG[0]?.v }} onClose={() => setMoi(false)} fields={[{ k: 'mang', label: 'Thuộc hạng mục', type: 'select', opts: MANG, req: true }, ...fields]}
      onSubmit={async ({ mang: m, ...b }) => { const r = await sx.create(`${table}?nganh=${encodeURIComponent(String(m))}`, b); refreshAll(); return r }} />
  </>
}
