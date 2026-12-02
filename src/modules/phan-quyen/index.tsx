// Phân quyền (chỉ chủ): vai trò mẫu + tự tạo, ma trận tick theo từng mục × Xem/Thêm/Sửa/Xoá/Duyệt, quyền đặc biệt,
// phạm vi HẠNG MỤC (Rọ đá / Nhập khẩu / Sale) của vai trò và của từng người; gán vai trò; nhập tài khoản hàng loạt.
import { useEffect, useMemo, useState } from 'react'
import { Plus, Save, ShieldCheck, Users, Upload } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { toast, explainError } from '../../ui/kit'
import { call } from '../../core/api'
import { sx } from '../../core/sx-api'
import { napQuyen } from '../../core/quyen'
import { Loader, refreshAll, useSx, type Row } from '../_shared/crud'
import NhapTaiKhoan from './NhapTaiKhoan'
import { Note } from '../../ui/Note'

type Vt = Row & { ma: string; ten: string; co_so: string; mau: number; mang?: string | null; quyen: { m: Record<string, string>; d: string[] } }
const CO_SO: Record<string, string> = { manager: 'Quản lý (web)', accountant: 'Văn phòng (web)', dispatcher: 'Điều hành (web)', driver: 'Công nhân (app /nv)' }
const ds = (v?: string | null): string[] => { try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : [] } catch { return [] } }
export const usePq = () => useSx<Row>('phan-quyen')
export default function PhanQuyenPage() {
  return <Hub base="/owner/phan-quyen" label="Phân quyền" sections={[
    { k: 'vai-tro', label: 'Vai trò & ma trận quyền', icon: ShieldCheck, el: () => <VaiTro /> },
    { k: 'gan', label: 'Gán vai trò & hạng mục', icon: Users, el: () => <Gan /> },
    { k: 'nhap', label: 'Nhập tài khoản hàng loạt', icon: Upload, el: () => <NhapTaiKhoan /> },
  ]} />
}
function MangChon({ all, v, on }: { all: { id: string; ten: string }[]; v: string[]; on: (v: string[]) => void }) {
  return <span className="flex flex-wrap gap-3">{all.map((m) => <label key={m.id} className="flex items-center gap-1.5 min-h-11"><input type="checkbox" className="w-5 h-5" checked={v.includes(m.id)} onChange={(e) => on(e.target.checked ? [...v, m.id] : v.filter((x) => x !== m.id))} />{m.ten}</label>)}<span className="text-[12px] text-muted self-center">Không tick = mọi hạng mục</span></span>
}
function VaiTro() {
  const { data, loading, err, reload } = usePq(), vts = (data?.vai_tro ?? []) as Vt[]
  const [sel, setSel] = useState(''), cur = vts.find((v) => v.id === sel) ?? vts[0]
  const [m, setM] = useState<Record<string, string>>({}), [d, setD] = useState<string[]>([]), [mg, setMg] = useState<string[]>([]), [coSo, setCoSo] = useState('accountant'), [busy, setBusy] = useState(false)
  useEffect(() => { if (cur) { setM({ ...cur.quyen.m }); setD([...cur.quyen.d]); setMg(ds(cur.mang)); setCoSo(cur.co_so) } }, [cur?.id, cur?.updated_at]) // eslint-disable-line react-hooks/exhaustive-deps
  const muc = (data?.muc ?? []) as [string, string, string, string][], hd = (data?.hanh_dong ?? []) as [string, string][], dac = (data?.dac_biet ?? []) as [string, string][]
  const nhom = useMemo(() => [...new Set(muc.map((x) => x[2]))], [muc])
  const tick = (k: string, a: string) => setM((o) => { const s = new Set((o[k] || '').split('')); if (s.has(a)) s.delete(a); else s.add(a); if (a !== 'x' && s.has(a)) s.add('x'); return { ...o, [k]: [...s].join('') } })
  const luu = async () => { if (!cur) return; setBusy(true); try { await sx.patch('phan-quyen/vai-tro', cur.id, { quyen: { m, d }, mang: mg, co_so: coSo }); toast('Đã lưu vai trò – có hiệu lực ngay'); refreshAll(); void napQuyen(true) } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) } }
  const moi = async () => { const ten = prompt('Tên vai trò mới (vd: Bảo vệ, Lái xe)')?.trim(); if (!ten) return; try { const r = await sx.create<Vt>('phan-quyen/vai-tro', { ten, co_so: 'accountant' }); refreshAll(); setSel(r.item.id) } catch (e) { toast(explainError(e), 'err') } }
  const xoa = async () => { if (!cur || !confirm(`Xoá vai trò ${cur.ten}?`)) return; try { await sx.remove('phan-quyen/vai-tro', cur.id); toast('Đã xoá'); setSel(''); refreshAll() } catch (e) { toast(explainError(e), 'err') } }
  return <Loader loading={loading} err={err} reload={reload}>
    <Toolbar><Field label="Vai trò"><select className="input" value={cur?.id ?? ''} onChange={(e) => setSel(e.target.value)}>{vts.map((v) => <option key={v.id} value={v.id}>{v.ten}{v.mau ? ' (mẫu)' : ''}</option>)}</select></Field>
      <Field label="Kiểu đăng nhập"><select className="input" value={coSo} onChange={(e) => setCoSo(e.target.value)}>{Object.entries(CO_SO).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      <button type="button" className="btn-ghost btn-md" onClick={moi}><Plus className="w-4 h-4" />Vai trò mới</button>
      {cur && !cur.mau && <button type="button" className="btn-ghost btn-md text-[#d9262c]" onClick={xoa}>Xoá vai trò</button>}
      <button type="button" disabled={busy} className="btn-primary btn-md ml-auto" onClick={luu}><Save className="w-4 h-4" />Lưu</button></Toolbar>
    <div className="card p-3 mb-3"><b className="block mb-1 text-[13.5px]">Phạm vi hạng mục của vai trò</b><MangChon all={data?.mang ?? []} v={mg} on={setMg} /></div>
    <div className="tbl-wrap card !p-0 overflow-auto max-h-[62vh]"><table className="tbl"><thead><tr><th className="sc text-left">Mục / module</th>{hd.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
      <tbody>{nhom.map((g) => [<tr key={g} className="hl"><td className="sc strong" colSpan={hd.length + 1}>{g}</td></tr>,
        ...muc.filter((x) => x[2] === g).map(([k, ten, , co]) => <tr key={k}><td className="sc">{ten}</td>{hd.map(([a, l]) => <td key={a} className="text-center !py-0">{co.includes(a) ? <label className="inline-grid place-items-center w-11 h-11 cursor-pointer"><input type="checkbox" className="w-5 h-5" aria-label={`${ten} – ${l}`} checked={(m[k] || '').includes(a)} onChange={() => tick(k, a)} /></label> : <span className="text-muted">–</span>}</td>)}</tr>)])}</tbody></table></div>
    <div className="card p-3 mt-3"><b className="block mb-1 text-[13.5px]">Quyền đặc biệt</b><div className="flex flex-wrap gap-x-5">{dac.map(([k, l]) => <label key={k} className="flex items-center gap-2 min-h-11"><input type="checkbox" className="w-5 h-5" checked={d.includes(k)} onChange={(e) => setD(e.target.checked ? [...d, k] : d.filter((x) => x !== k))} />{l}</label>)}</div></div>
    <Note>Chủ công ty luôn đủ quyền và thấy mọi hạng mục. Menu tự ẩn mục không có quyền; máy chủ chặn ở mọi API.</Note>
  </Loader>
}
function Gan() {
  const { data, loading, err, reload } = usePq(), vts = (data?.vai_tro ?? []) as Vt[], us = ((data?.users ?? []) as Row[]).filter((u) => u.role !== 'owner')
  const [cur, setCur] = useState<Row | null>(null), [vid, setVid] = useState(''), [mg, setMg] = useState<string[]>([])
  const mo = (u: Row) => { setCur(u); setVid(u.vai_tro_id ?? ''); setMg(ds(u.mang)) }
  const luu = async () => { try { await sx.postPath('phan-quyen/gan', { user_id: cur!.id, vai_tro_id: vid, mang: mg }); toast('Đã gán'); setCur(null); refreshAll() } catch (e) { toast(explainError(e), 'err') } }
  const datLai = async (u: Row) => { if (!confirm(`Đặt lại mật khẩu cho ${u.name}? Họ phải đổi mật khẩu ở lần đăng nhập tới.`)) return; const pw = matKhauNgauNhien(); try { await call('POST', '/tai-khoan/dat-lai', { user_id: u.id, key: await keyCua(u.phone, pw) }); prompt(`Mật khẩu tạm của ${u.name} (chỉ hiện 1 lần, báo trực tiếp cho họ):`, pw) } catch (e) { toast(explainError(e), 'err') } }
  return <Loader loading={loading} err={err} reload={reload}>
    <DataTable rows={us} empty="Chưa có tài khoản nhân viên – dùng tab Nhập tài khoản hàng loạt." cols={[
      { h: 'Tên', r: (u) => <b>{u.name}</b> }, { h: 'SĐT', r: (u) => u.phone }, { h: 'Nhân viên', r: (u) => u.nv_ma ? `${u.nv_ma} – ${u.nv_ten}` : '—' },
      { h: 'Vai trò', r: (u) => vts.find((v) => v.id === u.vai_tro_id)?.ten ?? `(theo kiểu: ${CO_SO[u.role] ?? u.role})` },
      { h: 'Hạng mục', r: (u) => { const a = ds(u.mang); return a.length ? a.map((x) => (data?.mang ?? []).find((m: Row) => m.id === x)?.ten ?? x).join(', ') : 'Theo vai trò' } },
      { h: '', r: (u) => <span className="flex gap-1"><button type="button" className="btn-ghost btn-sm" onClick={() => mo(u)}>Gán</button><button type="button" className="btn-ghost btn-sm" onClick={() => datLai(u)}>Đặt lại MK</button></span> }]} />
    {cur && <div className="card p-3 mt-3"><b>Gán cho {cur.name}</b>
      <div className="grid sm:grid-cols-2 gap-3 mt-2"><Field label="Vai trò"><select className="input" value={vid} onChange={(e) => setVid(e.target.value)}><option value="">— chọn —</option>{vts.map((v) => <option key={v.id} value={v.id}>{v.ten}</option>)}</select></Field>
        <Field label="Hạng mục riêng của người này"><MangChon all={data?.mang ?? []} v={mg} on={setMg} /></Field></div>
      <div className="flex justify-end gap-2 mt-3"><button type="button" className="btn-ghost btn-md" onClick={() => setCur(null)}>Huỷ</button><button type="button" disabled={!vid} className="btn-primary btn-md" onClick={luu}>Lưu</button></div></div>}
  </Loader>
}
export const matKhauNgauNhien = () => { const c = 'abcdefghjkmnpqrstuvwxyz23456789', a = crypto.getRandomValues(new Uint8Array(10)); return Array.from(a, (x) => c[x % c.length]).join('') }
export const keyCua = async (phone: string, pw: string) => (await import('../../core/auth')).clientKey(phone, pw)
