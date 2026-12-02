// Tham số & cài đặt: chung · thông tin công ty (in trên chứng từ) · tham số tính toán · người dùng & phân quyền · thông báo & âm thanh · chạy song song.
import { PrevRow, Studio } from '../../ui/Studio'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Bell, Building2, CheckSquare, KeyRound, Settings2, SlidersHorizontal, UserPlus, Volume2 } from 'lucide-react'
import { useOwnerCtx } from './ctx'
import { addStaff, getDB, patchUser, phoneOk, phoneTaken, setUserPassword, update } from '../../core/store'
import { pwRule } from '../../core/auth'
import { viDate, initials } from '../../core/format'
import type { CompanyProfile, Params, Role } from '../../core/types'
import InstallGuide from '../../pwa/InstallGuide'
import { Group, Row, Sheet, Slider, Toggle, toast } from '../../ui/kit'
import { AppGroup, AppearanceGroup } from '../../ui/settings'
import { Field, Tabs, useTab } from '../../ui/ops'
import { DEFAULT_PERMS, PERMS, ROLE_COLOR, ROLE_LABEL, can, permsOf } from '../../core/perm'
import { DEFAULT_PARAMS, params as P } from '../../modules/finance/calc'
import { LEVEL, chime, enablePush, inQuiet, vibrate } from '../../core/notify'
import { setPrefs, usePrefs } from '../../core/prefs'
import type { NoticeLevel } from '../../core/types'

const TABS = ['chung', 'cong-ty', 'tham-so', 'phan-quyen', 'thong-bao', 'song-song'] as const
export default function SettingsPage() {
  const [tab, setTab] = useTab('chung', TABS)
  return (
    <div className=" pt-1">
      <Tabs v={tab} on={setTab} tabs={[{ k: 'chung', label: 'Chung', icon: Settings2 }, { k: 'cong-ty', label: 'Thông tin công ty', icon: Building2 }, { k: 'tham-so', label: 'Tham số tính toán', icon: SlidersHorizontal }, { k: 'phan-quyen', label: 'Người dùng & phân quyền', icon: KeyRound }, { k: 'thong-bao', label: 'Thông báo & âm thanh', icon: Bell }, { k: 'song-song', label: 'Chạy song song', icon: CheckSquare }]} />
      <div className="mt-3">{tab === 'chung' ? <General /> : tab === 'cong-ty' ? <Company /> : tab === 'tham-so' ? <ParamsTab /> : tab === 'phan-quyen' ? <Perms /> : tab === 'thong-bao' ? <NotifyTab /> : <Parallel />}</div>
    </div>
  )
}
export function General() {
  const { s, tenantId } = useOwnerCtx(), nav = useNavigate()
  const users = getDB().users.filter((u) => u.tenantId === tenantId)
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="space-y-4 min-w-0"><AppearanceGroup reminders />
        <Group title="Doanh nghiệp"><Row icon={Building2} color="#1d5fe0" title={s.tenant.profile?.legalName ?? s.tenant.name} desc={`Tạo ngày ${viDate(s.tenant.createdAt)} · ${s.vehicles.length} xe · ${s.drivers.length} lái xe`} />
          <Row icon={KeyRound} color="#0f766e" title={`Người dùng (${users.length})`} desc="Thêm nhân viên, công nhân; phân quyền theo vai trò" onClick={() => nav('/owner/cai-dat/nguoi-dung')} /></Group></div>
      <div className="space-y-4 min-w-0"><AppGroup /><InstallGuide showApk /></div>
    </div>
  )
}
const EMPTY: CompanyProfile = { legalName: '', shortName: '', taxCode: '', address: '', phone: '', email: '', bankAccount: '', bankName: '', director: '', chiefAccountant: '', cashier: '', branches: [] }
async function logoData(f: File) { const b = await createImageBitmap(f), k = Math.min(1, 256 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/png') }
export function Company() {
  const { s, user } = useOwnerCtx(), [p, setP] = useState<CompanyProfile>({ ...EMPTY, ...s.tenant.profile }), edit = can(s.tenant, user, 'a:users')
  const F = (k: keyof CompanyProfile, l: string, cls = '') => <Field label={l} className={cls}><input className="input" disabled={!edit} value={String(p[k] ?? '')} onChange={(e) => setP({ ...p, [k]: e.target.value })} /></Field>
  const save = () => { update((d) => { const t = d.tenants.find((x) => x.id === s.tenant.id); if (t) t.profile = p }); toast('Đã lưu thông tin công ty') }
  return <Studio inline title="Thông tin công ty" testId="studio-cong-ty" onSubmit={edit ? save : undefined}
    steps={[
      { k: 'phap-ly', label: 'Pháp lý', groups: [{ k: 'ten', label: 'Tên & mã số thuế', hint: 'In ở đầu mọi chứng từ', body: <><div className="span-all flex items-center gap-3">{p.logo ? <img src={p.logo} alt="Logo" className="w-16 h-16 object-contain rounded-xl border border-line bg-white" /> : <div className="w-16 h-16 rounded-xl bg-[#0b2a5b] text-white grid place-items-center font-extrabold">{initials(p.legalName || p.shortName || 'LG')}</div>}
        {edit && <label className="btn-ghost btn-md cursor-pointer">Đổi logo<input type="file" hidden accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setP({ ...p, logo: await logoData(f) }) }} /></label>}</div>{F('legalName', 'Tên pháp lý', 'span-all')}{F('shortName', 'Tên viết tắt')}{F('taxCode', 'Mã số thuế')}</> }] },
      { k: 'lien-he', label: 'Liên hệ', groups: [{ k: 'dia-chi', label: 'Địa chỉ & liên hệ', body: <>{F('address', 'Địa chỉ', 'span-all')}{F('phone', 'Điện thoại')}{F('email', 'Email')}</> }, { k: 'chi-nhanh', label: 'Chi nhánh / bãi xe', hint: 'Dùng để lọc xe, lái xe, khách theo nhánh', body: <><Field label="Chi nhánh / bãi xe (cách nhau dấu phẩy)" className="span-all"><input className="input" disabled={!edit} value={p.branches.join(', ')} onChange={(e) => setP({ ...p, branches: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /></Field></> }] },
      { k: 'ngan-hang', label: 'Ngân hàng', groups: [{ k: 'tk', label: 'Tài khoản nhận tiền', hint: 'In trên phiếu thu, đối chiếu công nợ, báo giá', body: <>{F('bankAccount', 'Số tài khoản')}{F('bankName', 'Ngân hàng')}</> }] },
      { k: 'ky-ten', label: 'Người ký', groups: [{ k: 'chuc-danh', label: 'Người ký chứng từ', cols: 3, body: <>{F('director', 'Giám đốc')}{F('chiefAccountant', 'Kế toán trưởng')}{F('cashier', 'Thủ quỹ')}</> }] },
    ]}
    preview={<div data-preview="cong-ty" className="space-y-3"><div className="flex items-start gap-3 pb-3 border-b border-line">{p.logo ? <img src={p.logo} alt="" className="w-12 h-12 object-contain rounded-lg border border-line bg-white" /> : <div className="w-12 h-12 rounded-lg bg-[#0b2a5b] text-white grid place-items-center font-extrabold text-[13px]">{initials(p.legalName || p.shortName || 'LG')}</div>}
      <div className="min-w-0 text-[12px] leading-snug"><b className="block text-[13.5px] uppercase text-ink">{p.legalName || s.tenant.name}</b>{p.address && <span className="block text-muted">{p.address}</span>}<span className="block text-muted">{[p.taxCode && `MST ${p.taxCode}`, p.phone && `ĐT ${p.phone}`].filter(Boolean).join(' · ')}</span></div></div>
      <div className="text-center"><div className="eyebrow">Mẫu đầu chứng từ</div><b className="text-[15px] text-ink">PHIẾU THU</b></div>
      <div><PrevRow l="Tài khoản" v={p.bankAccount ? `${p.bankAccount} · ${p.bankName || ''}` : '—'} /><PrevRow l="Giám đốc" v={p.director || '—'} /><PrevRow l="Kế toán trưởng" v={p.chiefAccountant || '—'} /><PrevRow l="Thủ quỹ" v={p.cashier || '—'} /><PrevRow l="Chi nhánh" v={p.branches.length ? p.branches.join(', ') : '—'} /></div></div>}
    footer={edit ? <button className="btn-primary btn-md min-w-[140px]">Lưu</button> : undefined} />
}
/** Tham số tính toán — mỗi mục chỉ hiện nhóm tham số của mình (keys). */
export function ParamsTab({ keys, note }: { keys?: (keyof Params)[]; note?: string } = {}) {
  const { s, user } = useOwnerCtx(), [p, setP] = useState<Params>(P(s)), edit = can(s.tenant, user, 'a:users') || can(s.tenant, user, 'm:cai-dat')
  const N = (k: keyof Params, l: string, hint: string, step = 1) => keys && !keys.includes(k) ? null : <Field key={k} label={l}><input type="number" inputMode="decimal" step={step} className="input" disabled={!edit} value={Number(p[k] ?? 0)} onChange={(e) => setP({ ...p, [k]: Number(e.target.value) })} /><span className="text-[11.5px] text-muted font-normal">{hint}</span></Field>
  return (
    <div className="card p-4 max-w-[900px]">
      {note && <p className="text-[13px] text-muted mb-3">{note}</p>}
      <div className="grid sm:grid-cols-2 gap-3">
        {N('fuelPrice', 'Giá dầu mặc định (đ/lít)', 'Dùng khi lần đổ dầu không ghi giá; tính định mức chi phí')}
        {N('fuelTolerancePct', 'Dung sai dầu so định mức (%)', 'Vượt mức này → cảnh báo hao dầu')}
        {N('minMarginPct', 'Biên lợi nhuận tối thiểu (%)', 'Dùng tính giá cước tối thiểu theo tuyến & cảnh báo chuyến lỗ')}
        {N('repairPerKm', 'Định mức sửa chữa (đ/km)', 'Phân bổ sửa chữa nhỏ vào giá vốn tuyến')}
        {N('mgmtMonthly', 'Chi phí quản lý cố định/tháng (đ)', '0 = lấy theo phiếu chi “Chi phí quản lý” thực tế')}
        {N('blockOverdueDays', 'Chặn nhận chuyến khi nợ quá hạn (ngày)', 'Khách nợ quá số ngày này: chỉ chủ doanh nghiệp được tạo lệnh mới')}
      </div>
      {edit && <div className="flex gap-2 mt-3"><button type="button" className="btn-primary btn-md" onClick={() => { update((d) => { const t = d.tenants.find((x) => x.id === s.tenant.id); if (t) t.params = keys ? { ...P(s), ...t.params, ...Object.fromEntries(keys.map((k) => [k, p[k]])) } as Params : p }); toast('Đã lưu tham số') }}>Lưu</button><button type="button" className="btn-ghost btn-md" onClick={() => setP(keys ? { ...p, ...Object.fromEntries(keys.map((k) => [k, DEFAULT_PARAMS[k]])) } : { ...DEFAULT_PARAMS, notifyEmail: p.notifyEmail, zaloOA: p.zaloOA })}>Về mặc định</button></div>}
    </div>
  )
}
const ROLES: Role[] = ['owner', 'manager', 'accountant', 'dispatcher', 'driver']
export function Perms() {
  const { s, user, tenantId } = useOwnerCtx(), edit = can(s.tenant, user, 'a:users'), [inv, setInv] = useState(false), [rp, setRp] = useState<string | null>(null)
  const users = getDB().users.filter((u) => u.tenantId === tenantId)
  const editable: Role[] = ['manager', 'accountant', 'dispatcher']
  const toggle = (r: Role, k: string) => update((d) => { const t = d.tenants.find((x) => x.id === tenantId)!; const cur = new Set(permsOf(t, r)); if (cur.has(k)) cur.delete(k); else cur.add(k); t.perms = { ...t.perms, [r]: PERMS.map((p) => p.key).filter((x) => cur.has(x)) } })
  const groups = [...new Set(PERMS.map((p) => p.group))]
  return (
    <div className="grid xl:grid-cols-[1fr_380px] gap-4 items-start">
      <div className="min-w-0"><h3 className="font-bold text-ink text-[13px] uppercase tracking-wide mb-1.5">Ma trận phân quyền theo vai trò</h3>
        <div className="tbl-wrap card !p-0 overflow-auto max-h-[70vh]"><table className="tbl"><thead><tr><th className="sc text-left">Màn hình / thao tác</th>{ROLES.map((r) => <th key={r}><span className="inline-flex items-center gap-1"><i className="w-2 h-2 rounded-full" style={{ background: ROLE_COLOR[r] }} />{ROLE_LABEL[r]}</span></th>)}</tr></thead>
          <tbody>{groups.map((g) => [<tr key={g} className="hl"><td className="sc strong" colSpan={ROLES.length + 1}>{g}</td></tr>, ...PERMS.filter((p) => p.group === g).map((p) => <tr key={p.key}><td className="sc">{p.label}</td>{ROLES.map((r) => { const on = permsOf(s.tenant, r).includes(p.key), lock = !edit || !editable.includes(r); return <td key={r} className="text-center !py-0"><label className="inline-grid place-items-center w-11 h-11 cursor-pointer"><input type="checkbox" className="w-5 h-5 accent-[var(--color-primary)]" aria-label={`${ROLE_LABEL[r]} – ${p.label}`} checked={r === 'driver' ? false : on} disabled={lock} onChange={() => toggle(r, p.key)} /></label></td> })}</tr>)])}</tbody></table></div>
        <p className="text-[12.5px] text-muted mt-2">Chủ doanh nghiệp luôn có toàn quyền. Công nhân dùng màn hình công nhân riêng (chỉ thấy lệnh, chi phí, tạm ứng, chấm công, lương, tài sản của chính mình). {edit && <button type="button" className="underline text-primary" onClick={() => update((d) => { const t = d.tenants.find((x) => x.id === tenantId)!; t.perms = { ...DEFAULT_PERMS } })}>Khôi phục mặc định</button>}</p></div>
      <div className="min-w-0"><div className="flex items-center justify-between mb-1.5"><h3 className="font-bold text-ink text-[13px] uppercase tracking-wide">Người dùng ({users.length})</h3>{edit && <button type="button" className="btn-primary btn-sm" onClick={() => setInv(true)}><UserPlus className="w-4 h-4" />Thêm người dùng</button>}</div>
        <div className="card divide-y divide-line">{users.map((u) => <div key={u.id} className="flex items-center gap-2 p-2.5 min-h-[52px]"><span className="w-8 h-8 rounded-full grid place-items-center text-white text-[12px] font-bold shrink-0" style={{ background: ROLE_COLOR[u.role] }}>{u.name.split(' ').slice(-1)[0][0]}</span><span className="flex-1 min-w-0"><b className="block text-[13.5px] text-ink truncate">{u.name}</b><span className="block text-[12px] text-muted truncate">{u.phone ?? '—'}{u.branch ? ` · ${u.branch}` : ''}</span></span>
          {edit && u.role !== 'owner' && u.id !== user.id ? <select aria-label={`Vai trò của ${u.name}`} className="input !w-auto !min-h-11 text-[13px]" value={u.role} onChange={(e) => { patchUser(u.id, { role: e.target.value as Role }).then(() => toast('Đã đổi vai trò')).catch((x) => toast(String(x.message || x), 'err')) }}>{ROLES.filter((r) => r !== 'owner' && (r !== 'driver' || u.driverId)).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select> : <span className="pill pill-info">{ROLE_LABEL[u.role]}</span>}
          {edit && u.role !== 'owner' && u.id !== user.id && <button type="button" className={`pill ${u.active === false ? 'pill-bad' : 'pill-ok'}`} onClick={() => { patchUser(u.id, { active: u.active === false }).then(() => toast(u.active === false ? 'Đã mở khoá tài khoản' : 'Đã khoá tài khoản – máy của người này bị đăng xuất')).catch((x) => toast(String(x.message || x), 'err')) }}>{u.active === false ? 'Đã khoá' : 'Hoạt động'}</button>}
          {edit && (u.role !== 'owner' || u.id === user.id) && <button type="button" className="icon-btn" aria-label={`Đặt lại mật khẩu ${u.name}`} title="Đặt lại mật khẩu" onClick={() => setRp(u.id)}><KeyRound className="w-4 h-4" /></button>}</div>)}</div></div>
      <ResetPw id={rp} onClose={() => setRp(null)} />
      <Invite open={inv} onClose={() => setInv(false)} />
    </div>
  )
}
function Invite({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s, tenantId } = useOwnerCtx(), [f, setF] = useState({ name: '', phone: '', password: '', role: 'driver' as Role, driverId: '', vehicleId: '', branch: '' }), [busy, setBusy] = useState(false)
  const freeDrivers = s.drivers.filter((d) => !getDB().users.some((u) => u.driverId === d.id))
  const err = !f.name.trim() ? 'Nhập họ tên' : !phoneOk(f.phone) ? 'Nhập đủ 10 số điện thoại' : phoneTaken(f.phone) ? 'Số này đã có tài khoản' : pwRule(f.password)
  const save = async () => {
    if (err) return toast(err, 'err')
    setBusy(true)
    try {
      await addStaff(tenantId, { name: f.name, phone: f.phone, password: f.password, role: f.role, driverId: f.driverId || undefined, vehicleId: f.vehicleId || undefined, branch: f.branch || undefined })
      toast(`Đã tạo tài khoản ${f.name}. Báo cho họ số điện thoại và mật khẩu ban đầu.`); setF({ name: '', phone: '', password: '', role: f.role, driverId: '', vehicleId: '', branch: '' }); onClose()
    } catch (x) { toast(String((x as Error).message || x), 'err') } finally { setBusy(false) }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Thêm nhân viên / công nhân">
      <form className="grid gap-2.5" autoComplete="off" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <Field label="Vai trò"><select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{ROLES.filter((r) => r !== 'owner').map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></Field>
        <Field label="Họ tên"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Số điện thoại đăng nhập"><input className="input" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="0912 345 678" /></Field>
        <Field label="Mật khẩu ban đầu (tối thiểu 6 ký tự)"><input className="input" type="text" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        {f.role === 'driver' && <>
          {freeDrivers.length > 0 && <Field label="Hồ sơ công nhân"><select className="input" value={f.driverId} onChange={(e) => setF({ ...f, driverId: e.target.value })}><option value="">Tạo hồ sơ lái xe mới</option>{freeDrivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>}
          {!f.driverId && s.vehicles.length > 0 && <Field label="Gán thiết bị (có thể làm sau)"><select className="input" value={f.vehicleId} onChange={(e) => setF({ ...f, vehicleId: e.target.value })}><option value="">— chưa giao xe —</option>{s.vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}</select></Field>}
        </>}
        {(s.tenant.profile?.branches ?? []).length > 0 && <Field label="Chi nhánh (giới hạn báo cáo đội)"><select className="input" value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value })}><option value="">Tất cả</option>{(s.tenant.profile?.branches ?? []).map((b) => <option key={b}>{b}</option>)}</select></Field>}
        <p className="text-[12.5px] text-muted">Mật khẩu được mã hoá trước khi lưu. Người dùng đăng nhập bằng số điện thoại + mật khẩu này trên bất kỳ máy nào – dữ liệu công ty dùng chung, tự đồng bộ.</p>
        <button type="submit" className="btn-primary btn-md" disabled={busy}><UserPlus className="w-4 h-4" />{busy ? 'Đang tạo…' : 'Tạo tài khoản'}</button>
      </form>
    </Sheet>
  )
}
function ResetPw({ id, onClose }: { id: string | null; onClose: () => void }) {
  const u = getDB().users.find((x) => x.id === id), [pw, setPw] = useState('')
  return <Sheet open={!!u} onClose={() => { setPw(''); onClose() }} title={`Đặt lại mật khẩu – ${u?.name ?? ''}`}>
    <form className="grid gap-2.5" onSubmit={async (e) => { e.preventDefault(); const r = pwRule(pw); if (r) return toast(r, 'err'); try { await setUserPassword(id!, pw); toast('Đã đặt mật khẩu mới – các máy đang đăng nhập tài khoản này sẽ phải đăng nhập lại'); setPw(''); onClose() } catch (x) { toast(String((x as Error).message || x), 'err') } }}>
      <Field label="Mật khẩu mới"><input className="input" type="text" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
      <button className="btn-primary btn-md">Lưu mật khẩu</button></form></Sheet>
}
export function NotifyTab() {
  const { s, user } = useOwnerCtx(), pr = usePrefs(), [p, setP] = useState<Params>(P(s)), [msg, setMsg] = useState(''), edit = can(s.tenant, user, 'a:users')
  const test = (l: NoticeLevel) => { chime(l, true); vibrate(l, true) }
  return (
    <div className="grid lg:grid-cols-2 gap-4 items-start">
      <div className="card p-4 space-y-3">
        <h3 className="font-bold text-ink flex items-center gap-2"><Volume2 className="w-5 h-5 text-primary" />Âm thanh & rung trên máy này</h3>
        <div className="flex items-center justify-between gap-3"><span className="text-[14px]">Phát âm báo</span><Toggle on={pr.sound} onChange={(v) => setPrefs({ sound: v })} label="Phát âm báo" /></div>
        <Slider label="Âm lượng" value={pr.volume} onChange={(v) => setPrefs({ volume: v })} suffix="%" />
        <div className="flex items-center justify-between gap-3"><span className="text-[14px]">Rung khi có thông báo</span><Toggle on={pr.haptics} onChange={(v) => setPrefs({ haptics: v })} label="Rung" /></div>
        <div className="flex items-center justify-between gap-3"><span className="text-[14px]">Giờ yên lặng (chỉ báo khẩn mới kêu){inQuiet() && <span className="pill pill-info ml-2">đang yên lặng</span>}</span><Toggle on={pr.quiet} onChange={(v) => setPrefs({ quiet: v })} label="Giờ yên lặng" /></div>
        {pr.quiet && <div className="flex gap-2"><Field label="Từ"><input type="time" className="input" value={pr.quietFrom} onChange={(e) => setPrefs({ quietFrom: e.target.value })} /></Field><Field label="Đến"><input type="time" className="input" value={pr.quietTo} onChange={(e) => setPrefs({ quietTo: e.target.value })} /></Field></div>}
        <div><span className="text-[13px] text-muted">Nghe thử theo mức độ:</span><div className="flex flex-wrap gap-2 mt-1">{(Object.keys(LEVEL) as NoticeLevel[]).map((l) => <button key={l} type="button" className="btn-ghost btn-sm" onClick={() => test(l)}><i className="lv-dot" style={{ background: LEVEL[l].color }} />{LEVEL[l].label}</button>)}</div></div>
        <p className="text-[12px] text-muted">Trên iPhone, âm báo chỉ phát sau lần chạm đầu tiên vào app (quy định của Safari). Thiết bị bật “giảm chuyển động” vẫn rung nhưng không hiệu ứng.</p>
      </div>
      <div className="card p-4 space-y-3">
        <h3 className="font-bold text-ink flex items-center gap-2"><Bell className="w-5 h-5 text-primary" />Kênh nhận thông báo</h3>
        <div className="flex items-center justify-between gap-3"><span className="text-[14px]">Thông báo hệ thống trên máy này (kể cả khi thu nhỏ app)</span><Toggle on={pr.push} onChange={async (v) => { if (!v) { setPrefs({ push: false }); return } const r = await enablePush(); setPrefs({ push: r.ok }); setMsg(r.msg) }} label="Thông báo hệ thống" /></div>
        {msg && <p className="text-[12.5px] text-muted">{msg}</p>}
        <div className="flex items-center justify-between gap-3"><span className="text-[14px]">Thông báo trong app</span><Toggle on={p.notifyInApp} onChange={(v) => setP({ ...p, notifyInApp: v })} label="Trong app" /></div>
        <div className="flex items-center justify-between gap-3"><span className="text-[14px]">Gửi email tóm tắt cảnh báo</span><Toggle on={p.notifyEmailOn} onChange={(v) => setP({ ...p, notifyEmailOn: v })} label="Email" /></div>
        <Field label="Email nhận"><input className="input" type="email" value={p.notifyEmail} disabled={!edit} onChange={(e) => setP({ ...p, notifyEmail: e.target.value })} /></Field>
        <div className="flex items-center justify-between gap-3"><span className="text-[14px]">Gửi Zalo OA cho lái xe/khách</span><Toggle on={p.notifyZaloOn} onChange={(v) => setP({ ...p, notifyZaloOn: v })} label="Zalo" /></div>
        <Field label="Zalo OA ID"><input className="input" value={p.zaloOA} disabled={!edit} onChange={(e) => setP({ ...p, zaloOA: e.target.value })} /></Field>
        <p className="text-[12px] text-muted">Email và Zalo OA cần kết nối máy chủ gửi tin – sẽ bật khi triển khai bản chính thức.</p>
        {edit && <button type="button" className="btn-primary btn-md" onClick={() => { update((d) => { const t = d.tenants.find((x) => x.id === s.tenant.id); if (t) t.params = p }); toast('Đã lưu') }}>Lưu kênh thông báo</button>}
      </div>
    </div>
  )
}
const CHECK = ['Nhập danh mục: khách hàng (kèm nợ đầu kỳ), tuyến, lái xe, đầu kéo, rơ moóc, trạm ETC, nhà cung cấp', 'Nhập số dư đầu kỳ các quỹ (tiền mặt, ngân hàng) và tạm ứng lái xe đang giữ', 'Nhập lốp đang lắp theo xe (km lắp, giá) và tài sản giao theo xe (có ảnh)', 'Khai báo định mức dầu từng xe, giá cước & giá vốn theo tuyến', 'Phân quyền: quản lý, kế toán, điều xe; mời lái xe cài app', 'Hằng ngày: điều xe bằng lệnh trong app, lái xe ghi dầu/ETC/chi phí', 'Hằng tuần: nhập sao kê ngân hàng & ETC, đối soát với sổ sách cũ', 'Cuối tháng: so KQKD, công nợ, quỹ với Excel cũ; ghi lại chênh lệch', 'Sau 1 tháng khớp số liệu: dừng sổ Excel cũ']
export function Parallel() {
  const { s, tenantId } = useOwnerCtx(), key = `fp.parallel.${tenantId}`, [done, setDone] = useState<number[]>(() => JSON.parse(localStorage.getItem(key) ?? '[]')), start = P(s).parallelStart
  const tog = (i: number) => { const n = done.includes(i) ? done.filter((x) => x !== i) : [...done, i]; setDone(n); localStorage.setItem(key, JSON.stringify(n)) }
  return (
    <div className="card p-4 max-w-[900px]">
      <div className="flex flex-wrap items-end gap-3 mb-3"><Field label="Ngày bắt đầu chạy song song"><input type="date" className="input" value={start ?? ''} onChange={(e) => update((d) => { const t = d.tenants.find((x) => x.id === tenantId)!; t.params = { ...P(s), parallelStart: e.target.value } })} /></Field>
        <div className="flex-1 min-w-[200px]"><div className="text-[13px] text-muted mb-1">Tiến độ {done.length}/{CHECK.length}</div><div className="bar"><i style={{ width: `${(done.length / CHECK.length) * 100}%` }} /></div></div></div>
      <ul className="space-y-1.5">{CHECK.map((c, i) => <li key={i}><label className="flex items-start gap-2.5 min-h-11 py-1 cursor-pointer"><input type="checkbox" className="w-5 h-5 mt-0.5 accent-[var(--color-primary)]" checked={done.includes(i)} onChange={() => tog(i)} /><span className={`text-[14px] ${done.includes(i) ? 'line-through text-muted' : 'text-ink'}`}>{c}</span></label></li>)}</ul>
    </div>
  )
}
