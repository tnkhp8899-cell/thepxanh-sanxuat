// Tham số chung (giá trị mặc định lấy từ Excel xưởng – THAM_SO), định mức chi phí SX đ/kg theo nhóm, loại mạ, hoá đơn điện tử.
import { useEffect, useState } from 'react'
import { Coins, FileText, Hash, Layers, SlidersHorizontal } from 'lucide-react'
import Hub from '../../ui/Hub'
import { Field } from '../../ui/ops'
import { num } from '../../core/format'
import { sx } from '../../core/sx-api'
import { explainError, toast } from '../../ui/kit'
import { CrudTab, Live, monthNow } from '../_shared/crud'
import { LOAI_MA } from '../../../shared/sx-logic.js'
import { Note } from '../../ui/Note'

type Cfg = Record<string, any>
export default function ThamSoPage() {
  return <Hub base="/owner/tham-so" label="Tham số & hoá đơn" sections={[
    { k: 'chung', label: 'Tham số chung', icon: SlidersHorizontal, el: () => <ThamSo /> },
    { k: 'dinh-muc-cp', label: 'Định mức CP sản xuất', icon: Coins, el: () => <DinhMucCp /> },
    { k: 'loai-ma', label: 'Loại mạ dây', icon: Layers, el: () => <LoaiMa /> },
    { k: 'ma-so', label: 'Mã tự sinh', icon: Hash, el: () => <MaSo /> },
    { k: 'hoa-don', label: 'Hoá đơn điện tử', icon: FileText, el: () => <HoaDon /> },
  ]} />
}
function useK(k: string) {
  const [v, setV] = useState<Cfg | null>(null), [busy, setBusy] = useState(false)
  useEffect(() => { sx.getPath<Cfg>('cau-hinh').then((c) => setV(c[k])).catch((e) => toast(explainError(e), 'err')) }, [k])
  const save = async (x: Cfg) => { setBusy(true); try { setV((await sx.postPath<Cfg>('cau-hinh', { k, v: x }))[k]); toast('Đã lưu') } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) } }
  return { v, setV, save, busy }
}
const TS: [string, string][] = [['tonLeKg', 'Tồn kho lẻ (kg) – dưới mức này nhắc xuất hao hụt; dây lấy giá mua gần nhất'], ['thueGtgtGiaCong', 'Thuế GTGT gia công mặc định (%)'], ['hanTtKhach', 'Hạn thanh toán mặc định của khách (ngày)'], ['hanTtNcc', 'Hạn thanh toán mặc định cho NCC (ngày)'], ['thueTndn', 'Thuế suất TNDN (%)'], ['lechKgGiao', 'Lệch kg cân giao so với định mức cho phép (%)'], ['lechKgQuyCach', 'Ngưỡng lệch kg thực tế so với quy cách (%)'], ['congNoLe', 'Công nợ lẻ (đ) – dưới mức này nhắc thu/trả cho sạch'], ['bienLaiCao', 'Biên lãi cao (%)'], ['bienLaiThap', 'Biên lãi thấp (%)'], ['nccGiaCao', 'Cảnh báo NCC giá cao hơn (%)'], ['nccHutCan', 'Cảnh báo NCC hụt cân (%)'], ['khGanDat', 'Kế hoạch: gần đạt (%)'], ['khChiPhi', 'Kế hoạch chi phí: ngưỡng (%)'], ['giaDau', 'Giá dầu (đ/lít) – tự tính xăng dầu chuyến giao theo km × định mức xe; 0 = nhập tay']]
function ThamSo() {
  const { v, setV, save, busy } = useK('tham-so')
  if (!v) return <Live text="Đang tải…" />
  return <div className="card p-4 max-w-3xl">
    <Note>Giá trị mặc định lấy theo file Excel quản trị của xưởng (sheet THAM_SO). Sửa khi chính sách thay đổi.</Note>
    <div className="grid sm:grid-cols-2 gap-3">{TS.map(([k, l]) => <Field key={k} label={l}><input className="input" type="number" step="any" value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value === '' ? null : +e.target.value })} /></Field>)}
      <Field label="CSKH: cần chăm sóc / nguy cơ / ngừng mua (ngày)"><input className="input" value={(v.cskh ?? []).join(' / ')} onChange={(e) => setV({ ...v, cskh: e.target.value.split('/').map((x) => +x.trim() || 0) })} /></Field></div>
    <div className="flex justify-end mt-3"><button type="button" className="btn-primary btn-md" disabled={busy} onClick={() => void save(v)}>Lưu tham số</button></div>
  </div>
}
const MS: [string, string][] = [['nhanVien', 'Nhân viên'], ['khach', 'Khách hàng'], ['ncc', 'Nhà cung cấp'], ['may', 'Máy'], ['dauTu', 'Hạng mục đầu tư'], ['quy', 'Quỹ / tài khoản']]
/** Tiền tố mã danh mục do máy chủ tự cấp (NV0001…). Chứng từ đánh số theo tháng: DH2612-0001, LSX…, NTP/PX, PND/PXD, PT/PC, LO. */
function MaSo() {
  const { v, setV, save, busy } = useK('tham-so')
  if (!v) return <Live text="Đang tải…" />
  const ms = v.maSo ?? {}
  return <div className="card p-4 max-w-3xl">
    <Note>Mã do hệ thống tự cấp theo thứ tự trong công ty (vd NV0001, NV0002…), không cần gõ tay; nhập Excel cũng tự cấp. Chỉ quản trị sửa được mã đã cấp, mọi lần sửa ghi nhật ký. Đổi tiền tố chỉ áp cho mã cấp sau.</Note>
    <div className="grid sm:grid-cols-3 gap-3">{MS.map(([k, l]) => <Field key={k} label={l}><input className="input" maxLength={8} value={ms[k] ?? ''} onChange={(e) => setV({ ...v, maSo: { ...ms, [k]: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') } })} /></Field>)}</div>
    <Note>Số chứng từ: đơn DH, lệnh LSX, nhập/xuất thành phẩm NTP/PX, kho dây PND/PXD/PDC, thu/chi PT/PC, lô nhập khẩu LO – kèm năm tháng (vd DH2612-0001).</Note>
    <div className="flex justify-end mt-3"><button type="button" className="btn-primary btn-md" disabled={busy} onClick={() => void save(v)}>Lưu tiền tố</button></div>
  </div>
}
function LoaiMa() {
  const { v, setV, save, busy } = useK('tham-so')
  if (!v) return <Live text="Đang tải…" />
  const lm = v.loaiMa ?? {}, set = (m: string, k: string, x: number) => setV({ ...v, loaiMa: { ...lm, [m]: { ...lm[m], [k]: x } } })
  return <div className="card p-4 max-w-3xl">
    <Note>Kho dây tính giá theo loại mạ. Giá dự phòng chỉ dùng khi chưa có phiếu nhập; hệ số kg: bọc nhựa nặng hơn (kg SP = kg quy cách × hệ số).</Note>
    <table className="w-full text-[13.5px]"><thead><tr className="text-left text-muted"><th className="py-1">Mã</th><th>Loại mạ</th><th>Giá dự phòng (đ/kg)</th><th>Hệ số kg</th></tr></thead>
      <tbody>{Object.keys(LOAI_MA).map((m) => <tr key={m} className="border-t border-line"><td className="py-1.5 font-semibold">{m}</td><td>{LOAI_MA[m]}</td>
        <td><input className="input !w-36" type="number" value={lm[m]?.giaDuPhong ?? ''} onChange={(e) => set(m, 'giaDuPhong', +e.target.value)} /></td>
        <td><input className="input !w-24" type="number" step="0.01" value={lm[m]?.heSo ?? 1} onChange={(e) => set(m, 'heSo', +e.target.value)} /></td></tr>)}</tbody></table>
    <div className="flex justify-end mt-3"><button type="button" className="btn-primary btn-md" disabled={busy} onClick={() => void save(v)}>Lưu</button></div>
  </div>
}
function DinhMucCp() {
  return <CrudTab table="dinh-muc-cp" title="Định mức chi phí" addLabel="Thêm định mức" defaults={{ tu_thang: monthNow() }}
    note="Giá vốn hằng ngày = dây (giá BQ loại mạ) × (1 + hao hụt) + định mức đ/kg thành phẩm theo nhóm. Dòng không ghi nhóm = áp cho rọ/thảm và nhóm chưa khai (Excel: 2.200 đ/kg). Lương + điện thực tế cuối tháng − định mức → dòng chênh lệch trong lãi lỗ."
    cols={[{ h: 'Từ tháng', r: (r) => r.tu_thang }, { h: 'Nhóm SP', r: (r) => r.nhom_sp || 'Rọ / thảm / mặc định' }, { h: 'Lương', num: true, r: (r) => num(r.luong_dkg) }, { h: 'Điện', num: true, r: (r) => num(r.dien_dkg) }, { h: 'Tem + dầu', num: true, r: (r) => num(r.khac_dkg ?? 0) }, { h: 'Tổng đ/kg', num: true, r: (r) => <b>{num((r.luong_dkg || 0) + (r.dien_dkg || 0) + (r.khac_dkg || 0))}</b> }]}
    fields={[{ k: 'tu_thang', label: 'Áp dụng từ tháng', type: 'month', req: true }, { k: 'nhom_sp', label: 'Nhóm sản phẩm', hint: 'vd Lưới B40 – để trống = mặc định' }, { k: 'luong_dkg', label: 'Lương thợ (đ/kg)', type: 'number' }, { k: 'dien_dkg', label: 'Điện (đ/kg)', type: 'number' }, { k: 'khac_dkg', label: 'Tem + dầu (đ/kg)', type: 'number' }]} />
}
const HD: [string, string][] = [['nhaCungCap', 'Nhà cung cấp hoá đơn điện tử'], ['mst', 'Mã số thuế bên bán'], ['mauSo', 'Mẫu số'], ['kyHieu', 'Ký hiệu'], ['email', 'Email nhận thông báo']]
function HoaDon() {
  const { v, setV, save, busy } = useK('hoa-don')
  if (!v) return <Live text="Đang tải…" />
  return <div className="card p-4 max-w-xl space-y-3">
    <Note>Chưa chốt phần mềm hoá đơn — điền khi có. Tài khoản/mật khẩu kết nối KHÔNG nhập ở đây (sẽ lưu riêng trên máy chủ khi kết nối).</Note>
    {HD.map(([k, l]) => <Field key={k} label={l}><input className="input" value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>)}
    <div className="grid sm:grid-cols-3 gap-2">
      <Field label="Thuế suất VAT thường dùng"><select className="input" value={v.thueSuat ?? '10%'} onChange={(e) => setV({ ...v, thueSuat: e.target.value })}>{['10%', '8%', '5%', '0%', 'KCT'].map((x) => <option key={x}>{x}</option>)}</select></Field>
      <Field label="Kỳ kê khai VAT"><select className="input" value={v.kyKeKhai ?? 'thang'} onChange={(e) => setV({ ...v, kyKeKhai: e.target.value })}><option value="thang">Tháng</option><option value="quy">Quý</option></select></Field>
      <Field label="Phần mềm kế toán"><select className="input" value={v.phanMem ?? 'misa'} onChange={(e) => setV({ ...v, phanMem: e.target.value })}><option value="misa">MISA</option><option value="fast">Fast</option><option value="day-du">Khác (đủ cột)</option></select></Field>
    </div>
    <Field label="Ghi chú"><textarea className="input" rows={3} value={v.ghiChu ?? ''} onChange={(e) => setV({ ...v, ghiChu: e.target.value })} /></Field>
    <div className="flex justify-end"><button type="button" className="btn-primary btn-md" disabled={busy} onClick={() => void save(v)}>Lưu</button></div>
  </div>
}
