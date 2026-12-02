// Lái xe: chấm công (selfie + GPS, bản đồ, cờ đi muộn/ngoài vị trí) · Lương + VietQR · Ứng lương · Nghỉ phép · Báo cáo đội.
import { useMemo, useState } from 'react'
import { CalendarCheck, Clock, MapPinOff, UserX, Users } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, ExportBtn, exportXlsx, Field, Kpi, Select, Tabs, Toolbar, useTab } from '../../ui/ops'
import { HoldButton, Photo, Sheet, toast } from '../../ui/kit'
import { MapView } from '../../ui/LazyMaps'
import { num, todayISO, tr, viDate } from '../../core/format'
import { payslip, tripCost } from '../finance/calc'
import { Advances } from '../finance/CashPage'
import { addPayItem, decideLeave, FLAG, LEAVE_ST, LEAVE_TYPE , PI_LABEL } from './service'
import PayrollBoard from './PayrollBoard'
import { DriveHours, Scores } from '../drive/OwnerDrive'
import { can } from '../../core/perm'
import type { PayItem, Vehicle } from '../../core/types'

const TABS = ['cham-cong', 'gio-lai', 'diem-lai', 'luong', 'ung-luong', 'nghi-phep', 'bao-cao-doi'] as const
export default function HrPage() {
  const { s } = useOwnerCtx()
  const [tab, setTab] = useTab<typeof TABS[number]>('cham-cong', TABS)
  return (
    <div className="py-3">
      <Tabs v={tab} on={setTab} label="Nhân sự lái xe" tabs={[{ k: 'cham-cong', label: 'Chấm công' }, { k: 'gio-lai', label: 'Giờ lái' }, { k: 'diem-lai', label: 'Điểm lái an toàn' }, { k: 'luong', label: 'Bảng lương & duyệt' }, { k: 'ung-luong', label: 'Yêu cầu chi tiền', cnt: s.advances.filter((a) => a.kind !== 'chi-phi' && (a.status === 'cho' || a.status === 'duyet')).length }, { k: 'nghi-phep', label: 'Nghỉ phép', cnt: s.leaves.filter((l) => l.status === 'cho').length }, { k: 'bao-cao-doi', label: 'Báo cáo đội' }]} />
      {tab === 'cham-cong' && <Attendance />}{tab === 'gio-lai' && <DriveHours />}{tab === 'diem-lai' && <Scores />}{tab === 'luong' && <PayrollTab />}{tab === 'ung-luong' && <Advances fixedKind="staff" />}{tab === 'nghi-phep' && <Leaves />}{tab === 'bao-cao-doi' && <Team />}
    </div>
  )
}
function Attendance() {
  const { s } = useOwnerCtx()
  const [d, setD] = useState(todayISO()), [map, setMap] = useState(() => matchMedia('(min-width: 1024px)').matches), [sel, setSel] = useState<string | null>(null)
  const rows = s.drivers.map((dr) => ({ dr, a: s.attendance.find((x) => x.driverId === dr.id && x.date === d), lv: s.leaves.find((l) => l.driverId === dr.id && l.status === 'duyet' && l.from <= d && l.to >= d) }))
  const present = rows.filter((x) => x.a?.checkIn), late = present.filter((x) => x.a!.inFlags.includes('late')), far = present.filter((x) => x.a!.inFlags.includes('far') || x.a!.inFlags.includes('no-gps'))
  const pts = present.filter((x) => x.a!.inLat != null).map((x) => ({ id: x.dr.id, plate: x.dr.name.split(' ').slice(-2).join(' '), lat: x.a!.inLat!, lng: x.a!.inLng!, status: x.a!.inFlags.includes('far') ? 'warning' : x.a!.inFlags.includes('late') ? 'stopped' : 'running', routeLabel: `Vào ${x.a!.checkIn} · ${x.a!.inPlace ?? ''}`, speed: 0, driverId: undefined }) as unknown as Vehicle)
  const cur = sel ? rows.find((x) => x.dr.id === sel) : null
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-3">
        <Kpi icon={CalendarCheck} color="#16a34a" label="Đã chấm công" value={`${present.length}/${s.drivers.length}`} sub={viDate(d)} />
        <Kpi icon={Clock} color="#ea580c" label="Đi muộn" value={late.length} sub={late.slice(0, 2).map((x) => x.dr.name.split(' ').pop()).join(', ')} />
        <Kpi icon={MapPinOff} color="#dc2626" label="Ngoài vị trí / không GPS" value={far.length} />
        <Kpi icon={UserX} color="#64748b" label="Chưa chấm / nghỉ" value={`${rows.filter((x) => !x.a?.checkIn && !x.lv).length} / ${rows.filter((x) => x.lv).length}`} />
      </div>
      <Toolbar><Field label="Ngày"><input type="date" className="input !w-[160px]" value={d} max={todayISO()} onChange={(e) => e.target.value && setD(e.target.value)} /></Field>
        <button type="button" className="btn-ghost btn-md" onClick={() => setMap(!map)}>{map ? 'Ẩn bản đồ' : 'Xem bản đồ vị trí chấm công'}</button>
        <div className="ml-auto"><ExportBtn onClick={() => { const m = d.slice(0, 7), list = s.attendance.filter((a) => a.date.startsWith(m)); exportXlsx(`Cham-cong_${m}`, [{ name: 'Chấm công', rows: [['Ngày', 'Lái xe', 'Giờ vào', 'Nơi vào', 'Cờ vào', 'Giờ ra', 'Nơi ra', 'Cờ ra'], ...list.sort((a, b) => a.date.localeCompare(b.date)).map((a) => [viDate(a.date), s.drivers.find((x) => x.id === a.driverId)?.name ?? '', a.checkIn ?? '', a.inPlace ?? '', a.inFlags.map((f) => FLAG[f].label).join(', '), a.checkOut ?? '', a.outPlace ?? '', a.outFlags.map((f) => FLAG[f].label).join(', ')])] }]) }} label="Xuất Excel tháng" /></div></Toolbar>
      <div className={`grid gap-3 ${map ? 'xl:grid-cols-[1fr_1fr]' : ''}`}>
        <DataTable rows={rows} onRow={(x) => x.a && setSel(x.dr.id)} cols={[
          { h: 'Lái xe', r: (x) => <b>{x.dr.name}</b> }, { h: 'Ảnh', r: (x) => x.a?.inPhoto ? <Photo id={x.a.inPhoto} className="w-9 h-9 rounded-full" alt="" /> : '—' },
          { h: 'Vào', r: (x) => x.lv ? <span className="pill pill-warn">{LEAVE_TYPE[x.lv.type]}</span> : x.a?.checkIn ?? <span className="pill pill-mute">Chưa chấm</span> },
          { h: 'Ra', r: (x) => x.a?.checkOut ?? '—' }, { h: 'Nơi chấm', r: (x) => x.a?.inPlace ?? '' },
          { h: 'Cờ', r: (x) => <span className="inline-flex gap-1">{x.a?.inFlags.filter((f) => f !== 'ok').map((f) => <span key={f} className={`pill ${FLAG[f].cls}`}>{FLAG[f].label}</span>)}{x.a?.outFlags.filter((f) => f === 'early' || f === 'far').map((f) => <span key={'o' + f} className={`pill ${FLAG[f].cls}`}>Ra: {FLAG[f].label}</span>)}</span> },
        ]} />
        {map && <div className="card overflow-hidden h-[240px] sm:h-[280px] lg:h-[340px] min-w-0"><MapView fit vehicles={pts} center={pts[0] ? [pts[0].lng, pts[0].lat] : [106.2, 21.0]} zoom={7.4} /></div>}
      </div>
      <Sheet open={!!cur} onClose={() => setSel(null)} title={cur ? `${cur.dr.name} · ${viDate(d)}` : ''}>
        {cur?.a && <div className="grid grid-cols-2 gap-3 text-[13px]">{(['in', 'out'] as const).map((k) => { const a = cur.a!, t = k === 'in' ? a.checkIn : a.checkOut, ph = k === 'in' ? a.inPhoto : a.outPhoto, lat = k === 'in' ? a.inLat : a.outLat, lng = k === 'in' ? a.inLng : a.outLng, fl = k === 'in' ? a.inFlags : a.outFlags; return (
          <div key={k} className="space-y-1.5"><b>{k === 'in' ? 'Vào ca' : 'Ra ca'} {t ?? '—'}</b><Photo id={ph} className="w-full aspect-[3/4] rounded-xl" alt="Ảnh chấm công" /><div className="flex flex-wrap gap-1">{fl.map((f) => <span key={f} className={`pill ${FLAG[f].cls}`}>{FLAG[f].label}</span>)}</div>
            <span className="block text-muted">{k === 'in' ? a.inPlace : a.outPlace}</span>{lat != null && <a className="text-primary font-semibold hit inline-block" href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`} target="_blank" rel="noopener noreferrer">Mở vị trí trên bản đồ</a>}</div>) })}</div>}
      </Sheet>
    </>
  )
}
function PayrollTab() { const [add, setAdd] = useState(false), m = todayISO().slice(0, 7); return <><PayrollBoard onPayItem={() => setAdd(true)} /><PayItemSheet open={add} onClose={() => setAdd(false)} month={m} /></> }
function PayItemSheet({ open, onClose, month }: { open: boolean; onClose: () => void; month: string }) {
  const { s, user } = useOwnerCtx()
  const [p, setP] = useState({ driverId: '', type: 'thuong' as PayItem['type'], amount: '', note: '' })
  return <Sheet open={open} onClose={onClose} title={`Khoản lương tháng ${month.slice(5)}`}>
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const a = Number(p.amount.replace(/\D/g, '')); const d = p.driverId || s.drivers[0]?.id; if (!a || !p.note) return toast('Nhập số tiền và lý do', 'err'); addPayItem(s, { driverId: d, month, type: p.type, amount: a, note: p.note }, user.name); toast('Đã thêm'); setP({ ...p, amount: '', note: '' }); onClose() }}>
      <Field label="Lái xe"><select className="input" value={p.driverId} onChange={(e) => setP({ ...p, driverId: e.target.value })}>{s.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
      <div className="grid grid-cols-2 gap-2"><Field label="Loại"><select className="input" value={p.type} onChange={(e) => setP({ ...p, type: e.target.value as PayItem['type'] })}>{(['thuong', 'phat', 'phu_cap', 'tang_ca'] as const).map((k) => <option key={k} value={k}>{PI_LABEL[k]}</option>)}</select></Field><Field label="Số tiền"><input className="input" inputMode="numeric" value={p.amount} onChange={(e) => setP({ ...p, amount: e.target.value })} /></Field></div>
      <Field label="Lý do"><input className="input" value={p.note} onChange={(e) => setP({ ...p, note: e.target.value })} placeholder="VD: Thưởng tiết kiệm dầu tháng" /></Field>
      <button className="btn-primary btn-md w-full">Lưu</button></form></Sheet>
}
function Leaves() {
  const { s, user } = useOwnerCtx()
  const [st, setSt] = useState('cho')
  const rows = s.leaves.filter((l) => !st || l.status === st).sort((a, b) => b.from.localeCompare(a.from))
  const canAct = can(s.tenant, user, 'a:leave')
  return (
    <>
      <Toolbar><Select label="Trạng thái" value={st} on={setSt} all="Tất cả" opts={Object.entries(LEAVE_ST).map(([k, v]) => ({ v: k, l: v.label }))} /><p className="text-[12.5px] text-muted">Đơn đã duyệt hiện trên lịch điều xe; giao lệnh cho lái xe đang nghỉ sẽ được cảnh báo.</p></Toolbar>
      <DataTable rows={rows} empty="Không có đơn" cols={[
        { h: 'Lái xe', r: (l) => <b>{s.drivers.find((d) => d.id === l.driverId)?.name}</b> }, { h: 'Loại', r: (l) => LEAVE_TYPE[l.type] }, { h: 'Từ', r: (l) => viDate(l.from) }, { h: 'Đến', r: (l) => viDate(l.to) },
        { h: 'Số ngày', num: true, r: (l) => num(l.days, 1) }, { h: 'Lý do', r: (l) => <span className="whitespace-normal inline-block min-w-[180px]">{l.reason}</span> }, { h: 'Trạng thái', r: (l) => <span className={`pill ${LEAVE_ST[l.status].cls}`}>{LEAVE_ST[l.status].label}</span> },
        { h: '', r: (l) => canAct && l.status === 'cho' ? <span className="inline-flex gap-1.5"><button type="button" className="btn-primary btn-sm" onClick={() => { decideLeave(s, l.id, true, user.name); toast('Đã duyệt') }}>Duyệt</button><HoldButton label="Giữ để từ chối" className="btn-ghost btn-sm text-[var(--bad)]" onConfirm={() => { decideLeave(s, l.id, false, user.name, 'Thiếu lái xe thay thế'); toast('Đã từ chối') }}>Từ chối</HoldButton></span> : l.decidedBy ? <span className="text-muted text-[12px]">{l.decidedBy}</span> : null },
      ]} />
    </>
  )
}
function Team() {
  const { s, user } = useOwnerCtx()
  const [m, setM] = useState(todayISO().slice(0, 7)), [br, setBr] = useState(user.role === 'manager' ? user.branch ?? '' : '')
  const rows = useMemo(() => s.drivers.filter((d) => !br || d.branch === br).map((d) => {
    const p = payslip(s, d.id, m), rev = p.trips.reduce((a, t) => a + t.revenue, 0), gross = p.trips.reduce((a, t) => a + tripCost(s, t, 'actual').gross, 0)
    const veh = s.vehicles.find((v) => v.id === d.vehicleId), held = s.advances.filter((a) => a.driverId === d.id && a.kind === 'chi-phi' && (a.status === 'da_ung' || a.status === 'cho_qt')).reduce((a, x) => a + x.amount, 0)
    const assets = s.assets.filter((a) => a.vehicleId === d.vehicleId && a.status === 'active').reduce((a, x) => a + x.qty * x.unitValue, 0), leave = s.leaves.filter((l) => l.driverId === d.id && l.status === 'duyet' && l.from.startsWith(m)).reduce((a, l) => a + l.days, 0)
    return { d, p, rev, gross, veh, held, assets, leave }
  }), [s, m, br])
  type R = typeof rows[number]
  const S = (f: (x: R) => number) => rows.reduce((a, x) => a + f(x), 0)
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-3">
        <Kpi icon={Users} color="#1d6ff2" label="Lái xe" value={rows.length} sub={br || 'Tất cả nhánh'} /><Kpi icon={CalendarCheck} color="#16a34a" label="Chuyến / km" value={`${num(S((x) => x.p.trips.length))}`} sub={`${num(S((x) => x.p.km))} km`} />
        <Kpi icon={Clock} color="#ea580c" label="Lần đi muộn" value={S((x) => x.p.late)} sub={`Nghỉ ${num(S((x) => x.leave), 1)} ngày`} /><Kpi icon={UserX} color="#7c3aed" label="Tạm ứng đang giữ" value={tr(S((x) => x.held))} />
      </div>
      <Toolbar><Field label="Tháng"><input type="month" className="input !w-[170px]" value={m} onChange={(e) => e.target.value && setM(e.target.value)} /></Field>
        {(s.tenant.profile?.branches?.length ?? 0) > 0 && <Select label="Nhánh" value={br} on={setBr} all="Tất cả" opts={s.tenant.profile!.branches.map((b) => ({ v: b, l: b }))} />}
        <div className="ml-auto"><ExportBtn onClick={() => exportXlsx(`Bao-cao-doi-lai-xe_${m}`, [{ name: 'Đội lái xe', rows: [['Lái xe', 'Xe', 'Chuyến', 'Km', 'Tấn', 'Doanh thu', 'Lãi gộp', 'Ngày công', 'Đi muộn', 'Nghỉ (ngày)', 'Lương chuyến', 'Thực lĩnh', 'Tạm ứng đang giữ', 'Tài sản đang giữ'], ...rows.map((x) => [x.d.name, x.veh?.plate ?? '', x.p.trips.length, x.p.km, +x.p.tons.toFixed(1), x.rev, Math.round(x.gross), x.p.days, x.p.late, x.leave, x.p.tripPay, x.p.net, x.held, x.assets])] }])} /></div></Toolbar>
      <DataTable rows={rows} foot cols={[
        { h: 'Lái xe', r: (x) => <b>{x.d.name}</b>, f: 'Cộng' }, { h: 'Xe', r: (x) => x.veh?.plate ?? '—' }, { h: 'Chuyến', num: true, r: (x) => x.p.trips.length, f: num(S((x) => x.p.trips.length)) }, { h: 'Km', num: true, r: (x) => num(x.p.km), f: num(S((x) => x.p.km)) },
        { h: 'Doanh thu', num: true, r: (x) => tr(x.rev), f: tr(S((x) => x.rev)) }, { h: 'Lãi gộp', num: true, r: (x) => <b className={x.gross < 0 ? 'text-[var(--bad)]' : 'text-[var(--ok)]'}>{tr(x.gross)}</b>, f: tr(S((x) => x.gross)) },
        { h: 'Ngày công', num: true, r: (x) => x.p.days }, { h: 'Đi muộn', num: true, r: (x) => x.p.late ? <span className="pill pill-warn">{x.p.late}</span> : '—' }, { h: 'Nghỉ', num: true, r: (x) => x.leave ? num(x.leave, 1) : '—' },
        { h: 'Thực lĩnh', num: true, r: (x) => num(x.p.net), f: num(S((x) => x.p.net)) }, { h: 'Tạm ứng giữ', num: true, r: (x) => x.held ? num(x.held) : '—' }, { h: 'Tài sản giữ', num: true, r: (x) => tr(x.assets) },
      ]} />
    </>
  )
}
