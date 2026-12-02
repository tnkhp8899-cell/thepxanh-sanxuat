import { useState } from 'react'
import { FileSpreadsheet, Grid3x3, Plus, Ruler, Trash2, Workflow } from 'lucide-react'
import Hub from '../../ui/Hub'
import { Card } from '../../ui/owner'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { Sheet, toast } from '../../ui/kit'
import { num, uid } from '../../core/format'
import { VAI_TRO, maLuoiHan } from '../../../shared/sx-logic.js'
import { kg, SampleBanner, useForm, useLocal } from '../_shared/bits'
import { CONG_DOAN, DINH_MUC, QUY_CACH, type CongDoan } from '../_shared/sample'

export default function CongDoanPage() {
  return <Hub base="/owner/cong-doan" label="Quy cách & định mức" sections={[
    { k: 'cong-doan', label: 'Công đoạn', icon: Workflow, el: () => <CongDoanTab /> },
    { k: 'quy-cach', label: 'Quy cách sản phẩm', icon: Ruler, el: () => <QuyCachTab /> },
    { k: 'dinh-muc', label: 'Định mức vật tư', icon: Grid3x3, el: () => <DinhMucTab /> },
    { k: 'nhap-excel', label: 'Nạp từ Excel', icon: FileSpreadsheet, el: () => <NhapExcel /> },
  ]} />
}
const EMPTY: CongDoan = { id: '', ma: '', ten: '', thu_tu: 1, nhom_sp: 'Rọ đá, thảm đá', may: '', nang_suat: '—' }
function CongDoanTab() {
  const [rows, set, reset] = useLocal('cong-doan', CONG_DOAN), [open, setOpen] = useState(false), form = useForm<CongDoan>(EMPTY)
  const edit = (c?: CongDoan) => { form.setF(c ?? { ...EMPTY, ma: `CD${String(rows.length + 1).padStart(2, '0')}`, thu_tu: rows.length + 1 }); setOpen(true) }
  const save = () => { const f = form.f; if (!f.ma.trim() || !f.ten.trim()) return toast('Nhập mã và tên công đoạn', 'err'); set((r) => f.id ? r.map((x) => x.id === f.id ? f : x) : [...r, { ...f, id: uid('c') }]); setOpen(false) }
  return <>
    <SampleBanner extra="Danh sách công đoạn cấu hình được (thêm, sửa, sắp thứ tự, theo nhóm sản phẩm). Quy trình thật sẽ nạp từ Excel." />
    <Toolbar><button type="button" className="btn-primary btn-md" onClick={() => edit()}><Plus className="w-4 h-4" />Thêm công đoạn</button><button type="button" className="btn-ghost btn-md" onClick={reset}>Khôi phục dữ liệu mẫu</button></Toolbar>
    <DataTable rows={[...rows].sort((a, b) => a.nhom_sp.localeCompare(b.nhom_sp) || a.thu_tu - b.thu_tu)} onRow={edit} cols={[{ h: 'Mã', r: (c) => <b>{c.ma}</b> }, { h: 'Thứ tự', num: true, r: (c) => c.thu_tu }, { h: 'Tên công đoạn', r: (c) => c.ten }, { h: 'Nhóm sản phẩm', r: (c) => c.nhom_sp }, { h: 'Máy mặc định', r: (c) => c.may }, { h: 'Năng suất chuẩn', r: (c) => c.nang_suat }]} />
    <Sheet open={open} onClose={() => setOpen(false)} title={form.f.id ? 'Sửa công đoạn' : 'Thêm công đoạn'}>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Mã"><input {...form.bind('ma')} /></Field><Field label="Thứ tự"><input {...form.bind('thu_tu', 'number')} /></Field>
        <Field label="Tên công đoạn" className="sm:col-span-2"><input {...form.bind('ten')} /></Field>
        <Field label="Nhóm sản phẩm"><input {...form.bind('nhom_sp')} /></Field><Field label="Máy mặc định"><input {...form.bind('may')} /></Field>
        <Field label="Năng suất chuẩn"><input {...form.bind('nang_suat')} /></Field>
      </div>
      <div className="flex gap-2 mt-4"><button type="button" className="btn-primary btn-md" onClick={save}>Lưu</button>{form.f.id && <button type="button" className="btn-danger btn-md" onClick={() => { set((r) => r.filter((x) => x.id !== form.f.id)); setOpen(false) }}><Trash2 className="w-4 h-4" />Xoá</button>}</div>
    </Sheet>
  </>
}
const NHOM: Record<string, string> = { 'ro-da': 'Rọ đá', 'tham-da': 'Thảm đá', 'luoi-han': 'Lưới hàn' }
function QuyCachTab() {
  const [dk, setDk] = useState('4.0'), [o, setO] = useState('100x100'), [ma, setMa] = useState('ĐP')
  let preview = ''; try { preview = maLuoiHan(Number(dk), o, ma) } catch (e) { preview = (e as Error).message }
  return <>
    <SampleBanner extra="Quy cách: kích thước, mắt lưới, đường kính dây lưới / viền / buộc, loại mạ. Mã lưới hàn chỉ tạo cho quy cách thực bán." />
    <DataTable rows={QUY_CACH} cols={[{ h: 'Mã', r: (q) => <b>{q.ma}</b> }, { h: 'Tên', r: (q) => q.ten }, { h: 'Nhóm', r: (q) => NHOM[q.nhom] }, { h: 'Kích thước', r: (q) => q.kt }, { h: 'Mắt / ô', r: (q) => q.mat }, { h: 'Dây lưới', num: true, r: (q) => `Ø${num(q.luoi, 1)}` }, { h: 'Dây viền', num: true, r: (q) => q.vien ? `Ø${num(q.vien, 1)}` : '—' }, { h: 'Dây buộc', num: true, r: (q) => q.buoc ? `Ø${num(q.buoc, 1)}` : '—' }, { h: 'Loại mạ', r: (q) => q.loai_ma }]} />
    <Card title="Tạo mã lưới hàn (xem trước)" className="mt-3"><div className="p-3.5 grid sm:grid-cols-4 gap-3 items-end">
      <Field label="Đường kính (mm)"><input className="input" value={dk} onChange={(e) => setDk(e.target.value)} /></Field>
      <Field label="Ô lưới (mm)"><input className="input" value={o} onChange={(e) => setO(e.target.value)} /></Field>
      <Field label="Loại mạ"><input className="input" value={ma} onChange={(e) => setMa(e.target.value)} /></Field>
      <div className="text-[14px]">Mã: <b>{preview}</b><div className="text-[12px] text-muted">Nhóm “Lưới hàn”, ĐVT kg, phải gắn mã định mức cùng quy cách.</div></div>
    </div></Card>
  </>
}
function DinhMucTab() {
  const [id, setId] = useState(QUY_CACH[0].id), q = QUY_CACH.find((x) => x.id === id)!, rows = DINH_MUC[id] ?? []
  return <>
    <SampleBanner extra="Định mức tách theo vai trò dây (lưới / viền / buộc / thép khung) cho từng quy cách → báo sản lượng tự tính tiêu hao." />
    <Toolbar><Field label="Quy cách"><select className="input" value={id} onChange={(e) => setId(e.target.value)}>{QUY_CACH.map((x) => <option key={x.id} value={x.id}>{x.ma}</option>)}</select></Field></Toolbar>
    <DataTable foot rows={rows} cols={[{ h: 'Vai trò', r: (d) => VAI_TRO[d.vai_tro], f: 'Cộng / 1 ' + (q.nhom === 'luoi-han' ? 'kg' : 'cái') }, { h: 'Mã dây', r: (d) => <b>{d.ma_day}</b> }, { h: 'Kg / đơn vị', num: true, r: (d) => kg(d.kg_dv), f: kg(rows.reduce((a, d) => a + d.kg_dv, 0)) }, { h: 'Hao hụt', num: true, r: (d) => `${num(d.hao_hut_pct ?? 0, 1)}%` }]} />
  </>
}
function NhapExcel() {
  return <Card title="Nạp công đoạn, quy cách, định mức từ Excel"><div className="p-3.5 text-[13.5px] space-y-2">
    <p>Bước tiếp theo sau khi phân tích file Excel quy trình (docs/PHAN-TICH-EXCEL.md): tải file lên → xem trước từng dòng → kiểm tra mã dây / quy cách trùng, thiếu → xác nhận nạp.</p>
    <p className="text-muted">Chưa bật ở bản khung. Không có dữ liệu nào được nạp tự động.</p>
  </div></Card>
}
