// Các công ty (chỉ chủ): thêm công ty, sửa tên / MST / địa chỉ, ẩn công ty; người dùng từ công ty khác làm ở công ty đang mở.
// Mỗi công ty có hạng mục, nhân viên, quỹ, kho, sổ sách riêng — máy chủ lọc theo công ty của phiên (server/cong-ty.js).
import { useEffect, useState } from 'react'
import { ArrowRight, Building2, EyeOff, Plus, Save, UserPlus, UserX } from 'lucide-react'
import { call } from '../../core/api'
import { chonCongTy, dsCongTy, type CongTy } from '../../core/cong-ty'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { toast, explainError } from '../../ui/kit'
import { MANG_OPTS } from '../../core/mang'
import { Live, type Row } from '../_shared/crud'

const ROLE = [['manager', 'Quản lý'], ['accountant', 'Kế toán'], ['dispatcher', 'Điều hành / quản đốc'], ['owner', 'Chủ (toàn quyền)']]
export default function CongTyPage() {
  const [ds, setDs] = useState<CongTy[]>([]), [cur, setCur] = useState(''), [goc, setGoc] = useState(''), [moi, setMoi] = useState({ ten: '', mst: '', dia_chi: '' }), [sua, setSua] = useState<Record<string, CongTy>>({})
  const [tv, setTv] = useState<Row[]>([]), [them, setThem] = useState({ phone: '', role: 'manager', mang: [] as string[] })
  const tai = () => dsCongTy().then((r) => { setDs(r.items); setCur(r.hien_tai); setGoc(r.goc) }).catch((e) => toast(explainError(e), 'err'))
  const taiTv = (id: string) => call<{ items: Row[] }>('GET', `/cong-ty/${id}/thanh-vien`).then((r) => setTv(r.items)).catch(() => setTv([]))
  useEffect(() => { void tai() }, [])
  useEffect(() => { if (cur) void taiTv(cur) }, [cur])
  const go = async (f: () => Promise<unknown>, msg: string) => { try { await f(); toast(msg); await tai(); if (cur) await taiTv(cur) } catch (e) { toast(explainError(e), 'err') } }
  const tenCur = ds.find((c) => c.id === cur)?.ten ?? ''
  return <div className="py-2">
    <Live text="Mỗi công ty sổ sách riêng (hạng mục, nhân viên, quỹ, kho, đơn, công nợ). Chọn công ty đang làm việc ở đầu trang; Tổng quan có bảng hợp nhất mọi công ty." />
    <section className="card p-3 mb-3"><h3 className="font-semibold mb-2 flex items-center gap-1.5"><Building2 className="w-4 h-4 text-primary" />Các công ty của bạn</h3>
      <DataTable rows={ds.map((c) => ({ ...c, id: c.id }) as unknown as Row)} cols={[
        { h: 'Tên công ty', r: (r) => <input className="input" aria-label="Tên công ty" value={(sua[r.id] ?? r).ten ?? ''} onChange={(e) => setSua((o) => ({ ...o, [r.id]: { ...(o[r.id] ?? (r as unknown as CongTy)), ten: e.target.value } }))} /> },
        { h: 'MST', r: (r) => <input className="input !w-36" aria-label="Mã số thuế" value={(sua[r.id] ?? r).mst ?? ''} onChange={(e) => setSua((o) => ({ ...o, [r.id]: { ...(o[r.id] ?? (r as unknown as CongTy)), mst: e.target.value } }))} /> },
        { h: 'Địa chỉ', r: (r) => <input className="input" aria-label="Địa chỉ" value={(sua[r.id] ?? r).dia_chi ?? ''} onChange={(e) => setSua((o) => ({ ...o, [r.id]: { ...(o[r.id] ?? (r as unknown as CongTy)), dia_chi: e.target.value } }))} /> },
        { h: '', r: (r) => <span className="flex gap-1 justify-end">
          {sua[r.id] && <button type="button" className="btn-primary btn-sm" onClick={() => go(() => call('PATCH', '/cong-ty/' + r.id, sua[r.id]).then(() => setSua((o) => { const n = { ...o }; delete n[r.id]; return n })), 'Đã lưu')}><Save className="w-4 h-4" />Lưu</button>}
          {r.id === cur ? <span className="pill pill-info">đang mở</span> : <button type="button" className="btn-ghost btn-sm" onClick={() => chonCongTy(r.id).catch((e) => toast(explainError(e), 'err'))}>Mở<ArrowRight className="w-4 h-4" /></button>}
          {r.id !== goc && r.id !== cur && <button type="button" className="icon-btn" aria-label="Ẩn công ty" title="Ẩn (không xoá dữ liệu)" onClick={() => confirm(`Ẩn công ty ${r.ten}? Dữ liệu vẫn giữ nguyên.`) && go(() => call('DELETE', '/cong-ty/' + r.id), 'Đã ẩn')}><EyeOff className="w-4 h-4" /></button>}</span> }]} />
      <p className="text-[12px] text-muted mt-1">Logo, ngân hàng, người ký… của từng công ty: mở công ty đó rồi vào Cài đặt chung › Thông tin công ty.</p>
      <div className="grid sm:grid-cols-4 gap-2 mt-3 items-end">
        <Field label="Tên công ty mới *"><input className="input" value={moi.ten} onChange={(e) => setMoi({ ...moi, ten: e.target.value })} /></Field>
        <Field label="MST"><input className="input" value={moi.mst} onChange={(e) => setMoi({ ...moi, mst: e.target.value })} /></Field>
        <Field label="Địa chỉ"><input className="input" value={moi.dia_chi} onChange={(e) => setMoi({ ...moi, dia_chi: e.target.value })} /></Field>
        <button type="button" className="btn-primary btn-md" onClick={() => moi.ten.trim() ? go(() => call('POST', '/cong-ty', moi).then(() => setMoi({ ten: '', mst: '', dia_chi: '' })), 'Đã thêm công ty') : toast('Nhập tên công ty', 'err')}><Plus className="w-4 h-4" />Thêm công ty</button>
      </div></section>
    <section className="card p-3 mb-3"><h3 className="font-semibold mb-1 flex items-center gap-1.5"><UserPlus className="w-4 h-4 text-primary" />Người từ công ty khác làm ở “{tenCur}”</h3>
      <p className="text-[12.5px] text-muted mb-2">Ví dụ kế toán chung cho nhiều công ty. Tài khoản phải thuộc một công ty của bạn. Nhân viên của chính công ty này phân quyền ở Cài đặt chung › Phân quyền.</p>
      <DataTable rows={tv.map((r) => ({ ...r, id: r.user_id }) as Row)} empty="Chưa có ai từ công ty khác." cols={[{ h: 'Họ tên', r: (r) => r.name }, { h: 'Tài khoản', r: (r) => r.phone }, { h: 'Công ty gốc', r: (r) => r.cong_ty_goc }, { h: 'Quyền', r: (r) => ROLE.find((x) => x[0] === r.role)?.[1] ?? r.role }, { h: 'Hạng mục', r: (r) => (r.mang ? JSON.parse(r.mang).join(', ') : 'Tất cả') }, { h: 'Trạng thái', r: (r) => (r.active ? 'Đang dùng' : 'Đã bỏ') },
        { h: '', r: (r) => (r.active ? <button type="button" className="btn-ghost btn-sm" onClick={() => go(() => call('DELETE', `/cong-ty/${cur}/thanh-vien/${r.user_id}`), 'Đã bỏ quyền')}><UserX className="w-4 h-4" />Bỏ</button> : null) }]} />
      <Toolbar><Field label="SĐT / tên đăng nhập"><input className="input" value={them.phone} onChange={(e) => setThem({ ...them, phone: e.target.value })} /></Field>
        <Field label="Quyền"><select className="input" value={them.role} onChange={(e) => setThem({ ...them, role: e.target.value })}>{ROLE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <fieldset className="flex flex-wrap gap-3 items-center"><legend className="text-[12.5px] text-muted">Hạng mục (trống = tất cả)</legend>{MANG_OPTS.map((m) => <label key={m.v} className="flex items-center gap-1.5 min-h-11"><input type="checkbox" className="w-5 h-5" checked={them.mang.includes(m.v)} onChange={(e) => setThem({ ...them, mang: e.target.checked ? [...them.mang, m.v] : them.mang.filter((x) => x !== m.v) })} />{m.l}</label>)}</fieldset>
        <button type="button" className="btn-primary btn-md" onClick={() => go(() => call('POST', `/cong-ty/${cur}/thanh-vien`, them).then(() => setThem({ phone: '', role: 'manager', mang: [] })), 'Đã thêm')}><UserPlus className="w-4 h-4" />Thêm vào công ty</button></Toolbar></section>
  </div>
}
