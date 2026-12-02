// LÁI XE: tổng quan đội lái + danh sách + thêm/sửa lái xe trong MỘT form (giao xe, vai trò, tài sản giao, tài khoản đăng nhập)
// + trang riêng từng lái xe (Tổng quan, Xe & tài sản, Quyền & tài khoản, Chấm công, Giờ lái, Chuyến, Chi phí, Điểm an toàn, Lương thưởng, Giấy tờ, Báo cáo).
import { notify } from '../../core/notify'
import { DueBadge, PrevRow, Studio } from '../../ui/Studio'
import { ImportCard } from '../import/ImportPage'
import { lazy, Suspense, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { MessageCircle, BadgeDollarSign, CalendarCheck, Clock, FileBarChart, Gauge, HandCoins, KeyRound, LayoutDashboard, List, Package, Pencil, Plus, Route as RouteIcon, ShieldCheck, SlidersHorizontal, Timer, Trash2, UserRound, UsersRound, CalendarOff } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import Hub from '../../ui/Hub'
import HubOverview from '../../ui/HubOverview'
import { Card } from '../../ui/owner'
import { DataTable, ExportBtn, exportXlsx, Field, Only, Toolbar } from '../../ui/ops'
import { toast } from '../../ui/kit'
import { can, permsOf, PERMS, ROLE_LABEL } from '../../core/perm'
const ROLES: Role[] = ['manager', 'accountant', 'dispatcher', 'driver']
import { addStaff, getDB, patchUser, phoneOk, phoneTaken, setUserPassword, update } from '../../core/store'
import { pwRule } from '../../core/auth'
import { addDays, num, todayISO, tr, uid, viDate } from '../../core/format'
import type { Driver, Issued, Role } from '../../core/types'
import { COST_TYPE } from '../costs/service'
import { docState } from '../fleet/docs'
import { payslip, tripCost } from '../finance/calc'
import { driveStats, fmtH, LIMIT, violations } from '../drive/hours'
import { scoreDriver, SCORE_LABEL, grade } from '../drive/score'
import { FLAG, LEAVE_TYPE } from '../hr/service'
import { bankName } from '../../core/vietqr'
import { DriverTasks } from './OpsHub'
import BankTab from '../hr/BankTab'
import { SlipBody } from '../hr/PayrollBoard'
import { buildSlip, PS_ST, slipOf } from '../hr/payroll'
import { ADV_KIND, ADV_STATUS } from '../finance/service'
import { DetailHead, DetailTabs, Info, Note } from './ui'
import { by, costGroups, customerOf, driveMs, gross, km, onTimePct, plateOf, revenue, tripsIn } from './lib'
import type { Span } from '../../ui/period'
const OwnerChat = lazy(() => import('../chat/OwnerChat'))

const HrPage = lazy(() => import('../hr/HrPage'))
const StaffPage = lazy(() => import('../hr/StaffPage'))
const AssetsPage = lazy(() => import('../assets/AssetsPage'))

export const ISSUED_KIND: Record<Issued['kind'], string> = { 'the-nhien-lieu': 'Thẻ nhiên liệu', 'do-nghe': 'Đồ nghề', 'dien-thoai': 'Điện thoại', 'tam-ung': 'Tiền tạm ứng', 'dong-phuc': 'Đồng phục / bảo hộ', khac: 'Khác' }
const userOf = (driverId: string) => getDB().users.find((u) => u.driverId === driverId)

export default function DriverHub() {
  const { s, user } = useOwnerCtx(), c = (k: string) => can(s.tenant, user, k)
  const wait = s.leaves.filter((l) => l.status === 'cho').length, waitAdv = s.advances.filter((a) => a.kind !== 'chi-phi' && (a.status === 'cho' || a.status === 'duyet')).length
  return <Hub base="/owner/lai-xe" label="Lái xe" detail={(id) => <DriverDetail id={id} />} sections={[
    { k: 'tong-quan', label: 'Tổng quan', icon: LayoutDashboard, el: () => <DriverOverview /> },
    { k: 'danh-sach', label: `Danh sách (${s.drivers.length})`, icon: List, el: () => <><ImportCard k="lai-xe" /><DriverList /></> },
    { k: 'nhan-vien', label: `Nhân viên (${s.drivers.length + s.staff.length})`, icon: UsersRound, el: () => <Suspense fallback={null}><StaffPage /></Suspense> },
    { k: 'cham-cong', label: 'Ngày công (theo chạy xe)', icon: CalendarCheck, hidden: !c('m:nhan-su'), el: () => <><Only k={['cham-cong']}><HrPage /></Only><AttendanceMonth /></> },
    { k: 'gio-lai', label: 'Giờ lái', icon: Timer, hidden: !c('m:nhan-su'), el: () => <Only k={['gio-lai']}><HrPage /></Only> },
    { k: 'diem-an-toan', label: 'Điểm an toàn', icon: ShieldCheck, hidden: !c('m:nhan-su'), el: () => <Only k={['diem-lai']}><HrPage /></Only> },
    { k: 'luong', label: 'Bảng lương & rút tiền', icon: HandCoins, hidden: !c('m:nhan-su'), cnt: (waitAdv + s.payslips.filter((p) => p.status === 'khieu-nai').length + s.bankAccounts.filter((b) => b.status === 'cho').length) || undefined, el: () => <Only k={['luong', 'ung-luong']}><HrPage /></Only> },
    { k: 'nghi-phep', label: 'Nghỉ phép', icon: CalendarOff, hidden: !c('m:nhan-su'), cnt: wait || undefined, el: () => <Only k={['nghi-phep']}><HrPage /></Only> },
    { k: 'chat', label: 'Chat với lái xe', icon: MessageCircle, cnt: s.chats.filter((x) => x.from === 'driver' && !x.readAt).length || undefined, el: () => <Suspense fallback={null}><OwnerChat /></Suspense> },
    { k: 'tai-san', label: 'Tài sản giao', icon: Package, hidden: !c('m:tai-san'), cnt: s.handovers.filter((h) => !h.confirmedAt).length || undefined, el: () => <AssetsPage /> },
    { k: 'bao-cao', label: 'Báo cáo đội lái', icon: FileBarChart, hidden: !c('m:nhan-su'), el: () => <Only k={['bao-cao-doi']}><HrPage /></Only> },
    { k: 'tham-so', label: 'Tham số lái xe', icon: SlidersHorizontal, el: () => <DriverParams /> },
  ]} />
}

const drvMetrics = (s: ReturnType<typeof useOwnerCtx>['s'], driverId?: string) => [
  { k: 'trips', label: 'Chuyến hoàn thành', icon: RouteIcon, better: 'up' as const, chart: true, color: '#1d6ff2', get: (p: Span) => tripsIn(s, p, { driverId }).length },
  { k: 'km', label: 'Km chạy', unit: 'km' as const, icon: Gauge, better: 'up' as const, get: (p: Span) => km(s, p, { driverId }) },
  { k: 'rev', label: 'Doanh thu chuyến', unit: 'vnd' as const, icon: BadgeDollarSign, better: 'up' as const, get: (p: Span) => revenue(s, p, { driverId }) },
  { k: 'gross', label: 'Lãi gộp', unit: 'vnd' as const, icon: BadgeDollarSign, better: 'up' as const, get: (p: Span) => gross(s, p, { driverId }) },
  { k: 'ontime', label: 'Đúng giờ', unit: 'pct' as const, icon: Clock, better: 'up' as const, get: (p: Span) => onTimePct(s, p, { driverId }) },
  { k: 'hours', label: 'Giờ lái', unit: 'h' as const, icon: Timer, chart: true, line: true, color: '#f59e0b', get: (p: Span) => driveMs(s, p, driverId) / 3.6e6 },
]
function DriverOverview() {
  const { s } = useOwnerCtx()
  const pts = s.vehicles.filter((v) => s.drivers.some((d) => d.vehicleId === v.id || v.driverId === d.id))
  return (
    <HubOverview id="lai-xe" metrics={[{ k: 'n', label: 'Lái xe', icon: UsersRound, get: () => s.drivers.length, sub: () => `${s.drivers.filter((d) => userOf(d.id)).length} có tài khoản` }, ...drvMetrics(s).slice(0, 5)]} chartTitle="Chuyến hoàn thành theo thời gian"
      donuts={[{ title: 'Chuyến theo lái xe', get: (p) => by(tripsIn(s, p), (t) => s.drivers.find((d) => d.id === t.driverId)?.name ?? '—', () => 1) }, { title: 'Chấm công trong kỳ', get: (p) => { const a = s.attendance.filter((x) => x.date >= p.from && x.date <= p.to); return [{ label: 'Đúng giờ', value: a.filter((x) => x.checkIn && !x.inFlags.includes('late')).length }, { label: 'Đi muộn', value: a.filter((x) => x.inFlags.includes('late')).length }, { label: 'Nghỉ có phép', value: s.leaves.filter((l) => l.status === 'duyet' && l.from <= p.to && l.to >= p.from).length }] } }]}
      map={{ title: 'Vị trí xe của lái xe', points: pts, to: '/owner/dieu-khien/ban-do', empty: 'Chưa giao xe cho lái xe' }}>
      <DriverList compact />
    </HubOverview>
  )
}

export function DriverList({ compact = false }: { compact?: boolean }) {
  const { s, user } = useOwnerCtx(), nav = useNavigate(), [q, setQ] = useState(''), [form, setForm] = useState<Driver | 'new' | null>(null)
  const m = todayISO().slice(0, 7), sp = { from: m + '-01', to: todayISO() }
  const rows = useMemo(() => s.drivers.filter((d) => !q || `${d.name} ${d.phone}`.toLowerCase().includes(q.toLowerCase())).map((d) => ({ d, u: userOf(d.id), trips: tripsIn(s, sp, { driverId: d.id }).length, st: driveStats(s.driveLogs, d.id), lic: docState(d.licenseDue) })), [s, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const edit = can(s.tenant, user, 'a:users') || can(s.tenant, user, 'a:catalog')
  return (
    <div className={compact ? '' : 'pt-1'}>
      <Toolbar>{compact ? <h3 className="text-[15px] font-bold text-ink self-center">Danh sách lái xe ({s.drivers.length})</h3> : <Field label="Tìm"><input className="input !w-[220px]" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tên, số điện thoại…" /></Field>}
        <div className="ml-auto flex gap-2">{edit && <button type="button" className="btn-primary btn-md" onClick={() => setForm('new')}><Plus className="w-4 h-4" />Thêm lái xe</button>}
          <ExportBtn onClick={() => exportXlsx('Danh-sach-lai-xe', [{ name: 'Lái xe', rows: [['Họ tên', 'Điện thoại', 'Hạng bằng', 'Hạn bằng', 'Xe', 'Tài khoản', 'Chuyến tháng này'], ...rows.map((r) => [r.d.name, r.d.phone, r.d.licenseClass, r.d.licenseDue, plateOf(s, r.d.vehicleId), r.u ? 'Có' : 'Chưa', r.trips])] }])} /></div></Toolbar>
      <DataTable rows={rows} onRow={(r) => nav(`/owner/lai-xe/chi-tiet/${r.d.id}`, { viewTransition: true })} empty="Chưa có lái xe — bấm “Thêm lái xe”" cols={[
        { h: 'Họ tên', r: (r) => <b className="text-primary">{r.d.name}</b> }, { h: 'Điện thoại', r: (r) => r.d.phone },
        { h: 'Xe', r: (r) => [r.d.vehicleId, ...(r.d.vehicleIds ?? []).filter((x) => x !== r.d.vehicleId)].filter(Boolean).map((x) => plateOf(s, x)).join(', ') || '—' },
        { h: 'Tài khoản', r: (r) => r.u ? <span className={`pill ${r.u.active === false ? 'pill-bad' : 'pill-ok'}`}>{r.u.active === false ? 'Đã khoá' : ROLE_LABEL[r.u.role]}</span> : <span className="pill pill-mute">Chưa có</span> },
        { h: 'Chuyến tháng', num: true, r: (r) => r.trips }, { h: 'Giờ lái hôm nay', num: true, r: (r) => fmtH(r.st.today) },
        { h: 'Bằng lái', r: (r) => <span className={`pill ${r.lic.cls}`}>{r.d.licenseClass} {r.d.licenseDue ? viDate(r.d.licenseDue) : ''}</span> },
      ]} />
      {form && <DriverForm d={form === 'new' ? undefined : form} onClose={() => setForm(null)} onSaved={(id) => form === 'new' && nav(`/owner/lai-xe/chi-tiet/${id}`, { viewTransition: true })} />}
    </div>
  )
}

/** Thêm/sửa lái xe trong MỘT form: hồ sơ · giao xe · vai trò & tài khoản đăng nhập · tài sản/tiền giao. */
export function DriverForm({ d, onClose, onSaved }: { d?: Driver; onClose: () => void; onSaved?: (id: string) => void }) {
  const { s, tenantId, user } = useOwnerCtx(), u = d ? userOf(d.id) : undefined, canUsers = can(s.tenant, user, 'a:users')
  const [f, setF] = useState({ name: d?.name ?? '', phone: d?.phone ?? '', idNumber: d?.idNumber ?? '', licenseClass: d?.licenseClass ?? 'FC', licenseDue: d?.licenseDue ?? addDays(todayISO(), 365), startDate: d?.startDate ?? todayISO(), branch: d?.branch ?? '', allowance: String(d?.allowance ?? ''), insSalary: String(d?.insSalary ?? '') })
  const [veh, setVeh] = useState<string[]>(() => [...new Set([d?.vehicleId, ...(d?.vehicleIds ?? [])].filter(Boolean) as string[])])
  const [acc, setAcc] = useState({ on: !!u || !d, role: (u?.role ?? 'driver') as Role, password: '', active: u?.active !== false })
  const [items, setItems] = useState<Issued[]>(d?.issued ?? [])
  const [busy, setBusy] = useState(false)
  const addItem = (kind: Issued['kind']) => setItems([...items, { id: uid('is'), kind, name: ISSUED_KIND[kind], qty: 1, value: 0, date: todayISO() }])
  const setItem = (id: string, p: Partial<Issued>) => setItems(items.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const save = async () => {
    if (!f.name.trim()) return toast('Nhập họ tên', 'err')
    if (acc.on && !u) { if (!phoneOk(f.phone)) return toast('Nhập đủ 10 số điện thoại để tạo tài khoản', 'err'); if (phoneTaken(f.phone)) return toast('Số này đã có tài khoản', 'err'); const e = pwRule(acc.password); if (e) return toast(e, 'err') }
    if (u && acc.password) { const e = pwRule(acc.password); if (e) return toast(e, 'err') }
    setBusy(true)
    try {
      let id = d?.id
      if (!id && acc.on) id = (await addStaff(tenantId, { name: f.name, phone: f.phone, password: acc.password, role: 'driver', vehicleId: veh[0] })).driverId
      else if (d && acc.on && !u) await addStaff(tenantId, { name: f.name, phone: f.phone, password: acc.password, role: 'driver', driverId: d.id })
      if (!id) id = uid('d')
      const rec = { name: f.name.trim(), phone: f.phone.replace(/\D/g, ''), idNumber: f.idNumber || undefined, licenseClass: f.licenseClass, licenseDue: f.licenseDue, startDate: f.startDate || undefined, branch: f.branch || undefined, allowance: Number(f.allowance.replace(/\D/g, '')) || undefined, insSalary: Number(f.insSalary.replace(/\D/g, '')) || undefined, vehicleId: veh[0], vehicleIds: veh, issued: items }
      const did = id
      update((db) => {
        let x = db.drivers.find((y) => y.id === did)
        if (!x) { x = { id: did, tenantId, updatedAt: Date.now(), avatarColor: ['#2563eb', '#16a34a', '#ea580c', '#7c3aed', '#0d9488', '#db2777'][db.drivers.length % 6], ...rec } as Driver; db.drivers.push(x) } else Object.assign(x, rec)
        x.updatedAt = Date.now(); x.synced = false
        for (const v of db.vehicles) { if (v.id === veh[0] && v.driverId !== did) { v.driverId = did; v.updatedAt = Date.now(); v.synced = false } else if (v.driverId === did && v.id !== veh[0]) { v.driverId = undefined; v.updatedAt = Date.now(); v.synced = false } }
      })
      if (veh[0] && veh[0] !== d?.vehicleId && (u || acc.on)) { const pl = s.vehicles.find((v) => v.id === veh[0])?.plate ?? ''; notify({ tenantId, driverId: did, level: 'cao', title: `Bạn được giao xe ${pl}`, body: 'Mở app, bấm "Nhận xe" để xác nhận đã nhận xe.', to: '/driver' }, { local: false }) }
      if (u && canUsers) {
        if (acc.role !== u.role || acc.active !== (u.active !== false) || f.name.trim() !== u.name) await patchUser(u.id, { role: acc.role, active: acc.active, name: f.name.trim() })
        if (acc.password) await setUserPassword(u.id, acc.password)
      }
      toast(d ? 'Đã lưu lái xe' : `Đã thêm ${f.name}${acc.on ? ' – báo cho lái xe số điện thoại và mật khẩu ban đầu' : ''}`); onSaved?.(did); onClose()
    } catch (x) { toast(String((x as Error).message || x), 'err') } finally { setBusy(false) }
  }
  const T = (k: keyof typeof f, l: string, type = 'text', cls = '') => <Field label={l} className={cls}><input className="input" type={type} value={f[k]} inputMode={k === 'phone' ? 'tel' : k === 'allowance' || k === 'insSalary' ? 'numeric' : undefined} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
  return (
    <Studio title={d ? `Sửa lái xe ${d.name}` : 'Thêm lái xe'} onClose={onClose} onSubmit={() => void save()} testId="studio-lai-xe"
      steps={[
        { k: 'ho-so', label: 'Hồ sơ', groups: [
          { k: 'ca-nhan', label: 'Cá nhân', hint: 'Họ tên, số điện thoại, CCCD', body: <>{T('name', 'Họ tên', 'text', 'span-all')}{T('phone', 'Số điện thoại')}{T('idNumber', 'CCCD')}{T('startDate', 'Ngày vào làm', 'date')}{(s.tenant.profile?.branches ?? []).length > 0 && <Field label="Nhánh"><select className="input" value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value })}><option value="">—</option>{s.tenant.profile!.branches.map((b) => <option key={b}>{b}</option>)}</select></Field>}</> },
          { k: 'bang-lai', label: 'Bằng lái', hint: 'Nhắc trước 30 ngày khi sắp hết hạn', body: <>{T('licenseClass', 'Hạng bằng')}{T('licenseDue', 'Hạn bằng lái', 'date')}</> },
          { k: 'luong-co-dinh', label: 'Lương cố định', body: <>{T('allowance', 'Phụ cấp cố định/tháng (đ)')}{T('insSalary', 'Lương đóng BHXH (đ)')}</> },
        ] },
        { k: 'giao-xe', label: 'Giao xe', groups: [{ k: 'xe', label: 'Xe phụ trách', hint: 'Xe chọn đầu tiên là xe chính', body: <div className="span-all"><div className="flex flex-wrap gap-1.5">{s.vehicles.map((v) => { const on = veh.includes(v.id); return <button key={v.id} type="button" aria-pressed={on} onClick={() => setVeh(on ? veh.filter((x) => x !== v.id) : [...veh, v.id])} className={`btn-ghost btn-sm ${on ? '!border-primary text-primary font-semibold' : ''}`}>{v.plate}{veh[0] === v.id ? ' · chính' : ''}</button> })}{!s.vehicles.length && <Note>Chưa có xe – thêm ở Quản lý xe.</Note>}</div></div> }] },
        { k: 'tai-khoan', label: 'Tài khoản', groups: [{ k: 'dang-nhap', label: 'Vai trò & đăng nhập', body: <div className="span-all grid gap-2">{u ? <Note>Đã có tài khoản đăng nhập bằng số {u.phone}. Để trống mật khẩu nếu không đổi.</Note> : <label className="flex items-center gap-2 min-h-11 text-[13.5px]"><input type="checkbox" className="w-5 h-5" checked={acc.on} onChange={(e) => setAcc({ ...acc, on: e.target.checked })} />Tạo tài khoản để lái xe đăng nhập app (số điện thoại + mật khẩu)</label>}
          {(acc.on || u) && <div className="grid grid-cols-2 gap-2.5">
            {u && canUsers && <Field label="Vai trò"><select className="input" value={acc.role} onChange={(e) => setAcc({ ...acc, role: e.target.value as Role })}>{ROLES.filter((r) => r !== 'owner').map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></Field>}
            <Field label={u ? 'Mật khẩu mới (tuỳ chọn)' : 'Mật khẩu ban đầu (tối thiểu 6 ký tự)'}><input className="input" type="text" autoComplete="new-password" value={acc.password} onChange={(e) => setAcc({ ...acc, password: e.target.value })} /></Field>
            {u && canUsers && <label className="flex items-center gap-2 min-h-11 text-[13.5px] col-span-2"><input type="checkbox" className="w-5 h-5" checked={acc.active} onChange={(e) => setAcc({ ...acc, active: e.target.checked })} />Cho phép đăng nhập (bỏ chọn để khoá)</label>}
          </div>}
          <Note>Quyền chi tiết theo vai trò chỉnh ở Cài đặt chung › Người dùng & phân quyền. Lái xe chỉ thấy dữ liệu của chính mình.</Note></div> }] },
        { k: 'tai-san', label: 'Tài sản giao', groups: [{ k: 'do-giao', label: 'Tài sản / tiền giao cho lái xe', hint: 'Thẻ dầu, thẻ ETC, điện thoại, tạm ứng…', body: <div className="span-all grid gap-2">{items.map((x) => (
            <div key={x.id} className="card p-2 grid grid-cols-[1fr_70px_110px_auto] gap-1.5 items-end">
              <Field label={ISSUED_KIND[x.kind]}><input className="input" value={x.name} onChange={(e) => setItem(x.id, { name: e.target.value })} placeholder="Tên / số thẻ / IMEI" /></Field>
              <Field label="SL"><input className="input" inputMode="numeric" value={x.qty} onChange={(e) => setItem(x.id, { qty: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></Field>
              <Field label={x.kind === 'tam-ung' ? 'Số tiền (đ)' : 'Giá trị (đ)'}><input className="input" inputMode="numeric" value={x.value ? num(x.value) : ''} onChange={(e) => setItem(x.id, { value: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></Field>
              <button type="button" className="icon-btn !w-10 !h-10" aria-label="Bỏ dòng" onClick={() => setItems(items.filter((y) => y.id !== x.id))}><Trash2 className="w-4 h-4" /></button>
            </div>))}
          <div className="flex flex-wrap gap-1.5">{(Object.keys(ISSUED_KIND) as Issued['kind'][]).map((k) => <button key={k} type="button" className="btn-ghost btn-sm" onClick={() => addItem(k)}><Plus className="w-3.5 h-3.5" />{ISSUED_KIND[k]}</button>)}</div></div> }] },
      ]}
      preview={(() => { const vv = veh.map((id) => s.vehicles.find((v) => v.id === id)).filter(Boolean), val = items.reduce((a, x) => a + (x.value || 0) * (x.kind === 'tam-ung' ? 1 : x.qty || 1), 0)
        return <div className="space-y-3" data-preview="lai-xe"><div className="flex items-center gap-3"><span className="w-12 h-12 rounded-full grid place-items-center text-white text-[18px] font-bold shrink-0" style={{ background: d?.avatarColor ?? '#1d5fe0' }}>{(f.name.trim().split(/\s+/).pop() || '?')[0]?.toUpperCase()}</span><div className="min-w-0"><div className="text-[17px] font-bold text-ink truncate">{f.name || 'Họ tên lái xe'}</div><div className="text-[12.5px] text-muted">{f.phone || 'Chưa có số điện thoại'}</div></div></div>
          <div className="flex flex-wrap gap-1.5"><span className="pill pill-info">Hạng {f.licenseClass || '—'}</span><DueBadge label="Bằng lái" date={f.licenseDue} /></div>
          <div><PrevRow l="Xe phụ trách" v={vv.length ? vv.map((v, i) => `${v!.plate}${i === 0 ? ' (chính)' : ''}`).join(', ') : 'Chưa giao'} tone={vv.length ? undefined : 'warn'} /><PrevRow l="Đăng nhập app" v={u ? `Có · ${u.phone}` : acc.on ? 'Sẽ tạo tài khoản' : 'Không'} tone={u || acc.on ? 'ok' : undefined} /><PrevRow l="Phụ cấp / BHXH" v={`${num(Number(f.allowance.replace(/\D/g, '')) || 0)} / ${num(Number(f.insSalary.replace(/\D/g, '')) || 0)}đ`} /><PrevRow l="Tài sản giao" v={items.length ? `${items.length} món · ${num(val)}đ` : '—'} /></div></div> })()}
      footer={<><button type="button" className="btn-ghost btn-md max-lg:hidden" onClick={onClose}>Huỷ</button><button className="btn-primary btn-md min-w-[150px]" disabled={busy}>{busy ? 'Đang lưu…' : d ? 'Lưu thay đổi' : 'Thêm lái xe'}</button></>} />
  )
}

// ---------------- Trang riêng từng lái xe ----------------
function DriverDetail({ id }: { id: string }) {
  const { s, user } = useOwnerCtx(), d = s.drivers.find((x) => x.id === id), [ed, setEd] = useState(false)
  if (!d) return <div className="card p-6 text-center text-muted">Không tìm thấy lái xe.</div>
  const u = userOf(d.id), st = driveStats(s.driveLogs, d.id), m = todayISO().slice(0, 7)
  const sc = scoreDriver(s, d.id, m)
  return (
    <div>
      <DetailHead back="/owner/lai-xe/danh-sach" backLabel="danh sách lái xe" icon={UserRound} color={d.avatarColor} title={d.name} badge={u ? <span className={`pill ${u.active === false ? 'pill-bad' : 'pill-ok'}`}>{u.active === false ? 'Tài khoản đã khoá' : ROLE_LABEL[u.role]}</span> : <span className="pill pill-mute">Chưa có tài khoản</span>}
        sub={`${d.phone || 'Chưa có số điện thoại'} · Xe ${[d.vehicleId, ...(d.vehicleIds ?? []).filter((x) => x !== d.vehicleId)].filter(Boolean).map((x) => plateOf(s, x)).join(', ') || 'chưa giao'} · Giờ lái hôm nay ${fmtH(st.today)}${st.driving ? ' · đang lái' : ''}`}
        actions={(can(s.tenant, user, 'a:users') || can(s.tenant, user, 'a:catalog')) && <button type="button" className="btn-primary btn-md" onClick={() => setEd(true)}><Pencil className="w-4 h-4" />Sửa lái xe</button>} />
      <DetailTabs label="Thông tin lái xe" tabs={[{ k: 'tong-quan', label: 'Tổng quan' }, { k: 'xe-tai-san', label: 'Xe & tài sản' }, { k: 'quyen', label: 'Quyền & tài khoản' }, { k: 'cham-cong', label: 'Chấm công' }, { k: 'gio-lai', label: 'Giờ lái' }, { k: 'chuyen', label: 'Chuyến' }, { k: 'chi-phi', label: 'Chi phí' }, { k: 'diem', label: `Điểm an toàn${sc.score != null ? ` (${sc.score})` : ''}` }, { k: 'luong', label: 'Lương thưởng' }, { k: 'ngan-hang', label: `Tài khoản ngân hàng${s.bankAccounts.some((b) => b.driverId === d.id && b.status === 'cho') ? ' •' : ''}` }, { k: 'rut-tien', label: 'Yêu cầu chi tiền' }, { k: 'giay-to', label: 'Giấy tờ' }, { k: 'bao-cao', label: 'Báo cáo' }]} render={(k) =>
        k === 'tong-quan' ? <HubOverview id="lai-xe-1" metrics={drvMetrics(s, d.id)} chartTitle={`Chuyến & giờ lái của ${d.name}`} donuts={[{ title: 'Chuyến theo khách hàng', get: (p) => by(tripsIn(s, p, { driverId: d.id }), (t) => customerOf(s, t), () => 1) }, { title: 'Chi phí lái xe ghi theo nhóm', unit: 'vnd', get: (p) => costGroups(s, p, { driverId: d.id }) }]} map={{ title: 'Vị trí xe đang giao', points: s.vehicles.filter((v) => v.id === d.vehicleId || d.vehicleIds?.includes(v.id)), empty: 'Chưa giao xe' }}><DriverTasks driverId={d.id} /></HubOverview>
        : k === 'xe-tai-san' ? <DrvAssets d={d} />
        : k === 'quyen' ? <DrvAccount d={d} onEdit={() => setEd(true)} />
        : k === 'cham-cong' ? <AttendanceMonth driverId={d.id} />
        : k === 'gio-lai' ? <DrvHours d={d} />
        : k === 'chuyen' ? <DrvTrips d={d} />
        : k === 'chi-phi' ? <DrvCosts d={d} />
        : k === 'diem' ? <DrvScore d={d} />
        : k === 'luong' ? <DrvPay d={d} />
        : k === 'ngan-hang' ? <Card title={`Tài khoản nhận lương của ${d.name}`}><BankTab s={s} driverId={d.id} by={user.name} canVerify={can(s.tenant, user, 'a:payroll') || can(s.tenant, user, 'a:advance')} /></Card>
        : k === 'rut-tien' ? <DrvWithdraw d={d} />
        : k === 'giay-to' ? <Card title="Giấy tờ lái xe"><Info rows={[['Họ tên', d.name], ['CCCD', d.idNumber], ['Hạng bằng', d.licenseClass], ['Hạn bằng lái', d.licenseDue ? <span className={`pill ${docState(d.licenseDue).cls}`}>{viDate(d.licenseDue)} · {docState(d.licenseDue).label}</span> : ''], ['Ngày vào làm', d.startDate ? viDate(d.startDate) : ''], ['Tài khoản nhận lương', d.bankAccount ? `${bankName(d.bankBin ?? '')} · ${'•'.repeat(Math.max(0, d.bankAccount.length - 4))}${d.bankAccount.slice(-4)} · ${d.bankHolder ?? ''}` : 'Chưa có']]} /></Card>
        : <DrvReport d={d} />} />
      {ed && <DriverForm d={d} onClose={() => setEd(false)} />}
    </div>
  )
}
function DrvAssets({ d }: { d: Driver }) {
  const { s } = useOwnerCtx(), nav = useNavigate()
  const vs = s.vehicles.filter((v) => v.id === d.vehicleId || d.vehicleIds?.includes(v.id) || v.driverId === d.id)
  const hand = s.handovers.filter((h) => h.driverId === d.id).sort((a, b) => b.date.localeCompare(a.date))
  const items = d.issued ?? [], val = items.filter((x) => !x.returned).reduce((a, x) => a + x.value * (x.kind === 'tam-ung' ? 1 : x.qty), 0)
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card title="Xe đang giao"><ul className="divide-y divide-line/70">{vs.map((v) => <li key={v.id}><button type="button" className="w-full text-left py-2 min-h-11 flex items-center gap-2 text-[13.5px]" onClick={() => nav(`/owner/xe/chi-tiet/${v.id}`, { viewTransition: true })}><b className="text-primary flex-1">{v.plate}</b><span className="text-muted">{v.model}{v.id === d.vehicleId ? ' · xe chính' : ''}</span></button></li>)}{!vs.length && <li className="py-4 text-muted text-[13px]">Chưa giao xe</li>}</ul></Card>
      <Card title={`Tài sản & tiền đã giao (${tr(val)})`}><ul className="divide-y divide-line/70">{items.map((x) => <li key={x.id} className="py-2 flex gap-2 text-[13px]"><span className="pill pill-mute shrink-0">{ISSUED_KIND[x.kind]}</span><span className="flex-1 min-w-0 truncate">{x.name}{x.qty > 1 ? ` ×${x.qty}` : ''}</span><b>{x.value ? num(x.value) + 'đ' : ''}</b>{x.returned && <span className="pill pill-ok">Đã trả</span>}</li>)}{!items.length && <li className="py-4 text-muted text-[13px]">Chưa ghi tài sản giao — bấm “Sửa lái xe” để thêm</li>}</ul></Card>
      <Card title="Biên bản giao nhận theo xe" className="lg:col-span-2"><ul className="divide-y divide-line/70">{hand.map((h) => <li key={h.id} className="py-2 text-[13px] flex gap-2"><b>{h.code}</b><span className="flex-1 text-muted">{viDate(h.date)} · {plateOf(s, h.vehicleId)} · {h.lines.length} món</span><span className={`pill ${h.confirmedAt ? 'pill-ok' : 'pill-warn'}`}>{h.confirmedAt ? 'Đã xác nhận' : 'Chờ xác nhận'}</span></li>)}{!hand.length && <li className="py-4 text-muted text-[13px]">Chưa có biên bản</li>}</ul></Card>
    </div>
  )
}
function DrvAccount({ d, onEdit }: { d: Driver; onEdit: () => void }) {
  const { s } = useOwnerCtx(), u = userOf(d.id)
  if (!u) return <Card title="Tài khoản đăng nhập"><p className="text-[13.5px] text-muted mb-3">Lái xe chưa có tài khoản. Tạo tài khoản để lái xe đăng nhập app bằng số điện thoại + mật khẩu.</p><button type="button" className="btn-primary btn-md" onClick={onEdit}><KeyRound className="w-4 h-4" />Tạo tài khoản</button></Card>
  const perms = permsOf(s.tenant, u.role)
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card title="Tài khoản đăng nhập"><Info rows={[['Số đăng nhập', u.phone], ['Vai trò', ROLE_LABEL[u.role]], ['Trạng thái', u.active === false ? 'Đã khoá' : 'Đang hoạt động'], ['Nhánh', u.branch]]} /><button type="button" className="btn-ghost btn-md mt-3" onClick={onEdit}><Pencil className="w-4 h-4" />Đổi vai trò / mật khẩu / khoá</button></Card>
      <Card title="Quyền theo vai trò">{u.role === 'driver' ? <p className="text-[13.5px]">Lái xe dùng app riêng: nhận lệnh, chấm công, ghi chi phí, đề nghị tạm ứng, xem lương — chỉ thấy dữ liệu của chính mình.</p> : <ul className="grid sm:grid-cols-2 gap-1 text-[13px]">{PERMS.filter((p) => perms.includes(p.key)).map((p) => <li key={p.key}>✓ {p.label}</li>)}</ul>}</Card>
    </div>
  )
}
function DrvHours({ d }: { d: Driver }) {
  const { s } = useOwnerCtx(), st = driveStats(s.driveLogs, d.id), now = Date.now(), v = violations(s.driveLogs, d.id, now - 30 * 864e5, now)
  const logs = s.driveLogs.filter((l) => l.driverId === d.id).sort((a, b) => b.start - a.start).slice(0, 200)
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">{[['Liên tục', st.cont, LIMIT.cont], ['Hôm nay', st.today, LIMIT.day], ['Tuần này', st.week, LIMIT.week]].map(([l, x, lim]) => <div key={l as string} className="card p-3"><div className="text-[12px] text-muted">{l as string}</div><div className={`text-[20px] font-bold ${(x as number) >= (lim as number) ? 'text-[var(--bad)]' : 'text-ink'}`}>{fmtH(x as number)}</div><div className="text-[11.5px] text-muted">giới hạn {fmtH(lim as number)}</div></div>)}<div className="card p-3"><div className="text-[12px] text-muted">Vi phạm 30 ngày</div><div className="text-[20px] font-bold">{v.length}</div></div></div>
      {v.length > 0 && <Card title="Vi phạm giờ lái 30 ngày"><ul className="text-[13px] divide-y divide-line/70">{v.map((x, i) => <li key={i} className="py-1.5">{new Date(x.at).toLocaleString('vi-VN')} · {x.label}</li>)}</ul></Card>}
      <DataTable rows={logs} importable={false} empty="Chưa có nhật ký giờ lái" cols={[{ h: 'Bắt đầu', r: (l) => new Date(l.start).toLocaleString('vi-VN') }, { h: 'Kết thúc', r: (l) => l.end ? new Date(l.end).toLocaleString('vi-VN') : <span className="pill pill-info">Đang lái</span> }, { h: 'Thời lượng', num: true, r: (l) => fmtH((l.end ?? now) - l.start) }, { h: 'Xe', r: (l) => plateOf(s, l.vehicleId) }, { h: 'Nguồn', r: (l) => l.source === 'trip' ? 'Theo chuyến' : l.source === 'gps' ? 'GPS' : 'Bấm tay' }]} />
    </div>
  )
}
function DrvTrips({ d }: { d: Driver }) {
  const { s } = useOwnerCtx()
  const rows = s.trips.filter((t) => t.driverId === d.id).sort((a, b) => b.date.localeCompare(a.date)).map((t) => ({ t, c: t.status === 'delivered' ? tripCost(s, t) : null }))
  return <DataTable rows={rows} importable={false} empty="Chưa có chuyến" cols={[{ h: 'Mã', r: (r) => <b>{r.t.code}</b> }, { h: 'Ngày', r: (r) => viDate(r.t.date) }, { h: 'Xe', r: (r) => plateOf(s, r.t.vehicleId) }, { h: 'Tuyến', r: (r) => `${r.t.from} → ${r.t.to}` }, { h: 'Khách', r: (r) => customerOf(s, r.t) }, { h: 'Km', num: true, r: (r) => num(r.t.distanceKm) }, { h: 'Lương chuyến', num: true, r: (r) => r.c ? num(r.c.driverPay) : '' }, { h: 'Trạng thái', r: (r) => <span className={`pill ${r.t.status === 'delivered' ? 'pill-ok' : r.t.status === 'running' ? 'pill-info' : 'pill-mute'}`}>{r.t.status === 'delivered' ? 'Hoàn thành' : r.t.status === 'running' ? 'Đang chạy' : r.t.status === 'pending' ? 'Chờ' : 'Huỷ'}</span> }]} />
}
function DrvCosts({ d }: { d: Driver }) {
  const { s } = useOwnerCtx()
  const rows = s.costs.filter((c) => c.driverId === d.id).sort((a, b) => b.date.localeCompare(a.date)), adv = s.advances.filter((a) => a.driverId === d.id).sort((a, b) => b.date.localeCompare(a.date))
  return (
    <div className="space-y-3">
      <DataTable rows={rows} importable={false} empty="Lái xe chưa ghi khoản chi nào" cols={[{ h: 'Ngày', r: (c) => viDate(c.date) }, { h: 'Nhóm', r: (c) => COST_TYPE[c.type] }, { h: 'Xe', r: (c) => plateOf(s, c.vehicleId) }, { h: 'Số lít', num: true, r: (c) => c.liters ? num(c.liters, 1) : '' }, { h: 'Số tiền', num: true, r: (c) => num(c.amount) }, { h: 'Người trả', r: (c) => c.paidBy === 'driver' ? 'Lái xe ứng' : 'Công ty' }]} />
      <h3 className="text-[15px] font-bold text-ink">Tạm ứng & ứng lương</h3>
      <DataTable rows={adv} importable={false} empty="Chưa có đề nghị tạm ứng" cols={[{ h: 'Số', r: (a) => <b>{a.code}</b> }, { h: 'Ngày', r: (a) => viDate(a.date) }, { h: 'Loại', r: (a) => a.kind === 'ung-luong' ? 'Ứng lương' : 'Tạm ứng chi phí' }, { h: 'Số tiền', num: true, r: (a) => num(a.amount) }, { h: 'Nội dung', r: (a) => a.purpose }, { h: 'Trạng thái', r: (a) => a.status }]} />
    </div>
  )
}
function DrvScore({ d }: { d: Driver }) {
  const { s } = useOwnerCtx(), [m, setM] = useState(todayISO().slice(0, 7)), r = scoreDriver(s, d.id, m)
  return (
    <div className="space-y-3">
      <Toolbar><Field label="Tháng"><input type="month" className="input !w-[170px]" value={m} max={todayISO().slice(0, 7)} onChange={(e) => e.target.value && setM(e.target.value)} /></Field>
        <div className="self-end text-[15px]">Điểm: <b className="text-[20px]">{r.score ?? '—'}</b>{r.score != null && <span className={`pill ${grade(r.score).cls} ml-2`}>{grade(r.score).label}</span>}{r.bonus ? <span className="ml-2 text-[13px] text-muted">Thưởng {num(r.bonus)}đ</span> : null}</div></Toolbar>
      <DataTable rows={r.parts} importable={false} cols={[{ h: 'Tiêu chí', r: (p) => SCORE_LABEL[p.k].label }, { h: 'Trọng số', num: true, r: (p) => `${p.w}%` }, { h: 'Điểm', num: true, r: (p) => p.v ?? '—' }, { h: 'Ghi chú', r: (p) => p.note }]} />
    </div>
  )
}
function DrvPay({ d }: { d: Driver }) {
  const { s } = useOwnerCtx(), [m, setM] = useState(todayISO().slice(0, 7)), p = payslip(s, d.id, m)
  return (
    <div className="space-y-3">
      <Toolbar><Field label="Tháng"><input type="month" className="input !w-[170px]" value={m} max={todayISO().slice(0, 7)} onChange={(e) => e.target.value && setM(e.target.value)} /></Field><span className="self-end text-[13px] text-muted">{p.paid ? `Đã trả ${viDate(new Date(p.paid.paidAt ?? Date.now()).toISOString().slice(0, 10))}` : 'Chưa trả'}</span></Toolbar>
      {(() => { const ps = slipOf(s, d.id, m); return <Card title={`Phiếu lương gửi lái xe T${m.slice(5)}/${m.slice(0, 4)}`}>{ps ? <><div className="flex flex-wrap gap-2 mb-2"><span className={`pill ${PS_ST[ps.status].cls}`}>{PS_ST[ps.status].label}</span>{ps.complaint && <span className="text-[13px]">Khiếu nại: {ps.complaint}</span>}</div><SlipBody p={ps} /></> : <><Note>Chưa gửi phiếu lương tháng này cho lái xe – gửi ở Lái xe › Bảng lương & rút tiền. Số liệu tạm tính:</Note><SlipBody p={buildSlip(s, d.id, m)} /></>}</Card> })()}
      <Card title={`Chi tiết tính lương ${m.slice(5)}/${m.slice(0, 4)}`}><Info rows={[['Số chuyến', `${p.trips.length} chuyến · ${num(p.km)} km`], ['Lương chuyến', num(p.tripPay) + 'đ'], ['Lương / phụ cấp cố định', num(p.fixed) + 'đ'], ['Phụ cấp & tăng ca', num(p.allowance) + 'đ'], ['Thưởng', num(p.bonus) + 'đ'], ['Phạt', '-' + num(p.penalty) + 'đ'], ['Ứng lương (trừ)', '-' + num(p.advance) + 'đ'], ['BHXH (10,5%)', '-' + num(p.ins) + 'đ'], ['Ngày chạy xe', `${p.days} ngày`], ['Thực lĩnh', <b className="text-[16px]">{num(p.net)}đ</b>]]} /></Card>
      <DataTable rows={p.items} importable={false} empty="Chưa có khoản thưởng/phạt/phụ cấp" cols={[{ h: 'Ngày', r: (i) => viDate(i.date) }, { h: 'Loại', r: (i) => i.type }, { h: 'Số tiền', num: true, r: (i) => num(i.amount) }, { h: 'Ghi chú', r: (i) => i.note }]} />
    </div>
  )
}
function DrvWithdraw({ d }: { d: Driver }) {
  const { s } = useOwnerCtx(), list = s.advances.filter((a) => a.driverId === d.id && a.kind !== 'chi-phi').sort((a, b) => b.date.localeCompare(a.date))
  return <div className="space-y-2"><Note>Nhân viên gửi yêu cầu trong app (Yêu cầu chi tiền): ứng tiền, mua đồ / hoàn chi, thanh toán lương. Xử lý ở Lái xe › Bảng lương & rút tiền › Yêu cầu chi tiền. Ứng tiền tự trừ vào phiếu lương tháng.</Note>
    <DataTable rows={list} importable={false} empty="Chưa có yêu cầu chi tiền" cols={[{ h: 'Số', r: (a) => <b>{a.code}</b> }, { h: 'Ngày', r: (a) => viDate(a.date) }, { h: 'Loại', r: (a) => ADV_KIND[a.kind] }, { h: 'Số tiền', num: true, r: (a) => num(a.amount) }, { h: 'Lý do', r: (a) => a.purpose }, { h: 'Trạng thái', r: (a) => <span className={`pill ${ADV_STATUS[a.status].cls}`}>{ADV_STATUS[a.status].label}</span> }, { h: 'Trừ lương', r: (a) => a.deductMonth ? `T${+a.deductMonth.slice(5)}/${a.deductMonth.slice(0, 4)}` : '' }]} /></div>
}
function DrvReport({ d }: { d: Driver }) {
  const { s } = useOwnerCtx()
  const months = Array.from({ length: 6 }, (_, i) => { const x = new Date(); x.setDate(1); x.setMonth(x.getMonth() - i); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}` })
  const rows = months.map((m) => { const sp = { from: m + '-01', to: m + '-31' }, p = payslip(s, d.id, m), sc = scoreDriver(s, d.id, m); return { m, trips: p.trips.length, km: p.km, rev: revenue(s, sp, { driverId: d.id }), g: gross(s, sp, { driverId: d.id }), days: p.days, late: p.late, h: driveMs(s, sp, d.id), score: sc.score, net: p.net } })
  return (
    <div className="space-y-2">
      <div className="flex justify-end"><ExportBtn onClick={() => exportXlsx(`Bao-cao_${d.name}`, [{ name: 'Theo tháng', rows: [['Tháng', 'Chuyến', 'Km', 'Doanh thu', 'Lãi gộp', 'Ngày công', 'Đi muộn', 'Giờ lái', 'Điểm an toàn', 'Thực lĩnh'], ...rows.map((r) => [r.m, r.trips, r.km, Math.round(r.rev), Math.round(r.g), r.days, r.late, fmtH(r.h), r.score ?? '', Math.round(r.net)])] }])} /></div>
      <DataTable rows={rows} importable={false} cols={[{ h: 'Tháng', r: (r) => <b>{r.m.slice(5)}/{r.m.slice(0, 4)}</b> }, { h: 'Chuyến', num: true, r: (r) => r.trips }, { h: 'Km', num: true, r: (r) => num(r.km) }, { h: 'Doanh thu', num: true, r: (r) => tr(r.rev) }, { h: 'Lãi gộp', num: true, r: (r) => tr(r.g) }, { h: 'Ngày công', num: true, r: (r) => r.days }, { h: 'Đi muộn', num: true, r: (r) => r.late }, { h: 'Giờ lái', num: true, r: (r) => fmtH(r.h) }, { h: 'Điểm', num: true, r: (r) => r.score ?? '—' }, { h: 'Thực lĩnh', num: true, r: (r) => num(r.net) }]} />
    </div>
  )
}

/** Bảng công tháng: số ngày đi làm, đi muộn, về sớm, sai vị trí, nghỉ phép, vắng — cả đội hoặc 1 lái xe (từng ngày). */
export function AttendanceMonth({ driverId }: { driverId?: string }) {
  const { s } = useOwnerCtx(), [m, setM] = useState(todayISO().slice(0, 7))
  const last = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(), days = Array.from({ length: last }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`).filter((x) => x <= todayISO())
  const drs = s.drivers.filter((d) => !driverId || d.id === driverId)
  const leaveOn = (id: string, x: string) => s.leaves.find((l) => l.driverId === id && l.status === 'duyet' && l.from <= x && l.to >= x)
  const rows = drs.map((d) => { const a = s.attendance.filter((x) => x.driverId === d.id && x.date.startsWith(m)); const lv = days.filter((x) => leaveOn(d.id, x)).length, work = days.filter((x) => new Date(x).getDay() !== 0).length
    const hrs = a.reduce((t, x) => t + (x.checkIn && x.checkOut ? Math.max(0, (+x.checkOut.slice(0, 2) * 60 + +x.checkOut.slice(3, 5)) - (+x.checkIn.slice(0, 2) * 60 + +x.checkIn.slice(3, 5))) : 0), 0) / 60
    return { d, a, present: a.filter((x) => x.checkIn).length, late: a.filter((x) => x.inFlags.includes('late')).length, early: a.filter((x) => x.outFlags.includes('early')).length, far: a.filter((x) => x.inFlags.includes('far') || x.inFlags.includes('no-gps')).length, lv, absent: Math.max(0, work - a.filter((x) => x.checkIn).length - lv), hrs } })
  const one = driverId ? rows[0] : null
  return (
    <div className="mt-4 space-y-2">
      <Toolbar><h3 className="text-[15px] font-bold text-ink self-center">{driverId ? 'Chấm công theo tháng' : 'Báo cáo chấm công tháng'}</h3><Field label="Tháng"><input type="month" className="input !w-[170px]" value={m} max={todayISO().slice(0, 7)} onChange={(e) => e.target.value && setM(e.target.value)} /></Field>
        <div className="ml-auto"><ExportBtn onClick={() => exportXlsx(`Bang-cong_${m}`, [{ name: 'Tổng hợp', rows: [['Lái xe', 'Ngày đi làm', 'Đi muộn', 'Về sớm', 'Sai vị trí/không GPS', 'Nghỉ phép', 'Vắng', 'Tổng giờ'], ...rows.map((r) => [r.d.name, r.present, r.late, r.early, r.far, r.lv, r.absent, Math.round(r.hrs * 10) / 10])] }, { name: 'Chi tiết', rows: [['Ngày', 'Lái xe', 'Vào', 'Ra', 'Cờ'], ...rows.flatMap((r) => r.a.map((x) => [x.date, r.d.name, x.checkIn ?? '', x.checkOut ?? '', [...x.inFlags, ...x.outFlags].filter((f) => f !== 'ok').map((f) => FLAG[f].label).join(', ')]))] }])} /></div></Toolbar>
      {!one ? <DataTable rows={rows} importable={false} empty="Chưa có lái xe" cols={[{ h: 'Lái xe', r: (r) => <b>{r.d.name}</b> }, { h: 'Ngày đi làm', num: true, r: (r) => r.present }, { h: 'Đi muộn', num: true, r: (r) => r.late || '' }, { h: 'Về sớm', num: true, r: (r) => r.early || '' }, { h: 'Sai vị trí', num: true, r: (r) => r.far || '' }, { h: 'Nghỉ phép', num: true, r: (r) => r.lv || '' }, { h: 'Vắng', num: true, r: (r) => r.absent ? <span className="text-[var(--bad)] font-semibold">{r.absent}</span> : '' }, { h: 'Tổng giờ', num: true, r: (r) => num(r.hrs, 1) }]} />
        : <><div className="grid grid-cols-3 lg:grid-cols-6 gap-2">{[['Đi làm', one.present], ['Đi muộn', one.late], ['Về sớm', one.early], ['Sai vị trí', one.far], ['Nghỉ phép', one.lv], ['Vắng', one.absent]].map(([l, v]) => <div key={l} className="card p-2.5"><div className="text-[12px] text-muted">{l}</div><div className="text-[18px] font-bold">{v}</div></div>)}</div>
          <DataTable rows={[...days].reverse()} importable={false} cols={[{ h: 'Ngày', r: (x) => viDate(x) }, { h: 'Vào', r: (x) => one.a.find((a) => a.date === x)?.checkIn ?? (leaveOn(one.d.id, x) ? <span className="pill pill-warn">{LEAVE_TYPE[leaveOn(one.d.id, x)!.type]}</span> : new Date(x).getDay() === 0 ? <span className="text-muted">Chủ nhật</span> : <span className="pill pill-mute">Không chấm</span>) }, { h: 'Ra', r: (x) => one.a.find((a) => a.date === x)?.checkOut ?? '' }, { h: 'Nơi chấm', r: (x) => one.a.find((a) => a.date === x)?.inPlace ?? '' }, { h: 'Cờ', r: (x) => { const a = one.a.find((y) => y.date === x); return a ? [...a.inFlags, ...a.outFlags].filter((f) => f !== 'ok').map((f) => <span key={f} className={`pill ${FLAG[f].cls} mr-1`}>{FLAG[f].label}</span>) : '' } }]} /></>}
    </div>
  )
}

function DriverParams() {
  const nav = useNavigate()
  return (
    <div className="grid gap-3 lg:grid-cols-2 max-w-[1100px]">
      <Card title="Giới hạn giờ lái (theo luật)"><Info rows={[['Lái liên tục tối đa', fmtH(LIMIT.cont)], ['Nghỉ tối thiểu để tính lại', '15 phút'], ['Tối đa trong ngày', fmtH(LIMIT.day)], ['Tối đa trong tuần', fmtH(LIMIT.week)]]} /><Note>Hệ thống báo lái xe và người điều xe trước khi chạm ngưỡng.</Note></Card>
      <Card title="Điểm an toàn & thưởng KPI"><p className="text-[13px] mb-2">Trọng số các tiêu chí (dầu, giờ lái, kiểm tra xe, đúng giờ, sự cố…), mức thưởng theo điểm và số chuyến tối thiểu.</p><button type="button" className="btn-primary btn-md" onClick={() => nav('/owner/lai-xe/diem-an-toan', { viewTransition: true })}><ShieldCheck className="w-4 h-4" />Chỉnh trọng số & mức thưởng</button></Card>
      <Card title="Lương & phụ cấp"><p className="text-[13px] mb-2">Lương chuyến lấy theo bảng giá tuyến (Khách hàng › Tuyến & bảng giá). Phụ cấp cố định, lương đóng BHXH đặt riêng từng lái xe trong form “Sửa lái xe”.</p><button type="button" className="btn-ghost btn-md" onClick={() => nav('/owner/khach-hang/tuyen', { viewTransition: true })}>Mở bảng giá tuyến</button></Card>
    </div>
  )
}
