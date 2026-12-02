import { useState } from 'react'
import { ClipboardList, Gauge, ListChecks, Plus, Trash2 } from 'lucide-react'
import Hub from '../../ui/Hub'
import { Card } from '../../ui/owner'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { Sheet, toast } from '../../ui/kit'
import { num, todayISO, uid, viDate } from '../../core/format'
import { VAI_TRO } from '../../../shared/sx-logic.js'
import { kg, Pill, SampleBanner, useForm, useLocal } from '../_shared/bits'
import { CONG_DOAN, LENH, PHIEU_DAY, QUY_CACH, TT_LABEL, type Lenh, type PhieuDay, type TrangThai } from '../_shared/sample'
import { qcOf, tieuHaoLenh } from '../_shared/calc'

export default function LenhPage() {
  return <Hub base="/owner/lenh-sx" label="Lệnh sản xuất" sections={[
    { k: 'danh-sach', label: 'Danh sách lệnh', icon: ClipboardList, el: () => <DanhSach /> },
    { k: 'bao-san-luong', label: 'Báo sản lượng ca', icon: Gauge, el: () => <BaoSanLuong /> },
    { k: 'tien-do', label: 'Tiến độ công đoạn', icon: ListChecks, el: () => <TienDo /> },
  ]} />
}

const EMPTY: Lenh = { id: '', so: '', quy_cach: 'q1', so_luong: 100, da_lam: 0, bat_dau: todayISO(), han: todayISO(), trang_thai: 'moi', uu_tien: 'thuong', don: '' }
function DanhSach() {
  const [rows, set, reset] = useLocal('lenh', LENH)
  const [open, setOpen] = useState(false), form = useForm<Lenh>(EMPTY)
  const edit = (l?: Lenh) => { form.setF(l ?? { ...EMPTY, so: `LSX-${todayISO().slice(2, 4)}${todayISO().slice(5, 7)}-${String(rows.length + 1).padStart(3, '0')}` }); setOpen(true) }
  const save = () => {
    const f = form.f; if (!f.so.trim() || !(f.so_luong > 0)) return toast('Nhập số lệnh và số lượng', 'err')
    set((r) => f.id ? r.map((x) => x.id === f.id ? f : x) : [{ ...f, id: uid('l') }, ...r]); setOpen(false); toast('Đã lưu lệnh (trên máy này)')
  }
  return (
    <>
      <SampleBanner extra="Thêm / sửa / xoá ở đây chỉ lưu trên máy này để thử giao diện; máy chủ đã có API /api/sx/lenh." />
      <Toolbar><button type="button" className="btn-primary btn-md" onClick={() => edit()}><Plus className="w-4 h-4" />Tạo lệnh</button><button type="button" className="btn-ghost btn-md" onClick={reset}>Khôi phục dữ liệu mẫu</button></Toolbar>
      <DataTable rows={rows} onRow={edit} cols={[
        { h: 'Số lệnh', r: (l) => <b>{l.so}</b> }, { h: 'Đơn hàng', r: (l) => l.don || '—' },
        { h: 'Quy cách', r: (l) => <>{qcOf(l.quy_cach)?.ten}{l.gia_cong && <div className="text-[12px] text-muted">Gia công: {l.gia_cong}</div>}</> },
        { h: 'SL', num: true, r: (l) => num(l.so_luong) }, { h: 'Đã làm', num: true, r: (l) => `${num(l.da_lam)} (${num(l.so_luong ? l.da_lam / l.so_luong * 100 : 0)}%)` },
        { h: 'Bắt đầu', r: (l) => viDate(l.bat_dau) }, { h: 'Hạn', r: (l) => viDate(l.han) },
        { h: 'Ưu tiên', r: (l) => l.uu_tien === 'khan' ? <Pill cls="pill-bad">Khẩn</Pill> : l.uu_tien === 'cao' ? <Pill cls="pill-warn">Cao</Pill> : 'Thường' },
        { h: 'Trạng thái', r: (l) => <Pill cls={TT_LABEL[l.trang_thai][1]}>{TT_LABEL[l.trang_thai][0]}</Pill> },
      ]} />
      <Sheet open={open} onClose={() => setOpen(false)} title={form.f.id ? `Sửa lệnh ${form.f.so}` : 'Tạo lệnh sản xuất'}>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Số lệnh"><input {...form.bind('so')} /></Field>
          <Field label="Đơn hàng"><input {...form.bind('don')} /></Field>
          <Field label="Quy cách sản phẩm"><select className="input" value={form.f.quy_cach} onChange={(e) => form.setF({ ...form.f, quy_cach: e.target.value })}>{QUY_CACH.map((q) => <option key={q.id} value={q.id}>{q.ma} – {q.ten}</option>)}</select></Field>
          <Field label="Số lượng"><input {...form.bind('so_luong', 'number')} /></Field>
          <Field label="Ngày bắt đầu"><input {...form.bind('bat_dau', 'date')} /></Field>
          <Field label="Hạn hoàn thành"><input {...form.bind('han', 'date')} /></Field>
          <Field label="Trạng thái"><select className="input" value={form.f.trang_thai} onChange={(e) => form.setF({ ...form.f, trang_thai: e.target.value as TrangThai })}>{Object.entries(TT_LABEL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Ưu tiên"><select className="input" value={form.f.uu_tien} onChange={(e) => form.setF({ ...form.f, uu_tien: e.target.value as Lenh['uu_tien'] })}><option value="thuong">Thường</option><option value="cao">Cao</option><option value="khan">Khẩn</option></select></Field>
        </div>
        <Card title="Dây cần theo định mức (tự tính)" className="mt-3">
          <DataTable rows={tieuHaoLenh(form.f)} cols={[{ h: 'Vai trò', r: (x) => VAI_TRO[x.vai_tro] }, { h: 'Mã dây', r: (x) => x.ma_day }, { h: 'Khối lượng', num: true, r: (x) => kg(x.kg) }]} />
        </Card>
        <div className="flex gap-2 mt-4"><button type="button" className="btn-primary btn-md" onClick={save}>Lưu</button>
          {form.f.id && <button type="button" className="btn-danger btn-md" onClick={() => { set((r) => r.filter((x) => x.id !== form.f.id)); setOpen(false) }}><Trash2 className="w-4 h-4" />Xoá</button>}</div>
      </Sheet>
    </>
  )
}

function BaoSanLuong() {
  const [lenh, setLenh] = useLocal('lenh', LENH), [, setPhieu] = useLocal('phieu-day', PHIEU_DAY)
  const open = lenh.filter((l) => ['dang-sx', 'da-duyet'].includes(l.trang_thai))
  const [id, setId] = useState(open[0]?.id ?? ''), [sl, setSl] = useState(10), [kgCan, setKgCan] = useState(''), [ca, setCa] = useState('Ca 1')
  const l = lenh.find((x) => x.id === id), th = l ? tieuHaoLenh({ quy_cach: l.quy_cach, so_luong: sl }) : []
  const ghi = () => {
    if (!l || !(sl > 0)) return toast('Chọn lệnh và nhập số lượng đạt', 'err')
    setLenh((r) => r.map((x) => x.id === l.id ? { ...x, da_lam: x.da_lam + sl, trang_thai: 'dang-sx' } : x))
    if (!l.gia_cong) setPhieu((r) => [...r, ...th.map((t): PhieuDay => ({ id: uid('p'), so: `XSX-${l.so.slice(4)}`, ngay: todayISO(), loai: 'xuat', ma_day: t.ma_day, kg: t.kg, ghi_chu: `${VAI_TRO[t.vai_tro]} – ${l.so} – ${ca}` }))])
    toast(l.gia_cong ? 'Đã ghi – tiêu hao trừ vào sổ dây gia công của khách' : 'Đã ghi – đã tự tạo phiếu xuất dây theo định mức')
  }
  return (
    <>
      <SampleBanner extra="Trưởng ca chỉ nhập số lượng đạt + kg cân; hệ thống tự tách dây lưới / viền / buộc / thép khung theo quy cách, trưởng ca không chọn dây." />
      <Card title="Báo sản lượng"><div className="p-3.5 grid sm:grid-cols-4 gap-3">
        <Field label="Lệnh sản xuất" className="sm:col-span-2"><select className="input" value={id} onChange={(e) => setId(e.target.value)}>{open.map((x) => <option key={x.id} value={x.id}>{x.so} – {qcOf(x.quy_cach)?.ten}{x.gia_cong ? ' (gia công)' : ''}</option>)}</select></Field>
        <Field label="Ca"><select className="input" value={ca} onChange={(e) => setCa(e.target.value)}><option>Ca 1</option><option>Ca 2</option><option>Ca 3</option></select></Field>
        <Field label="Số lượng đạt"><input className="input" type="number" min={0} value={sl} onChange={(e) => setSl(Number(e.target.value))} /></Field>
        <Field label="Kg cân (nhập tay)"><input className="input" inputMode="decimal" value={kgCan} onChange={(e) => setKgCan(e.target.value)} placeholder="vd 132,5" /></Field>
      </div></Card>
      <Card title="Tiêu hao tự tách theo định mức" className="mt-3">
        <DataTable rows={th} cols={[{ h: 'Vai trò', r: (x) => VAI_TRO[x.vai_tro] }, { h: 'Mã dây', r: (x) => <b>{x.ma_day}</b> }, { h: 'Khối lượng', num: true, r: (x) => kg(x.kg) }, { h: 'Trừ vào', r: () => l?.gia_cong ? `Sổ gia công – ${l.gia_cong}` : 'Kho dây công ty (giá BQ)' }]} />
      </Card>
      <div className="mt-3"><button type="button" className="btn-primary btn-md" onClick={ghi}>Ghi sản lượng</button></div>
    </>
  )
}

function TienDo() {
  const [lenh] = useLocal('lenh', LENH)
  const cds = CONG_DOAN.filter((c) => c.nhom_sp !== 'Lưới hàn').sort((a, b) => a.thu_tu - b.thu_tu)
  return (
    <>
      <SampleBanner extra="Danh sách công đoạn lấy từ mục Quy cách & định mức (cấu hình được)." />
      <DataTable rows={lenh.filter((l) => l.trang_thai !== 'huy')} cols={[{ h: 'Lệnh', r: (l) => <b>{l.so}</b> }, ...cds.map((c, i) => ({ h: c.ten, num: true, r: (l: Lenh) => { const p = Math.max(0, Math.min(100, (l.da_lam / l.so_luong) * 100 * (1 + (cds.length - i - 1) * 0.15))); return <span className={p >= 100 ? 'text-[var(--ok)] font-semibold' : ''}>{num(Math.min(100, p))}%</span> } }))]} />
    </>
  )
}
