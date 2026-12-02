// Cài đặt nhân sự: ca làm (mặc định 07:00–17:00, sửa được), xưởng chấm công (đặt bằng vị trí hiện tại), đơn giá sản lượng, cấu hình lương.
import { HanPill } from '../_shared/han'
import { useEffect, useState } from 'react'
import { Clock, Coins, LocateFixed, MapPin, SlidersHorizontal } from 'lucide-react'
import Hub from '../../ui/Hub'
import { Field } from '../../ui/ops'
import { num, viDate } from '../../core/format'
import { sx } from '../../core/sx-api'
import { explainError, toast } from '../../ui/kit'
import { CrudTab, Live, nameOf, refreshAll, today, useOpts } from '../_shared/crud'
import { Note } from '../../ui/Note'

type Cfg = { luong: { bhxh: boolean; bhxhPct: number; ngayCongChuan: number; coDinhTheoCong: boolean }; ca: { ma: string; ten: string; gio_vao: string; gio_ra: string; gio_cong: number } }
export default function CaiDatNsPage() {
  return <Hub base="/owner/cai-dat-ns" label="Cài đặt nhân sự" sections={[
    { k: 'ca', label: 'Ca làm', icon: Clock, el: () => <Ca /> },
    { k: 'xuong', label: 'Xưởng chấm công', icon: MapPin, el: () => <Xuong /> },
    { k: 'don-gia', label: 'Đơn giá sản lượng', icon: Coins, el: () => <DonGia /> },
    { k: 'luong', label: 'Cấu hình lương', icon: SlidersHorizontal, el: () => <Luong /> },
  ]} />
}
function useCfg() { const [c, setC] = useState<Cfg | null>(null); useEffect(() => { sx.getPath<Cfg>('cau-hinh').then(setC).catch((e) => toast(explainError(e), 'err')) }, []); return [c, setC] as const }
function Ca() {
  const [c] = useCfg()
  return <CrudTab table="ca" title="Ca làm" addLabel="Thêm ca" defaults={c ? { ma: c.ca.ma, ten: c.ca.ten, gio_vao: c.ca.gio_vao, gio_ra: c.ca.gio_ra, gio_cong: c.ca.gio_cong } : {}}
    note={c && <>Chưa khai ca nào thì dùng ca mặc định <b>{c.ca.gio_vao}–{c.ca.gio_ra}</b> ({c.ca.gio_cong} giờ = 1 công; vào trễ quá 5 phút = muộn; làm qua trưa trừ 1 giờ nghỉ). Thêm ca để đổi.</>}
    cols={[{ h: 'Mã', r: (r) => <b>{r.ma}</b> }, { h: 'Tên ca', r: (r) => r.ten }, { h: 'Giờ vào', r: (r) => r.gio_vao }, { h: 'Giờ ra', r: (r) => r.gio_ra }, { h: 'Giờ = 1 công', num: true, r: (r) => num(r.gio_cong ?? 8, 1) }]}
    fields={[{ k: 'ma', label: 'Mã ca', req: true }, { k: 'ten', label: 'Tên ca', req: true }, { k: 'gio_vao', label: 'Giờ vào', type: 'time', req: true }, { k: 'gio_ra', label: 'Giờ ra', type: 'time', req: true }, { k: 'gio_cong', label: 'Số giờ = 1 công', type: 'number' }]} />
}
/** Lấy toạ độ máy đang dùng → tạo/cập nhật xưởng. Đứng tại xưởng rồi bấm. */
export function getPos(): Promise<{ lat: number; lng: number; acc: number }> {
  return new Promise((ok, no) => { if (!navigator.geolocation) return no(new Error('Máy không hỗ trợ định vị')); navigator.geolocation.getCurrentPosition((p) => ok({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy) }), () => no(new Error('Chưa cho phép định vị — bật quyền vị trí cho trang này rồi thử lại')), { enableHighAccuracy: true, timeout: 15000 }) })
}
function Xuong() {
  const xs = useOpts('xuong', (r) => r.ten), [busy, setBusy] = useState(false)
  const datViTri = async () => {
    setBusy(true)
    try { const p = await getPos(), dau = xs[0]; if (dau) await sx.patch('xuong', dau.v, { lat: p.lat, lng: p.lng }); else await sx.create('xuong', { ten: 'Xưởng chính', lat: p.lat, lng: p.lng, ban_kinh_m: 300 }); toast(`Đã lưu vị trí xưởng (sai số ~${p.acc} m)`); refreshAll() }
    catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) }
  }
  return <CrudTab table="xuong" title="Xưởng" addLabel="Thêm xưởng (nhập tay)" defaults={{ ban_kinh_m: 300 }}
    toolbar={<button type="button" className="btn-primary btn-md" disabled={busy} onClick={() => void datViTri()}><LocateFixed className="w-4 h-4" />{busy ? 'Đang lấy vị trí…' : 'Đặt vị trí hiện tại làm xưởng'}</button>}
    note="Đứng tại xưởng, bấm nút xanh để lưu toạ độ. Chấm công cách xưởng xa hơn bán kính → gắn cờ “Xa xưởng” (vẫn ghi nhận, quản lý xem lại)."
    cols={[{ h: 'Xưởng', r: (r) => <b>{r.ten}</b> }, { h: 'Toạ độ', r: (r) => <a className="link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${r.lat},${r.lng}`}>{r.lat}, {r.lng}</a> }, { h: 'Bán kính', num: true, r: (r) => `${num(r.ban_kinh_m)} m` }, { h: 'Nối đất', r: (r) => (r.noi_dat_han ? <HanPill han={r.noi_dat_han} /> : '—') }]}
    fields={[{ k: 'ten', label: 'Tên xưởng', req: true }, { k: 'lat', label: 'Vĩ độ (lat)', type: 'number', req: true }, { k: 'lng', label: 'Kinh độ (lng)', type: 'number', req: true }, { k: 'ban_kinh_m', label: 'Bán kính cho phép (m)', type: 'number' }, { k: 'noi_dat_ngay', label: 'Ngày đo nối đất / chống sét', type: 'date' }, { k: 'noi_dat_ohm', label: 'Điện trở đo được (Ω)', type: 'number' }, { k: 'noi_dat_han', label: 'Hạn đo lại', type: 'date' }]} />
}
function DonGia() {
  const cd = useOpts('cong-doan', (r) => r.ten), qc = useOpts('quy-cach', (r) => r.ma || r.ten)
  return <CrudTab table="don-gia-sl" title="Đơn giá sản lượng" addLabel="Thêm đơn giá" defaults={{ don_vi: 'kg', tu_ngay: today() }}
    note="Lương sản lượng = SL đạt × đơn giá. Tính theo kg (cân) hoặc theo cái. Dòng khớp cả công đoạn + quy cách được ưu tiên, sau đó theo công đoạn, rồi dòng chung. Chưa có đơn giá → sản lượng hiện “chưa có giá” trong bảng lương."
    cols={[{ h: 'Công đoạn', r: (r) => (r.cong_doan_id ? nameOf(cd, r.cong_doan_id) : 'Tất cả') }, { h: 'Quy cách', r: (r) => (r.quy_cach_id ? nameOf(qc, r.quy_cach_id) : 'Tất cả') }, { h: 'Tính theo', r: (r) => (r.don_vi === 'cai' ? 'Cái' : 'Kg') }, { h: 'Đơn giá', num: true, r: (r) => `${num(r.don_gia)}đ/${r.don_vi === 'cai' ? 'cái' : 'kg'}` }, { h: 'Từ ngày', r: (r) => viDate(r.tu_ngay) }]}
    fields={[{ k: 'cong_doan_id', label: 'Công đoạn', type: 'select', opts: cd, empty: '— tất cả công đoạn —' }, { k: 'quy_cach_id', label: 'Quy cách', type: 'select', opts: qc, empty: '— tất cả quy cách —' }, { k: 'don_vi', label: 'Tính theo', type: 'select', opts: [{ v: 'kg', l: 'Kg (cân)' }, { v: 'cai', l: 'Cái' }], req: true }, { k: 'don_gia', label: 'Đơn giá (đ)', type: 'number', req: true }, { k: 'tu_ngay', label: 'Áp dụng từ', type: 'date', req: true }, { k: 'ghi_chu', label: 'Ghi chú', full: true }]} />
}
function Luong() {
  const [c, setC] = useCfg(), [busy, setBusy] = useState(false)
  if (!c) return <Live text="Đang tải…" />
  const l = c.luong, set = (p: Partial<Cfg['luong']>) => setC({ ...c, luong: { ...l, ...p } })
  const save = async () => { setBusy(true); try { setC(await sx.postPath<Cfg>('cau-hinh', { k: 'luong', v: l })); toast('Đã lưu cấu hình lương') } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) } }
  return <div className="card p-4 max-w-xl space-y-3">
    <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={l.bhxh} onChange={(e) => set({ bhxh: e.target.checked })} /> Trừ BHXH phần người lao động</label>
    <Field label="Tỷ lệ BHXH trừ lương (%)"><input className="input" type="number" step="0.1" disabled={!l.bhxh} value={l.bhxhPct} onChange={(e) => set({ bhxhPct: +e.target.value })} /></Field>
    <Field label="Ngày công chuẩn / tháng"><input className="input" type="number" value={l.ngayCongChuan} onChange={(e) => set({ ngayCongChuan: +e.target.value })} /></Field>
    <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={l.coDinhTheoCong} onChange={(e) => set({ coDinhTheoCong: e.target.checked })} /> Lương cố định / lương cứng chia theo số công thực tế</label>
    <Note>Mặc định: không trừ BHXH (bật thì 10,5% trên “Mức lương đóng BHXH” của từng người), 26 công chuẩn, lương cố định tính theo công.</Note>
    <div className="flex justify-end"><button type="button" className="btn-primary btn-md" disabled={busy} onClick={() => void save()}>{busy ? 'Đang lưu…' : 'Lưu cấu hình'}</button></div>
  </div>
}
