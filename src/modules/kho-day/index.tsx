import { useState } from 'react'
import { BookOpen, Boxes, Layers, Plus, Printer, ReceiptText, Tags, Trash2 } from 'lucide-react'
import Hub from '../../ui/Hub'
import { Card } from '../../ui/owner'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { Sheet, toast } from '../../ui/kit'
import { num, todayISO, uid, viDate } from '../../core/format'
import { LOAI_MA } from '../../../shared/sx-logic.js'
import { kg, Pill, SampleBanner, useForm, useLocal } from '../_shared/bits'
import { MA_DAY, PHIEU_DAY, type PhieuDay } from '../_shared/sample'
import { tonDay, tonTheoLoaiMa } from '../_shared/calc'
import { useNavigate } from 'react-router'

export default function KhoDayPage() {
  return <Hub base="/owner/kho-day" label="Kho dây" sections={[
    { k: 'ton', label: 'Tồn theo mã dây', icon: Boxes, el: () => <Ton /> },
    { k: 'loai-ma', label: 'Gộp theo loại mạ', icon: Layers, el: () => <LoaiMa /> },
    { k: 'phieu', label: 'Phiếu nhập / xuất', icon: ReceiptText, el: () => <Phieu /> },
    { k: 'so-chi-tiet', label: 'Sổ chi tiết (giá BQ)', icon: BookOpen, el: () => <SoChiTiet /> },
    { k: 'ma-day', label: 'Danh mục mã dây', icon: Tags, el: () => <DanhMuc /> },
  ]} />
}
const NOTE = 'Kho tính theo TỪNG mã dây (đường kính + loại mạ), giá bình quân di động theo từng mã. Dây gia công của khách nằm ở mục riêng, không cộng vào đây.'
function Ton() {
  const [p] = useLocal('phieu-day', PHIEU_DAY), rows = tonDay(p)
  return <><SampleBanner extra={NOTE} /><DataTable foot rows={rows} cols={[
    { h: 'Mã dây', r: (t) => <b>{t.ma}</b>, f: 'Cộng' }, { h: 'Đường kính', num: true, r: (t) => `Ø${num(t.dk, 1)} mm` }, { h: 'Loại mạ', r: (t) => LOAI_MA[t.loai_ma] ?? t.loai_ma },
    { h: 'Tồn', num: true, r: (t) => kg(t.ton_kg), f: kg(rows.reduce((a, t) => a + t.ton_kg, 0)) }, { h: 'Giá BQ', num: true, r: (t) => `${num(t.gia_bq)} đ/kg` },
    { h: 'Giá trị', num: true, r: (t) => `${num(t.gia_tri)} đ`, f: `${num(rows.reduce((a, t) => a + t.gia_tri, 0))} đ` },
    { h: 'Mức tối thiểu', num: true, r: (t) => t.duoi_muc ? <Pill cls="pill-warn">{kg(t.min)}</Pill> : kg(t.min) },
  ]} /></>
}
function LoaiMa() {
  const [p] = useLocal('phieu-day', PHIEU_DAY)
  return <><SampleBanner extra="Báo cáo cộng gộp tồn theo loại mạ (mỗi mã vẫn giữ giá BQ riêng)." /><DataTable rows={tonTheoLoaiMa(p)} cols={[{ h: 'Loại mạ', r: (g) => <b>{LOAI_MA[g.loai_ma] ?? g.loai_ma}</b> }, { h: 'Số mã dây', num: true, r: (g) => g.so_ma }, { h: 'Tồn', num: true, r: (g) => kg(g.ton_kg) }, { h: 'Giá trị', num: true, r: (g) => `${num(g.gia_tri)} đ` }]} /></>
}
const EMPTY: PhieuDay = { id: '', so: '', ngay: todayISO(), loai: 'nhap', ma_day: MA_DAY[0].ma, kg: 0, don_gia: 0, doi_tac: '', ghi_chu: '' }
function Phieu() {
  const [rows, set, reset] = useLocal('phieu-day', PHIEU_DAY), [open, setOpen] = useState(false), form = useForm<PhieuDay>(EMPTY), nav = useNavigate()
  const add = (loai: PhieuDay['loai']) => { form.setF({ ...EMPTY, loai, so: `${loai === 'nhap' ? 'PN' : loai === 'xuat' ? 'PX' : 'KK'}-${todayISO().slice(2, 4)}${todayISO().slice(5, 7)}-${String(rows.length + 1).padStart(3, '0')}` }); setOpen(true) }
  const save = () => {
    const f = form.f; if (!(Math.abs(f.kg) > 0)) return toast('Nhập số kg (cân tay)', 'err'); if (f.loai === 'nhap' && !(Number(f.don_gia) > 0)) return toast('Phiếu nhập cần đơn giá', 'err')
    set((r) => [...r, { ...f, id: uid('p') }]); setOpen(false); toast('Đã lưu phiếu (trên máy này)')
  }
  return (
    <>
      <SampleBanner extra="Phiếu xuất sản xuất do báo sản lượng tự tạo; ở đây lập phiếu nhập mua, xuất khác, điều chỉnh kiểm kê. Kg nhập tay theo cân." />
      <Toolbar>
        <button type="button" className="btn-primary btn-md" onClick={() => add('nhap')}><Plus className="w-4 h-4" />Phiếu nhập</button>
        <button type="button" className="btn-ghost btn-md" onClick={() => add('xuat')}>Phiếu xuất</button>
        <button type="button" className="btn-ghost btn-md" onClick={() => add('dieu-chinh')}>Điều chỉnh kiểm kê</button>
        <button type="button" className="btn-ghost btn-md" onClick={reset}>Khôi phục dữ liệu mẫu</button>
      </Toolbar>
      <DataTable rows={[...rows].reverse()} cols={[
        { h: 'Số phiếu', r: (p) => <b>{p.so}</b> }, { h: 'Ngày', r: (p) => viDate(p.ngay) },
        { h: 'Loại', r: (p) => p.loai === 'nhap' ? <Pill cls="pill-ok">Nhập</Pill> : p.loai === 'xuat' ? <Pill cls="pill-info">Xuất</Pill> : <Pill cls="pill-mute">Điều chỉnh</Pill> },
        { h: 'Mã dây', r: (p) => p.ma_day }, { h: 'Kg', num: true, r: (p) => kg(p.kg) }, { h: 'Đơn giá', num: true, r: (p) => p.don_gia ? `${num(p.don_gia)} đ` : '—' },
        { h: 'Đối tác / ghi chú', r: (p) => p.doi_tac || p.ghi_chu || '' },
        { h: '', r: (p) => <span className="flex gap-1">{p.loai === 'nhap' && <button type="button" className="icon-btn" aria-label="In phiếu nhập kho" onClick={() => nav(`/in/nhap-kho/${encodeURIComponent(p.so)}`)}><Printer className="w-4 h-4" /></button>}<button type="button" className="icon-btn" aria-label="Xoá phiếu" onClick={() => set((r) => r.filter((x) => x.id !== p.id))}><Trash2 className="w-4 h-4" /></button></span> },
      ]} />
      <Sheet open={open} onClose={() => setOpen(false)} title={form.f.loai === 'nhap' ? 'Phiếu nhập dây' : form.f.loai === 'xuat' ? 'Phiếu xuất dây' : 'Điều chỉnh kiểm kê'}>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Số phiếu"><input {...form.bind('so')} /></Field><Field label="Ngày"><input {...form.bind('ngay', 'date')} /></Field>
          <Field label="Mã dây"><select className="input" value={form.f.ma_day} onChange={(e) => form.setF({ ...form.f, ma_day: e.target.value })}>{MA_DAY.map((d) => <option key={d.id}>{d.ma}</option>)}</select></Field>
          <Field label={form.f.loai === 'dieu-chinh' ? 'Kg chênh lệch (+/−)' : 'Kg (theo cân)'}><input {...form.bind('kg', 'number')} /></Field>
          {form.f.loai === 'nhap' && <Field label="Đơn giá (đ/kg)"><input {...form.bind('don_gia', 'number')} /></Field>}
          <Field label="Đối tác"><input {...form.bind('doi_tac')} /></Field><Field label="Ghi chú" className="sm:col-span-2"><input {...form.bind('ghi_chu')} /></Field>
        </div>
        <button type="button" className="btn-primary btn-md mt-4" onClick={save}>Lưu phiếu</button>
      </Sheet>
    </>
  )
}
function SoChiTiet() {
  const [p] = useLocal('phieu-day', PHIEU_DAY), [ma, setMa] = useState(MA_DAY[0].ma), t = tonDay(p).find((x) => x.ma === ma)!
  return <><SampleBanner extra="Mỗi phiếu nhập tính lại giá BQ = (tồn × BQ + kg nhập × đơn giá) / (tồn + kg nhập); phiếu xuất lấy giá BQ hiện tại." />
    <Toolbar><Field label="Mã dây"><select className="input" value={ma} onChange={(e) => setMa(e.target.value)}>{MA_DAY.map((d) => <option key={d.id}>{d.ma}</option>)}</select></Field></Toolbar>
    <DataTable rows={t.dong} cols={[{ h: 'Ngày', r: (d) => viDate(d.ngay) }, { h: 'Số phiếu', r: (d) => d.so }, { h: 'Loại', r: (d) => d.loai }, { h: 'Kg', num: true, r: (d) => kg(d.kg) }, { h: 'Trị giá', num: true, r: (d) => `${num(d.tri_gia)} đ` }, { h: 'Tồn sau', num: true, r: (d) => kg(d.ton_kg) }, { h: 'Giá BQ sau', num: true, r: (d) => `${num(d.gia_bq)} đ/kg` }]} /></>
}
function DanhMuc() {
  return <><SampleBanner extra="Mã dây = D<đường kính>-<loại mạ>. Danh sách thật nạp từ Excel." />
    <Card title="Mã dây"><DataTable rows={MA_DAY} cols={[{ h: 'Mã', r: (d) => <b>{d.ma}</b> }, { h: 'Đường kính', num: true, r: (d) => `Ø${num(d.dk, 1)} mm` }, { h: 'Loại mạ', r: (d) => LOAI_MA[d.loai_ma] ?? d.loai_ma }, { h: 'Tồn tối thiểu', num: true, r: (d) => kg(d.min) }]} /></Card></>
}
