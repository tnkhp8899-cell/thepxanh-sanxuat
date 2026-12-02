import KmPlan from '../maintenance/KmPlan'
import { useGpsKm } from '../gps/odo'
import { reminders } from '../ai/reminders'
// QUẢN LÝ XE: tổng quan đội xe + danh sách + trang riêng từng xe (Tổng quan, Giấy tờ, Bảo dưỡng, Nhiên liệu, Chuyến, Chi phí, Lái xe, Lịch sử).
// Gom: sổ dầu, phí cầu đường (ETC/BOT), sửa chữa & phụ tùng & lốp, giấy tờ & phí định kỳ (phí bảo trì đường bộ), chi phí, rơ moóc, giá dầu & tham số.
import { ImportCard } from '../import/ImportPage'
import { lazy, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { BadgeDollarSign, Boxes, CircleDollarSign, Droplets, FileBadge, Fuel, Gauge, LayoutDashboard, List, Pencil, Plus, Receipt, Route as RouteIcon, SlidersHorizontal, Truck, Wallet, Wrench, Container } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import Hub from '../../ui/Hub'
import HubOverview from '../../ui/HubOverview'
import { Card } from '../../ui/owner'
import { DataTable, ExportBtn, exportXlsx, Field, Only, Toolbar } from '../../ui/ops'
import { can } from '../../core/perm'
import { num, todayISO, tr, viDate } from '../../core/format'
import type { CostType, Vehicle } from '../../core/types'
import { STATUS } from '../vehicles/service'
import { COST_TYPE } from '../costs/service'
import { DOC_KIND, docState } from '../fleet/docs'
import { CatalogEditor, catalogDefaults } from '../catalog/CatalogPage'
import { ParamsTab } from '../../apps/owner/SettingsPage'
import { CostSheet } from './CostSheet'
import { DetailHead, DetailTabs, Info } from './ui'
import { costGroups, costTotal, driverOf, gross, km, l100, liters, revenue, tripsIn, by, customerOf, type F } from './lib'
import { tripCost } from '../finance/calc'
import type { Span } from '../../ui/period'

const FleetPage = lazy(() => import('../fleet/FleetPage'))
const CatalogPage = lazy(() => import('../catalog/CatalogPage'))
const DocsPanel = lazy(() => import('../fleet/DocsPanel'))

export default function VehicleHub() {
  const { s, user } = useOwnerCtx(), c = (k: string) => can(s.tenant, user, k)
  const due = s.vehicles.filter((v) => [v.registrationDue, v.insuranceDue, ...s.vehicleDocs.filter((d) => d.vehicleId === v.id).map((d) => d.expires)].some((x) => { const st = docState(x); return st.level === 'bad' || st.level === 'warn' })).length
  useGpsKm(); const kmDue = reminders(s, 0).filter((r) => r.kind === 'service' && r.level !== 'info').length
  return <Hub base="/owner/xe" label="Quản lý xe" detail={(id) => <VehicleDetail id={id} />} sections={[
    { k: 'tong-quan', label: 'Tổng quan', icon: LayoutDashboard, el: () => <VehicleOverview /> },
    { k: 'danh-sach', label: `Danh sách xe (${s.vehicles.length})`, icon: List, el: () => <VehicleList /> },
    { k: 'nhien-lieu', label: 'Nhiên liệu', icon: Fuel, el: () => <Only k={['dau']}><FleetPage /></Only> },
    { k: 'cau-duong', label: 'Phí cầu đường (ETC/BOT)', icon: Receipt, el: () => <><ImportCard k="sao-ke-etc" /><GroupCosts type="toll" /><Only k={['etc']}><FleetPage /></Only></> },
    { k: 'theo-km', label: 'Bảo dưỡng & lốp theo km', icon: Gauge, cnt: kmDue || undefined, el: () => <KmPlan /> },
    { k: 'sua-chua', label: 'Sửa chữa, phụ tùng & lốp', icon: Wrench, el: () => <><GroupCosts type="parts" also="repair" /><Only k={['bao-duong', 'lop']}><FleetPage /></Only></> },
    { k: 'giay-to', label: 'Giấy tờ & phí định kỳ', icon: FileBadge, cnt: due || undefined, el: () => <><GroupCosts type="roadfee" /><Only k={['dang-kiem', 'giay-to-nh']}><FleetPage /></Only></> },
    { k: 'chi-phi', label: 'Chi phí xe', icon: Wallet, el: () => <><GroupCosts /><Only k={['chi-phi']}><FleetPage /></Only></> },
    { k: 'ro-mooc', label: 'Rơ moóc', icon: Container, el: () => <Only k={['ro-mooc']}><CatalogPage /></Only> },
    { k: 'danh-muc', label: 'Trạm ETC & nhà cung cấp', icon: Boxes, hidden: !c('m:danh-muc'), el: () => <Only k={['tram-etc', 'ncc']}><CatalogPage /></Only> },
    { k: 'tham-so', label: 'Giá dầu & tham số', icon: SlidersHorizontal, el: () => <ParamsTab keys={['fuelPrice', 'fuelTolerancePct', 'minMarginPct', 'repairPerKm']} note="Giá dầu hiện hành, biên lãi tối thiểu và dung sai định mức dầu dùng cho giá vốn chuyến, cảnh báo hao dầu và giá cước tối thiểu. Lịch sử giá dầu theo ngày nằm ở mục Nhiên liệu." /> },
  ]} />
}

export const vehMetrics = (s: ReturnType<typeof useOwnerCtx>['s'], f: F = {}) => [
  { k: 'rev', label: 'Doanh thu', unit: 'vnd' as const, icon: CircleDollarSign, better: 'up' as const, chart: true, color: '#1d6ff2', get: (p: Span) => revenue(s, p, f) },
  { k: 'cost', label: 'Chi phí xe', unit: 'vnd' as const, icon: Wallet, better: 'down' as const, chart: true, color: '#f59e0b', get: (p: Span) => costTotal(s, p, f) },
  { k: 'gross', label: 'Lãi gộp', unit: 'vnd' as const, icon: BadgeDollarSign, better: 'up' as const, chart: true, line: true, color: '#16a34a', get: (p: Span) => gross(s, p, f) },
  { k: 'trips', label: 'Chuyến', icon: RouteIcon, better: 'up' as const, get: (p: Span) => tripsIn(s, p, f).length },
  { k: 'km', label: 'Km chạy', unit: 'km' as const, icon: Gauge, better: 'up' as const, get: (p: Span) => km(s, p, f) },
  { k: 'l100', label: 'Dầu L/100km', icon: Droplets, better: 'down' as const, get: (p: Span) => l100(s, p, f), sub: (p: Span) => liters(s, p, f) ? `${num(liters(s, p, f))} lít` : '' },
]

function VehicleOverview() {
  const { s } = useOwnerCtx()
  return (
    <HubOverview id="xe" metrics={vehMetrics(s)} chartTitle="Doanh thu, chi phí & lãi gộp toàn đội xe"
      donuts={[{ title: 'Chi phí theo nhóm', unit: 'vnd', get: (p) => costGroups(s, p), to: '/owner/xe/chi-phi' }, { title: 'Doanh thu theo xe', unit: 'vnd', get: (p) => by(tripsIn(s, p), (t) => s.vehicles.find((v) => v.id === t.vehicleId)?.plate ?? '—', (t) => t.revenue) }]}
      map={{ title: 'Vị trí đội xe', points: s.vehicles, to: '/owner/dieu-khien/ban-do', empty: 'Chưa có xe' }}>
      <VehicleList compact />
    </HubOverview>
  )
}

/** Danh sách xe + Thêm xe; bấm 1 xe → trang riêng của xe. */
export function VehicleList({ compact = false }: { compact?: boolean }) {
  const { s, user } = useOwnerCtx(), nav = useNavigate(), [q, setQ] = useState(''), [ed, setEd] = useState<Record<string, unknown> | null>(null)
  const m0 = todayISO().slice(0, 8) + '01', sp = { from: m0, to: todayISO() }
  const rows = useMemo(() => s.vehicles.filter((v) => !q || `${v.plate} ${v.model} ${driverOf(s, v.driverId)}`.toLowerCase().includes(q.toLowerCase())).map((v) => {
    const docs = [{ k: 'Đăng kiểm', d: v.registrationDue }, { k: 'Bảo hiểm', d: v.insuranceDue }, ...s.vehicleDocs.filter((x) => x.vehicleId === v.id && x.expires).map((x) => ({ k: DOC_KIND[x.kind], d: x.expires! }))].filter((x) => x.d).sort((a, b) => a.d.localeCompare(b.d))
    return { v, rev: revenue(s, sp, { vehicleId: v.id }), g: gross(s, sp, { vehicleId: v.id }), next: docs[0] }
  }), [s, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const add = can(s.tenant, user, 'a:catalog')
  return (
    <div className={compact ? '' : 'pt-1'}>
      <Toolbar>{compact ? <h3 className="text-[15px] font-bold text-ink self-center">Danh sách xe ({s.vehicles.length})</h3> : <Field label="Tìm"><input className="input !w-[220px]" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Biển số, hiệu xe, lái xe…" /></Field>}
        <div className="ml-auto flex gap-2">{add && <button type="button" className="btn-primary btn-md" onClick={() => setEd(catalogDefaults('dau-keo', s))}><Plus className="w-4 h-4" />Thêm xe</button>}
          <ExportBtn onClick={() => exportXlsx('Danh-sach-xe', [{ name: 'Xe', rows: [['Biển số', 'Hiệu xe', 'Trạng thái', 'Lái xe', 'Odo (km)', 'Doanh thu tháng', 'Lãi gộp tháng', 'Hạn gần nhất'], ...rows.map((r) => [r.v.plate, r.v.model, STATUS[r.v.status].label, driverOf(s, r.v.driverId), r.v.odometerKm, Math.round(r.rev), Math.round(r.g), r.next ? `${r.next.k} ${viDate(r.next.d)}` : ''])] }])} /></div></Toolbar>
      <DataTable rows={rows} onRow={(r) => nav(`/owner/xe/chi-tiet/${r.v.id}`, { viewTransition: true })} empty="Chưa có xe — bấm “Thêm xe”" cols={[
        { h: 'Biển số', r: (r) => <b className="text-primary">{r.v.plate}</b> }, { h: 'Hiệu xe', r: (r) => r.v.model },
        { h: 'Trạng thái', r: (r) => <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: STATUS[r.v.status].color }} />{STATUS[r.v.status].label}</span> },
        { h: 'Rơ moóc', r: (r) => s.trailers.find((t) => t.id === r.v.trailerId)?.plate ?? '—' }, { h: 'Lái xe', r: (r) => driverOf(s, r.v.driverId) }, { h: 'Odo (km)', num: true, r: (r) => r.v.odometerKm ? num(r.v.odometerKm) : '—' },
        { h: 'Doanh thu tháng', num: true, r: (r) => tr(r.rev) }, { h: 'Lãi gộp tháng', num: true, r: (r) => <span className={r.g < 0 ? 'text-[var(--bad)] font-semibold' : ''}>{tr(r.g)}</span> },
        { h: 'Hạn gần nhất', r: (r) => { if (!r.next) return '—'; const st = docState(r.next.d); return <span className={`pill ${st.cls}`}>{r.next.k} {viDate(r.next.d)}</span> } },
      ]} />
      {ed && <CatalogEditor k="dau-keo" rec={ed} onClose={() => setEd(null)} onSaved={(id) => !ed.id && nav(`/owner/xe/chi-tiet/${id}`, { viewTransition: true })} />}
    </div>
  )
}

/** Dải nút + tổng tiền một nhóm chi phí trong kỳ tháng này (đặt trên đầu mục con). Phí cầu đường gồm cả sổ ETC (etcTxns).
 *  Tháng này chưa có phát sinh mà dữ liệu cũ hơn → hiện tháng gần nhất có dữ liệu. */
function GroupCosts({ type, also }: { type?: CostType; also?: CostType }) {
  const { s } = useOwnerCtx(), [open, setOpen] = useState<CostType | null>(null), types: CostType[] = type ? [type, ...(also ? [also] : [])] : (Object.keys(COST_TYPE) as CostType[])
  const rec = useMemo(() => [...s.costs.filter((c) => !type || types.includes(c.type)).map((c) => ({ d: c.date, t: c.type, a: c.amount })), ...(types.includes('toll') ? s.etcTxns.map((e) => ({ d: e.date, t: 'toll' as CostType, a: e.amount })) : [])], [s.costs, s.etcTxns]) // eslint-disable-line react-hooks/exhaustive-deps
  const m0 = todayISO().slice(0, 8) + '01', latest = rec.reduce((m, x) => (x.d > m ? x.d : m), ''), mm = latest && latest < m0 ? latest.slice(0, 8) + '01' : m0, m1 = mm.slice(0, 8) + '31'
  const sum = (t?: CostType) => rec.filter((c) => c.d >= mm && c.d <= m1 && (!t || c.t === t)).reduce((a, c) => a + c.a, 0)
  return (
    <div className="card p-3 mt-1 flex flex-wrap items-center gap-2">
      <span className="text-[13px] text-muted mr-1">{mm === m0 ? 'Tháng này:' : `Tháng ${mm.slice(5, 7)}/${mm.slice(0, 4)} (gần nhất có dữ liệu):`}</span>
      {types.map((t) => <span key={t} className="pill pill-mute">{COST_TYPE[t]} <b className="ml-1 text-ink">{tr(sum(t))}</b></span>)}
      <div className="ml-auto flex flex-wrap gap-2">{types.map((t) => <button key={t} type="button" className={t === types[0] ? 'btn-primary btn-md' : 'btn-ghost btn-md'} onClick={() => setOpen(t)}><Plus className="w-4 h-4" />Ghi {COST_TYPE[t].toLowerCase()}</button>)}</div>
      {open && <CostSheet open onClose={() => setOpen(null)} type={open} lock={!!type} />}
    </div>
  )
}

// ---------------- Trang riêng từng xe ----------------
function VehicleDetail({ id }: { id: string }) {
  const { s, user } = useOwnerCtx(), v = s.vehicles.find((x) => x.id === id), [ed, setEd] = useState(false), [cost, setCost] = useState<CostType | null>(null)
  if (!v) return <div className="card p-6 text-center text-muted">Không tìm thấy xe. <a className="text-primary font-semibold" href="#" onClick={(e) => { e.preventDefault(); history.back() }}>Quay lại</a></div>
  const f = { vehicleId: v.id }, edit = can(s.tenant, user, 'a:catalog')
  return (
    <div>
      <DetailHead back="/owner/xe/danh-sach" backLabel="danh sách xe" icon={Truck} color={STATUS[v.status].color} title={v.plate} badge={<span className="pill pill-mute">{STATUS[v.status].label}</span>}
        sub={`${v.model || 'Chưa ghi hiệu xe'} · ${num(v.capacityTons)} tấn · Odo ${num(v.odometerKm)} km · Lái xe chính: ${driverOf(s, v.driverId)}`}
        actions={<>{edit && <button type="button" className="btn-ghost btn-md" onClick={() => setEd(true)}><Pencil className="w-4 h-4" />Sửa xe</button>}<button type="button" className="btn-primary btn-md" onClick={() => setCost('repair')}><Plus className="w-4 h-4" />Ghi chi phí</button></>} />
      <DetailTabs label="Thông tin xe" tabs={[{ k: 'tong-quan', label: 'Tổng quan' }, { k: 'giay-to', label: 'Giấy tờ & phí' }, { k: 'bao-duong', label: 'Bảo dưỡng & sửa chữa' }, { k: 'nhien-lieu', label: 'Nhiên liệu' }, { k: 'etc', label: 'Phí cầu đường' }, { k: 'chuyen', label: 'Chuyến' }, { k: 'chi-phi', label: 'Chi phí' }, { k: 'lai-xe', label: 'Lái xe' }, { k: 'lich-su', label: 'Lịch sử' }]} render={(k) =>
        k === 'tong-quan' ? <HubOverview id="xe-1" metrics={vehMetrics(s, f)} chartTitle={`Doanh thu, chi phí & lãi gộp xe ${v.plate}`} donuts={[{ title: 'Chi phí theo nhóm', unit: 'vnd', get: (p) => costGroups(s, p, f) }, { title: 'Doanh thu theo khách hàng', unit: 'vnd', get: (p) => by(tripsIn(s, p, f), (t) => customerOf(s, t), (t) => t.revenue) }]} map={{ title: 'Vị trí xe', points: [v] }}>
          <Card title="Thông tin xe"><Info rows={[['Biển số', v.plate], ['Hiệu xe', v.model], ['Loại', v.kind === 'truck' ? 'Xe tải' : v.kind === 'tractor' ? 'Đầu kéo' : /xe con/i.test(v.model) ? 'Xe con' : 'Đầu kéo'], ['Tải (tấn)', num(v.capacityTons)], ['Rơ moóc thường kéo', s.trailers.find((r) => r.id === v.trailerId)?.plate], ['Định mức dầu', `${num(v.fuelNormL100, 1)} L/100km`], ['Dung tích bình', v.tankL ? `${num(v.tankL)} lít` : ''], ['Mốc bảo dưỡng tiếp', `${num(v.nextServiceKm)} km (còn ${num(v.nextServiceKm - v.odometerKm)} km)`], ['Nhánh', v.branch], ['Giá mua', v.purchasePrice ? tr(v.purchasePrice) : ''], ['Ngày mua', v.purchaseDate ? viDate(v.purchaseDate) : '']]} /></Card>
        </HubOverview>
        : k === 'giay-to' ? <VehDocs v={v} onFee={() => setCost('roadfee')} />
        : k === 'bao-duong' ? <VehRepair v={v} onAdd={(t) => setCost(t)} />
        : k === 'nhien-lieu' ? <VehCosts v={v} types={['fuel']} onAdd={() => setCost('fuel')} />
        : k === 'etc' ? <VehEtc v={v} />
        : k === 'chuyen' ? <VehTrips v={v} />
        : k === 'chi-phi' ? <VehCosts v={v} onAdd={() => setCost('other')} />
        : k === 'lai-xe' ? <VehDrivers v={v} />
        : <VehHistory v={v} />} />
      {ed && <CatalogEditor k="dau-keo" rec={v as unknown as Record<string, unknown>} onClose={() => setEd(false)} />}
      {cost && <CostSheet open onClose={() => setCost(null)} vehicleId={v.id} type={cost} />}
    </div>
  )
}
function VehDocs({ v, onFee }: { v: Vehicle; onFee: () => void }) {
  const { s } = useOwnerCtx()
  const list: [string, string | undefined][] = [['Đăng kiểm', v.registrationDue], ['Bảo hiểm', v.insuranceDue], ...(v.bankDoc ? [[`Bản sao đăng ký (NH ${v.bankDoc.bank})`, v.bankDoc.expires] as [string, string]] : []), ...s.vehicleDocs.filter((d) => d.vehicleId === v.id && d.kind !== 'dang-kiem' && d.kind !== 'bao-hiem').map((d) => [DOC_KIND[d.kind], d.expires] as [string, string | undefined])]
  return (
    <div className="space-y-3">
      <Card title="Hạn giấy tờ & phí định kỳ" right={<button type="button" className="btn-primary btn-sm" onClick={onFee}><Plus className="w-4 h-4" />Nộp phí đường bộ</button>}>
        <ul className="divide-y divide-line/70">{list.map(([k, d]) => { const st = docState(d); return <li key={k} className="py-2 flex items-center gap-2 text-[13.5px]"><span className="flex-1">{k}</span><span className="text-muted">{d ? viDate(d) : 'chưa nhập'}</span><span className={`pill ${st.cls}`}>{st.level === 'ok' ? 'Còn hạn' : st.label}</span></li> })}</ul>
        {!s.vehicleDocs.some((d) => d.vehicleId === v.id && d.kind === 'phi-duong-bo') && <p className="text-[12.5px] text-muted mt-2">Chưa có phí bảo trì đường bộ — bấm “Nộp phí đường bộ” để ghi chi phí và đặt nhắc hạn.</p>}
      </Card>
      <DocsPanel vehicleId={v.id} />
    </div>
  )
}
function VehRepair({ v, onAdd }: { v: Vehicle; onAdd: (t: CostType) => void }) {
  const { s } = useOwnerCtx()
  const rows = [...s.maintenance.filter((m) => m.vehicleId === v.id).map((m) => ({ date: m.date, kind: m.kind, what: m.note ?? '', amt: m.cost, odo: m.odometerKm, sup: m.supplierId })), ...s.costs.filter((c) => c.vehicleId === v.id && (c.type === 'repair' || c.type === 'parts')).map((c) => ({ date: c.date, kind: COST_TYPE[c.type], what: c.note ?? '', amt: c.amount, odo: c.odoAfter ?? 0, sup: c.supplierId }))].sort((a, b) => b.date.localeCompare(a.date))
  const wos = s.workOrders.filter((w) => w.vehicleId === v.id)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2"><button type="button" className="btn-primary btn-md" onClick={() => onAdd('repair')}><Plus className="w-4 h-4" />Ghi sửa chữa & bảo dưỡng</button><button type="button" className="btn-ghost btn-md" onClick={() => onAdd('parts')}><Plus className="w-4 h-4" />Ghi phụ tùng</button>
        <span className="self-center text-[13px] text-muted">Mốc bảo dưỡng tiếp: {num(v.nextServiceKm)} km (còn {num(v.nextServiceKm - v.odometerKm)} km) · {wos.filter((w) => w.status === 'moi' || w.status === 'dang-sua').length} lệnh sửa chữa đang mở</span></div>
      <DataTable rows={rows} importable={false} empty="Chưa có lần sửa chữa/bảo dưỡng nào" cols={[{ h: 'Ngày', r: (r) => viDate(r.date) }, { h: 'Loại', r: (r) => r.kind }, { h: 'Nội dung', r: (r) => r.what }, { h: 'Odo', num: true, r: (r) => r.odo ? num(r.odo) : '' }, { h: 'Gara / NCC', r: (r) => s.suppliers.find((x) => x.id === r.sup)?.name ?? '' }, { h: 'Số tiền', num: true, r: (r) => num(r.amt) }]} />
    </div>
  )
}
function VehCosts({ v, types, onAdd }: { v: Vehicle; types?: CostType[]; onAdd: () => void }) {
  const { s } = useOwnerCtx()
  const rows = s.costs.filter((c) => c.vehicleId === v.id && (!types || types.includes(c.type))).sort((a, b) => b.date.localeCompare(a.date))
  const fuel = types?.includes('fuel'), tot = rows.reduce((a, c) => a + c.amount, 0), lit = rows.reduce((a, c) => a + (c.liters ?? 0), 0)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2"><button type="button" className="btn-primary btn-md" onClick={onAdd}><Plus className="w-4 h-4" />{fuel ? 'Ghi đổ dầu' : 'Ghi chi phí'}</button>
        <span className="text-[13px] text-muted">Tổng {tr(tot)}{fuel ? ` · ${num(lit)} lít · định mức ${num(v.fuelNormL100, 1)} L/100km` : ''}</span>
        <ExportBtn onClick={() => exportXlsx(`Chi-phi_${v.plate}`, [{ name: 'Chi phí', rows: [['Ngày', 'Nhóm', 'Chuyến', 'Lái xe', 'Số lít', 'Số tiền', 'Ghi chú'], ...rows.map((c) => [c.date, COST_TYPE[c.type], s.trips.find((t) => t.id === c.tripId)?.code ?? '', driverOf(s, c.driverId), c.liters ?? '', c.amount, c.note ?? ''])] }])} /></div>
      <DataTable rows={rows} importable={false} empty="Chưa có khoản chi nào" cols={[{ h: 'Ngày', r: (c) => viDate(c.date) }, { h: 'Nhóm', r: (c) => COST_TYPE[c.type] }, { h: 'Chuyến', r: (c) => s.trips.find((t) => t.id === c.tripId)?.code ?? '' }, { h: 'Lái xe', r: (c) => c.driverId ? driverOf(s, c.driverId) : '' }, ...(fuel ? [{ h: 'Số lít', num: true, r: (c: typeof rows[number]) => c.liters ? num(c.liters, 1) : '' }] : []), { h: 'Số tiền', num: true, r: (c) => num(c.amount) }, { h: 'Ghi chú', r: (c) => c.note ?? '' }]} />
    </div>
  )
}
function VehEtc({ v }: { v: Vehicle }) {
  const { s } = useOwnerCtx()
  const rows = s.etcTxns.filter((e) => e.vehicleId === v.id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)), tot = rows.reduce((a, e) => a + e.amount, 0), n = rows.reduce((a, e) => a + (e.qty ?? 1), 0)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2"><span className="text-[13px] text-muted">Tổng {tr(tot)} · {num(n)} lượt qua trạm · {rows.length} dòng sổ ETC</span>
        <ExportBtn onClick={() => exportXlsx(`ETC_${v.plate}`, [{ name: 'ETC', rows: [['Kỳ', 'Trạm', 'Số lượt', 'Chưa thuế', 'Thuế GTGT', 'Tổng tiền'], ...rows.map((e) => [e.batchId === 'excel-so-etc' ? `${e.date.slice(5, 7)}/${e.date.slice(0, 4)}` : viDate(e.date), e.stationName, e.qty ?? 1, e.net ?? '', e.vat ?? '', e.amount])] }])} /></div>
      <DataTable rows={rows} importable={false} limit={300} empty="Chưa có phí cầu đường (ETC/BOT) của xe này" cols={[{ h: 'Kỳ', r: (e) => e.batchId === 'excel-so-etc' ? `Tháng ${e.date.slice(5, 7)}/${e.date.slice(0, 4)}` : `${viDate(e.date)} ${e.time}` }, { h: 'Trạm / đoạn đường', r: (e) => e.stationName }, { h: 'Lượt', num: true, r: (e) => num(e.qty ?? 1) }, { h: 'Chưa thuế', num: true, r: (e) => e.net ? num(e.net) : '' }, { h: 'Thuế GTGT', num: true, r: (e) => e.vat ? num(e.vat) : '' }, { h: 'Tổng tiền', num: true, r: (e) => num(e.amount) }]} />
    </div>
  )
}
function VehTrips({ v }: { v: Vehicle }) {
  const { s } = useOwnerCtx()
  const rows = s.trips.filter((t) => t.vehicleId === v.id || t.trailerId === v.id).sort((a, b) => b.date.localeCompare(a.date)).map((t) => ({ t, c: t.status === 'delivered' ? tripCost(s, t) : null }))
  return <DataTable rows={rows} importable={false} empty="Xe chưa chạy chuyến nào" cols={[{ h: 'Mã', r: (r) => <b>{r.t.code}</b> }, { h: 'Ngày', r: (r) => viDate(r.t.date) }, { h: 'Tuyến', r: (r) => `${r.t.from} → ${r.t.to}` }, { h: 'Khách', r: (r) => customerOf(s, r.t) }, { h: 'Lái xe', r: (r) => driverOf(s, r.t.driverId) }, { h: 'Km', num: true, r: (r) => num(r.t.distanceKm) }, { h: 'Doanh thu', num: true, r: (r) => num(r.t.revenue) }, { h: 'Phí cầu đường', num: true, r: (r) => r.c ? num(r.c.etc) : '' }, { h: 'Lãi gộp', num: true, r: (r) => r.c ? <span className={r.c.gross < 0 ? 'text-[var(--bad)] font-semibold' : ''}>{num(r.c.gross)}</span> : <span className="pill pill-mute">{r.t.status === 'running' ? 'Đang chạy' : r.t.status === 'pending' ? 'Chờ' : 'Huỷ'}</span> }]} />
}
function VehDrivers({ v }: { v: Vehicle }) {
  const { s } = useOwnerCtx(), nav = useNavigate()
  const ids = [...new Set([v.driverId, ...s.drivers.filter((d) => d.vehicleId === v.id || d.vehicleIds?.includes(v.id)).map((d) => d.id), ...s.trips.filter((t) => t.vehicleId === v.id).map((t) => t.driverId)].filter(Boolean) as string[])]
  const hand = s.handovers.filter((h) => h.vehicleId === v.id).sort((a, b) => b.date.localeCompare(a.date))
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card title="Lái xe của xe này"><ul className="divide-y divide-line/70">{ids.map((id) => { const d = s.drivers.find((x) => x.id === id); return d && <li key={id}><button type="button" className="w-full text-left py-2 min-h-11 flex items-center gap-2 text-[13.5px]" onClick={() => nav(`/owner/lai-xe/chi-tiet/${id}`, { viewTransition: true })}><b className="flex-1 text-primary">{d.name}</b><span className="text-muted">{v.driverId === id ? 'Lái chính' : `${s.trips.filter((t) => t.vehicleId === v.id && t.driverId === id).length} chuyến`}</span></button></li> })}{!ids.length && <li className="py-4 text-muted text-[13px]">Chưa giao lái xe</li>}</ul></Card>
      <Card title="Biên bản giao nhận xe & tài sản"><ul className="divide-y divide-line/70">{hand.map((h) => <li key={h.id} className="py-2 text-[13px] flex gap-2"><b>{h.code}</b><span className="flex-1 text-muted">{viDate(h.date)} · {driverOf(s, h.driverId)}</span><span className={`pill ${h.confirmedAt ? 'pill-ok' : 'pill-warn'}`}>{h.confirmedAt ? 'Đã xác nhận' : 'Chờ xác nhận'}</span></li>)}{!hand.length && <li className="py-4 text-muted text-[13px]">Chưa có biên bản</li>}</ul></Card>
    </div>
  )
}
function VehHistory({ v }: { v: Vehicle }) {
  const { s } = useOwnerCtx()
  const ev = [
    ...s.trips.filter((t) => t.vehicleId === v.id).map((t) => ({ d: t.date, k: 'Chuyến', t: `${t.code} ${t.from} → ${t.to} (${driverOf(s, t.driverId)})` })),
    ...s.costs.filter((c) => c.vehicleId === v.id).map((c) => ({ d: c.date, k: COST_TYPE[c.type], t: `${num(c.amount)}đ${c.note ? ' · ' + c.note : ''}` })),
    ...s.maintenance.filter((m) => m.vehicleId === v.id).map((m) => ({ d: m.date, k: 'Bảo dưỡng', t: `${m.kind} · ${num(m.cost)}đ` })),
    ...s.inspections.filter((i) => i.vehicleId === v.id).map((i) => ({ d: i.date, k: 'Kiểm tra xe', t: `${i.passed ? 'Đạt' : 'Không đạt'} · ${driverOf(s, i.driverId)}` })),
    ...s.incidents.filter((i) => i.vehicleId === v.id).map((i) => ({ d: i.date, k: 'Sự cố', t: `${i.kind}: ${i.description}` })),
    ...s.handovers.filter((h) => h.vehicleId === v.id).map((h) => ({ d: h.date, k: 'Giao nhận', t: `${h.code} · ${driverOf(s, h.driverId)}` })),
    ...s.vehicleDocs.filter((x) => x.vehicleId === v.id && x.issued).map((x) => ({ d: x.issued!, k: 'Giấy tờ', t: `${DOC_KIND[x.kind]}${x.expires ? ' · hạn ' + viDate(x.expires) : ''}` })),
  ].sort((a, b) => b.d.localeCompare(a.d))
  return <DataTable rows={ev} importable={false} empty="Chưa có lịch sử" cols={[{ h: 'Ngày', r: (e) => viDate(e.d) }, { h: 'Loại', r: (e) => <span className="pill pill-mute">{e.k}</span> }, { h: 'Nội dung', r: (e) => e.t }]} />
}
