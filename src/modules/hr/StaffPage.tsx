// NHÂN VIÊN: một danh sách chung cho cả công ty – lái xe (bảng drivers) + phụ xe, kế toán, điều vận, kinh doanh… (bảng staff).
// Thêm / sửa ngay tại đây; lái xe vẫn dùng chung hồ sơ với mục Lái xe (tài khoản app, giao xe sửa ở trang lái xe).
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Pencil, Plus, Trash2, UsersRound } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, Empty, ExportBtn, exportXlsx, Field, Select, Toolbar } from '../../ui/ops'
import { Sheet, toast } from '../../ui/kit'
import BankPicker from '../../ui/BankPicker'
import { can } from '../../core/perm'
import { add, patch, remove } from '../../core/crud'
import { phoneOk } from '../../core/store'
import { num, viDate } from '../../core/format'
import { bankName } from '../../core/vietqr'
import type { Driver, Staff, StaffRole } from '../../core/types'
import { Note } from '../hubs/ui'

export const STAFF_ROLE: Record<StaffRole | 'lai-xe', string> = { 'lai-xe': 'Lái xe', 'phu-xe': 'Phụ xe', 'ke-toan': 'Kế toán', 'dieu-van': 'Điều vận', 'kinh-doanh': 'Kinh doanh', 'thu-quy': 'Thủ quỹ', 'quan-ly': 'Quản lý', kho: 'Kho / bãi', khac: 'Khác' }
type R = StaffRole | 'lai-xe'
interface Row { id: string; src: 'drivers' | 'staff'; name: string; role: R; phone: string; idNumber: string; licenseClass: string; licenseDue: string; bankBin: string; bankAccount: string; bankHolder: string; baseSalary: number; startDate: string; note: string; active: boolean }
const fromDriver = (d: Driver): Row => ({ id: d.id, src: 'drivers', name: d.name, role: 'lai-xe', phone: d.phone || '', idNumber: d.idNumber || '', licenseClass: d.licenseClass || '', licenseDue: d.licenseDue || '', bankBin: d.bankBin || '', bankAccount: d.bankAccount || '', bankHolder: d.bankHolder || '', baseSalary: d.baseSalary || 0, startDate: d.startDate || '', note: '', active: true })
const fromStaff = (x: Staff): Row => ({ id: x.id, src: 'staff', name: x.name, role: x.role, phone: x.phone || '', idNumber: x.idNumber || '', licenseClass: x.licenseClass || '', licenseDue: x.licenseDue || '', bankBin: x.bankBin || '', bankAccount: x.bankAccount || '', bankHolder: x.bankHolder || '', baseSalary: x.baseSalary || 0, startDate: x.startDate || '', note: x.note || '', active: x.active !== false })
const mask = (a: string) => (a ? '•••' + a.slice(-4) : '')

export default function StaffPage() {
  const { s, user } = useOwnerCtx(), nav = useNavigate(), edit = can(s.tenant, user, 'a:payroll') || can(s.tenant, user, 'a:catalog')
  const [q, setQ] = useState(''), [role, setRole] = useState(''), [form, setForm] = useState<Row | 'new' | null>(null)
  const rows = useMemo(() => [...s.drivers.map(fromDriver), ...s.staff.map(fromStaff)].sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name, 'vi') : a.role === 'lai-xe' ? -1 : b.role === 'lai-xe' ? 1 : STAFF_ROLE[a.role].localeCompare(STAFF_ROLE[b.role], 'vi'))), [s.drivers, s.staff])
  const k = q.trim().toLowerCase(), list = rows.filter((r) => (!role || r.role === role) && (!k || `${r.name} ${r.phone} ${r.idNumber}`.toLowerCase().includes(k)))
  const cnt = (r: R) => rows.filter((x) => x.role === r).length
  const xlsx = () => void exportXlsx('Nhan-vien', [{ name: 'Nhân viên', rows: [['Họ tên', 'Vai trò', 'SĐT', 'CCCD', 'Hạng bằng', 'Hạn bằng', 'Ngân hàng', 'Số TK', 'Chủ TK', 'Lương cơ bản', 'Ngày vào làm', 'Ghi chú'], ...list.map((r) => [r.name, STAFF_ROLE[r.role], r.phone, r.idNumber, r.licenseClass, r.licenseDue, r.bankBin ? bankName(r.bankBin) : '', r.bankAccount, r.bankHolder, r.baseSalary || '', r.startDate, r.note])] }])
  return (
    <div className="space-y-3">
      <Toolbar>
        <Field label="Tìm"><input className="input !w-[220px]" placeholder="Tên, SĐT, CCCD" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Select label="Vai trò" value={role} on={setRole} all="Tất cả vai trò" opts={(Object.keys(STAFF_ROLE) as R[]).filter((r) => cnt(r)).map((r) => ({ v: r, l: `${STAFF_ROLE[r]} (${cnt(r)})` }))} />
        <div className="ml-auto flex gap-2"><ExportBtn onClick={xlsx} />{edit && <button type="button" className="btn-primary btn-md" onClick={() => setForm('new')}><Plus className="w-4 h-4" />Thêm nhân viên</button>}</div>
      </Toolbar>
      {rows.length ? <DataTable rows={list} empty="Không có nhân viên khớp bộ lọc" onRow={(r) => (edit ? setForm(r) : r.src === 'drivers' && nav(`/owner/lai-xe/${r.id}`))} cols={[
        { h: 'Họ tên', r: (r) => <b className={r.active ? '' : 'text-muted line-through'}>{r.name}</b> },
        { h: 'Vai trò', r: (r) => <span className={`pill ${r.role === 'lai-xe' ? 'pill-info' : 'pill-mute'}`}>{STAFF_ROLE[r.role]}</span> },
        { h: 'SĐT', r: (r) => r.phone || <span className="text-muted">Chưa có</span> },
        { h: 'CCCD', r: (r) => r.idNumber || '—' },
        { h: 'Bằng lái', r: (r) => r.licenseClass ? `${r.licenseClass}${r.licenseDue ? ' · hạn ' + viDate(r.licenseDue) : ''}` : '—' },
        { h: 'Ngân hàng', r: (r) => r.bankAccount ? `${bankName(r.bankBin)} ${mask(r.bankAccount)}` : '—' },
        { h: 'Lương cơ bản', num: true, r: (r) => r.baseSalary ? num(r.baseSalary) : '—' },
        { h: 'Ghi chú', r: (r) => <span className="text-muted">{r.note}</span> },
        { h: '', r: (r) => edit ? <button type="button" className="icon-btn" aria-label={`Sửa ${r.name}`} onClick={(e) => { e.stopPropagation(); setForm(r) }}><Pencil className="w-4 h-4" /></button> : null },
      ]} /> : <Empty icon={UsersRound} title="Chưa có nhân viên" desc="Bấm “Thêm nhân viên” để nhập lái xe, phụ xe, kế toán, điều vận…" />}
      <Note>Lái xe dùng chung hồ sơ với mục Lái xe (tài khoản app, xe được giao sửa ở trang từng lái xe). Số tài khoản ngân hàng luôn hiện dạng che.</Note>
      {form && <StaffForm r={form === 'new' ? null : form} onClose={() => setForm(null)} />}
    </div>
  )
}

function StaffForm({ r, onClose }: { r: Row | null; onClose: () => void }) {
  const { s } = useOwnerCtx(), nav = useNavigate()
  const [f, setF] = useState<Row>(r ?? { id: '', src: 'staff', name: '', role: 'phu-xe', phone: '', idNumber: '', licenseClass: '', licenseDue: '', bankBin: '', bankAccount: '', bankHolder: '', baseSalary: 0, startDate: '', note: '', active: true })
  const set = (p: Partial<Row>) => setF({ ...f, ...p })
  const T = (key: 'name' | 'phone' | 'idNumber' | 'licenseClass' | 'bankAccount' | 'bankHolder' | 'note', l: string, ph = '') => <Field label={l}><input className="input" value={f[key]} placeholder={ph} inputMode={key === 'phone' || key === 'idNumber' || key === 'bankAccount' ? 'numeric' : undefined} onChange={(e) => set({ [key]: e.target.value } as Partial<Row>)} /></Field>
  const D = (key: 'licenseDue' | 'startDate', l: string) => <Field label={l}><input type="date" className="input" value={f[key]} onChange={(e) => set({ [key]: e.target.value } as Partial<Row>)} /></Field>
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const name = f.name.trim(), phone = f.phone.replace(/\D/g, '')
    if (!name) return toast('Nhập họ tên', 'err')
    if (phone && !phoneOk(phone)) return toast('Số điện thoại phải có 10 số, bắt đầu bằng 0', 'err')
    const common = { name, phone, idNumber: f.idNumber.trim() || undefined, licenseClass: f.licenseClass.trim(), licenseDue: f.licenseDue, bankBin: f.bankBin || undefined, bankAccount: f.bankAccount.replace(/\s/g, '') || undefined, bankHolder: f.bankHolder.trim().toUpperCase() || undefined, baseSalary: f.baseSalary || undefined, startDate: f.startDate || undefined }
    const toDriver = f.role === 'lai-xe'
    if (r && r.src === 'drivers' && !toDriver) return toast('Lái xe đổi sang vai trò khác: xoá ở mục Lái xe rồi thêm lại', 'err')
    if (r && r.src === 'staff' && toDriver) return toast('Muốn chuyển thành lái xe: thêm mới với vai trò Lái xe', 'err')
    if (toDriver) { if (r) patch('drivers', r.id, common); else add('drivers', s.tenant.id, { ...common, avatarColor: '#1d6ff2' } as never) }
    else { const rec = { ...common, role: f.role as StaffRole, note: f.note.trim() || undefined, active: f.active }; if (r) patch('staff', r.id, rec); else add('staff', s.tenant.id, rec as never) }
    toast(r ? 'Đã lưu' : 'Đã thêm nhân viên'); onClose()
  }
  const del = () => { if (!r || r.src !== 'staff') return; if (!confirm(`Xoá nhân viên ${r.name}?`)) return; remove('staff', r.id); toast('Đã xoá'); onClose() }
  return (
    <Sheet open onClose={onClose} title={r ? `Sửa: ${r.name}` : 'Thêm nhân viên'}>
      <form onSubmit={save} className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2 [&>*]:min-w-0">
        {T('name', 'Họ tên')}
        <Field label="Vai trò"><select className="input" value={f.role} onChange={(e) => set({ role: e.target.value as R })}>{(Object.keys(STAFF_ROLE) as R[]).map((k) => <option key={k} value={k}>{STAFF_ROLE[k]}</option>)}</select></Field>
        {T('phone', 'Số điện thoại', 'Để trống nếu chưa có')}{T('idNumber', 'CCCD')}
        {T('licenseClass', 'Hạng bằng lái', 'VD: FC')}{D('licenseDue', 'Hạn bằng lái')}
        <Field label="Lương cơ bản (đ/tháng)"><input className="input" inputMode="numeric" value={f.baseSalary ? num(f.baseSalary) : ''} onChange={(e) => set({ baseSalary: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></Field>
        {D('startDate', 'Ngày vào làm')}
        <div className="sm:col-span-2"><span className="field">Ngân hàng nhận lương</span><BankPicker value={f.bankBin} onChange={(bin) => set({ bankBin: bin })} /></div>
        {T('bankAccount', 'Số tài khoản')}{T('bankHolder', 'Chủ tài khoản')}
        {f.role !== 'lai-xe' && <div className="sm:col-span-2">{T('note', 'Ghi chú')}</div>}
        {f.role !== 'lai-xe' && r && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={!f.active} onChange={(e) => set({ active: !e.target.checked })} />Đã nghỉ việc</label>}
        <div className="sm:col-span-2 flex flex-wrap gap-2 justify-end pt-1">
          {r?.src === 'drivers' && <button type="button" className="btn-ghost btn-md mr-auto" onClick={() => nav(`/owner/lai-xe/${r.id}`)}>Mở hồ sơ lái xe</button>}
          {r?.src === 'staff' && <button type="button" className="btn-danger btn-md mr-auto" onClick={del}><Trash2 className="w-4 h-4" />Xoá</button>}
          <button type="button" className="btn-ghost btn-md" onClick={onClose}>Huỷ</button><button className="btn-primary btn-md">{r ? 'Lưu' : 'Thêm'}</button>
        </div>
      </form>
    </Sheet>
  )
}
