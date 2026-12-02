// Xe, dầu & nhắc hạn: Sổ đổ dầu · Sổ ETC · Lốp & khấu hao theo km · Đăng kiểm & bảo hiểm · Giấy tờ NH lái xe cầm · Bảo dưỡng · Chi phí khác.
import { PrevRow, Studio } from '../../ui/Studio'
import { lazy, Suspense, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { checkFuel, FLAG_LABEL } from './fuelcheck'
import { CircleGauge, Droplets, Fuel, Plus, Receipt, Coins, ShieldAlert, Disc3, TriangleAlert } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, ExportBtn, exportXlsx, Field, Kpi, ModeToggle, pct, RangePicker, Select, Tabs, Toolbar, useRange, useTab } from '../../ui/ops'
import { HoldButton, Sheet, toast } from '../../ui/kit'
import { daysBetween, num, todayISO, tr, viDate } from '../../core/format'
import { currentFuelPrice, params, tyreDepr } from '../finance/calc'
import { add, patch } from '../../core/crud'
import { update } from '../../core/store'
import { can } from '../../core/perm'
import DocsPanel from './DocsPanel'

const MaintenancePage = lazy(() => import('../maintenance/MaintenancePage'))
const CostsPage = lazy(() => import('../costs/CostsPage'))
const InspectPage = lazy(() => import('../inspect/InspectPage'))
const TABS = ['dau', 'kiem-tra', 'etc', 'lop', 'dang-kiem', 'giay-to-nh', 'bao-duong', 'chi-phi'] as const

export default function FleetPage() {
  const [tab, setTab] = useTab<typeof TABS[number]>('dau', TABS)
  return (
    <div className="py-3">
      <Tabs v={tab} on={setTab} label="Xe" tabs={[{ k: 'dau', label: 'Sổ đổ dầu' }, { k: 'kiem-tra', label: 'Kiểm tra & sửa chữa' }, { k: 'etc', label: 'Sổ ETC' }, { k: 'lop', label: 'Lốp & khấu hao' }, { k: 'dang-kiem', label: 'Đăng kiểm & bảo hiểm' }, { k: 'giay-to-nh', label: 'Giấy tờ NH lái xe cầm' }, { k: 'bao-duong', label: 'Bảo dưỡng' }, { k: 'chi-phi', label: 'Chi phí khác' }]} />
      <Suspense fallback={null}>
        {tab === 'dau' && <FuelLog />}{tab === 'kiem-tra' && <div className="mt-3"><InspectPage /></div>}{tab === 'etc' && <EtcLog />}{tab === 'lop' && <Tyres />}{tab === 'dang-kiem' && <Docs />}{tab === 'giay-to-nh' && <BankDocs />}
        {tab === 'bao-duong' && <div className="mt-3"><MaintenancePage /></div>}{tab === 'chi-phi' && <div className="mt-3"><CostsPage /></div>}
      </Suspense>
    </div>
  )
}

/** Báo cho người dùng khi tháng này chưa có phát sinh và màn hình đang tự mở tháng gần nhất có dữ liệu. */
export function AutoRangeNote({ from, what }: { from: string; what: string }) {
  return <p className="mt-3 text-[13px] rounded-lg border border-line bg-[var(--warn-bg,#fff7ed)] px-3 py-2" role="status">Tháng này chưa có {what} — đang hiển thị <b>tháng {from.slice(5, 7)}/{from.slice(0, 4)}</b> (tháng gần nhất có dữ liệu). Bấm “Năm nay” hoặc chọn khoảng ngày để xem thêm.</p>
}

function FuelLog() {
  const { s, tenantId, user } = useOwnerCtx()
  const latestFuel = useMemo(() => s.costs.reduce((m, c) => (c.type === 'fuel' && c.date > m ? c.date : m), ''), [s.costs])
  const r = useRange('m', latestFuel), [veh, setVeh] = useState(''), [add1, setAdd] = useState(false), [fp, setFp] = useState(false)
  const [sp] = useSearchParams(), [onlyBad, setOnlyBad] = useState(sp.get('kt') === '1')
  const checks = useMemo(() => new Map(s.costs.filter((c) => c.type === 'fuel').map((c) => [c.id, checkFuel(s, c)])), [s])
  const nBad = useMemo(() => s.costs.filter((c) => c.type === 'fuel' && c.date >= r.from && c.date <= r.to && checks.get(c.id)?.flags.length).length, [s, checks, r.from, r.to])
  const rows = useMemo(() => s.costs.filter((c) => c.type === 'fuel' && c.date >= r.from && c.date <= r.to && (!veh || c.vehicleId === veh) && (!onlyBad || !!checks.get(c.id)?.flags.length)).sort((a, b) => b.date.localeCompare(a.date)), [s, r.from, r.to, veh, onlyBad, checks])
  const L = rows.reduce((a, c) => a + (c.liters ?? 0), 0), M = rows.reduce((a, c) => a + c.amount, 0)
  const km = rows.reduce((a, c) => a + (c.odoAfter && c.odoBefore ? c.odoAfter - c.odoBefore : 0), 0)
  const price = currentFuelPrice(s), P = params(s)
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-3">
        <Kpi icon={Droplets} color="#0891b2" label="Tổng lít" value={num(L)} sub={`${rows.length} lần đổ`} />
        <Kpi icon={Coins} color="#ea580c" label="Tiền dầu" value={tr(M)} sub={`TB ${num(L ? M / L : 0)}đ/lít`} />
        <Kpi icon={CircleGauge} color="#7c3aed" label="Lít/100km" value={km ? num((L / km) * 100, 1) : '—'} sub={`${num(km)} km theo ODO`} />
        <Kpi icon={Fuel} color="#16a34a" label="Giá dầu hiện hành" value={`${num(price)}đ`} sub={<button type="button" className="text-primary font-semibold hit" onClick={() => setFp(true)}>Cập nhật giá</button>} />
      </div>
      {r.auto && <AutoRangeNote from={r.from} what="đổ dầu" />}
      <Toolbar><RangePicker from={r.from} to={r.to} on={r.set} /><Select label="Xe" value={veh} on={setVeh} all="Tất cả xe" opts={s.vehicles.map((v) => ({ v: v.id, l: v.plate }))} />
        <button type="button" aria-pressed={onlyBad} className={`${onlyBad ? "btn-danger" : "btn-ghost"} btn-md self-end`} onClick={() => setOnlyBad(!onlyBad)}><ShieldAlert className="w-4 h-4" />Nghi gian lận{nBad ? ` (${nBad})` : ''}</button>
        <div className="ml-auto flex gap-2">{can(s.tenant, user, 'a:trip') && <button type="button" className="btn-primary btn-md" onClick={() => setAdd(true)}><Plus className="w-4 h-4" />Phiếu đổ dầu</button>}
          <ExportBtn onClick={() => exportXlsx(`So-do-dau_${r.from}_${r.to}`, [{ name: 'Sổ đổ dầu', rows: [['Ngày', 'Xe', 'Lái xe', 'Lệnh điều xe', 'ODO trước', 'ODO sau', 'Km', 'Lít', 'Đơn giá', 'Thành tiền', 'L/100km', 'Định mức'], ...rows.map((c) => { const v = s.vehicles.find((x) => x.id === c.vehicleId), k = c.odoAfter && c.odoBefore ? c.odoAfter - c.odoBefore : 0; return [viDate(c.date), v?.plate ?? '', s.drivers.find((d) => d.id === c.driverId)?.name ?? '', s.trips.find((t) => t.id === c.tripId)?.orderNo ?? '', c.odoBefore ?? '', c.odoAfter ?? '', k, c.liters ?? 0, c.unitPrice ?? 0, c.amount, k ? +((c.liters ?? 0) / k * 100).toFixed(1) : '', v?.fuelNormL100 ?? ''] })] }])} /></div></Toolbar>
      <DataTable rows={rows} foot cols={[
        { h: 'Ngày', r: (c) => viDate(c.date), f: 'Cộng' }, { h: 'Xe', r: (c) => <b>{s.vehicles.find((v) => v.id === c.vehicleId)?.plate}</b> }, { h: 'Lái xe', r: (c) => s.drivers.find((d) => d.id === c.driverId)?.name ?? '' },
        { h: 'Lệnh', r: (c) => s.trips.find((t) => t.id === c.tripId)?.orderNo ?? '—' }, { h: 'ODO trước', num: true, r: (c) => c.odoBefore ? num(c.odoBefore) : '—' }, { h: 'ODO sau', num: true, r: (c) => c.odoAfter ? num(c.odoAfter) : '—' },
        { h: 'Km', num: true, r: (c) => c.odoAfter && c.odoBefore ? num(c.odoAfter - c.odoBefore) : '—', f: num(km) }, { h: 'Lít', num: true, r: (c) => num(c.liters ?? 0, 1), f: num(L) },
        { h: 'Đơn giá', num: true, r: (c) => num(c.unitPrice ?? 0) }, { h: 'Thành tiền', num: true, r: (c) => num(c.amount), f: num(M) },
        { h: 'L/100km', num: true, r: (c) => { const k = c.odoAfter && c.odoBefore ? c.odoAfter - c.odoBefore : 0, v = s.vehicles.find((x) => x.id === c.vehicleId); if (!k) return '—'; const rate = (c.liters ?? 0) / k * 100, over = v ? rate / v.fuelNormL100 - 1 : 0; return <span className={over > P.fuelTolerancePct / 100 ? 'pill pill-bad' : ''}>{num(rate, 1)}</span> } },
        { h: 'Định mức', num: true, r: (c) => num(s.vehicles.find((v) => v.id === c.vehicleId)?.fuelNormL100 ?? 0, 1) },
        { h: 'Kiểm tra GPS / bình', r: (c) => { const k = checks.get(c.id); if (!k) return ''; if (!k.flags.length) return <span className="text-muted text-[12px]">{k.distKm != null ? `Khớp GPS · ${num(k.distKm, 1)} km` : 'Không có toạ độ'}</span>; return <span className="flex flex-wrap gap-1">{k.flags.map((f) => <span key={f.kind} title={f.text} className={`pill ${f.level === 'urgent' ? 'pill-bad' : 'pill-warn'}`}>{FLAG_LABEL[f.kind]}{f.kind === 'vi-tri' ? ` ${num(k.distKm ?? 0, 1)} km` : ''}</span>)}</span> } },
      ]} />
      <Sheet open={fp} onClose={() => setFp(false)} title="Giá dầu hiện hành">
        <FuelPriceForm onDone={() => setFp(false)} />
        <DataTable importable={false} rows={[...s.fuelPrices].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12)} maxH="260px" cols={[{ h: 'Áp dụng từ', r: (f) => viDate(f.date) }, { h: 'Giá (đ/lít)', num: true, r: (f) => num(f.price) }, { h: 'Ghi chú', r: (f) => f.note ?? '' }]} />
      </Sheet>
      {add1 && <FuelForm onDone={() => setAdd(false)} tenantId={tenantId} />}
    </>
  )
}
function FuelPriceForm({ onDone }: { onDone: () => void }) {
  const { tenantId } = useOwnerCtx()
  const [d, setD] = useState(todayISO()), [p, setP] = useState(''), [n, setN] = useState('')
  return <form className="grid grid-cols-[1fr_1fr] gap-2 mb-3" onSubmit={(e) => { e.preventDefault(); const v = Number(p.replace(/\D/g, '')); if (!v) return toast('Nhập giá', 'err'); add('fuelPrices', tenantId, { date: d, price: v, note: n || undefined }); toast('Đã cập nhật giá dầu'); onDone() }}>
    <Field label="Áp dụng từ"><input type="date" className="input" value={d} onChange={(e) => setD(e.target.value)} /></Field><Field label="Giá DO (đ/lít)"><input className="input" inputMode="numeric" value={p} onChange={(e) => setP(e.target.value)} /></Field>
    <Field label="Ghi chú" className="col-span-2"><input className="input" value={n} onChange={(e) => setN(e.target.value)} placeholder="Theo điều chỉnh liên Bộ" /></Field><button className="btn-primary btn-md col-span-2">Lưu giá mới</button></form>
}
export function FuelForm({ onDone, tenantId, driverId, vehicleId }: { onDone: () => void; tenantId: string; driverId?: string; vehicleId?: string }) {
  const { s } = useOwnerCtx()
  const [v, setV] = useState(vehicleId ?? s.vehicles[0]?.id ?? ''), veh = s.vehicles.find((x) => x.id === v)
  const lastOdo = s.costs.filter((c) => c.vehicleId === v && c.type === 'fuel' && c.odoAfter).sort((a, b) => b.date.localeCompare(a.date))[0]?.odoAfter ?? veh?.odometerKm ?? 0
  const [odo, setOdo] = useState(''), [l, setL] = useState(''), [pr, setPr] = useState(String(currentFuelPrice(s))), [trip, setTrip] = useState('')
  const trips = s.trips.filter((t) => t.vehicleId === v && t.date >= todayISO().slice(0, 8) + '01').slice(-10)
  const L = Number(l.replace(',', '.')) || 0, P = Number(pr.replace(/\D/g, '')) || 0, O = Number(odo.replace(/\D/g, '')) || 0, km = O > lastOdo ? O - lastOdo : 0, rate = km && L ? L / km * 100 : 0
  const over = rate && veh?.fuelNormL100 ? rate / veh.fuelNormL100 - 1 : 0, tol = params(s).fuelTolerancePct / 100, tr = trips.find((t) => t.id === trip)
  const save = () => { if (!L || !P) return toast('Nhập số lít và đơn giá', 'err'); if (O && O < lastOdo) return toast(`ODO phải ≥ ${num(lastOdo)}`, 'err'); add('costs', tenantId, { vehicleId: v, driverId: driverId ?? veh?.driverId, tripId: trip || undefined, date: todayISO(), type: 'fuel', liters: L, unitPrice: P, amount: Math.round(L * P), receipts: [], odoBefore: lastOdo, odoAfter: O || undefined, paidBy: driverId ? 'driver' : 'company', gpsLat: veh?.lat || undefined, gpsLng: veh?.lng || undefined }); if (O) patch('vehicles', v, { odometerKm: O }); toast('Đã lưu phiếu đổ dầu'); onDone() }
  return <Studio title="Phiếu đổ dầu" onClose={onDone} onSubmit={save} testId="studio-do-dau"
    steps={[
      { k: 'xe', label: 'Xe & chuyến', groups: [{ k: 'xe-chuyen', label: 'Xe & lệnh điều xe', hint: 'Gắn lệnh để tính dầu vào giá vốn chuyến', body: <>
        {!vehicleId && <Field label="Xe"><select className="input" value={v} onChange={(e) => setV(e.target.value)}>{s.vehicles.map((x) => <option key={x.id} value={x.id}>{x.plate}</option>)}</select></Field>}
        <Field label="Lệnh điều xe" className={vehicleId ? 'span-all' : ''}><select className="input" value={trip} onChange={(e) => setTrip(e.target.value)}><option value="">— không gắn —</option>{trips.map((t) => <option key={t.id} value={t.id}>{t.orderNo ?? t.code} · {t.from} → {t.to} · {viDate(t.date)}</option>)}</select></Field></> }] },
      { k: 'so-lieu', label: 'Số liệu', groups: [{ k: 'odo-lit', label: 'ODO, số lít, đơn giá', hint: 'ODO giúp tính L/100km và so định mức', cols: 3, body: <>
        <Field label={`ODO trước: ${num(lastOdo)}`}><input className="input" inputMode="numeric" value={odo} onChange={(e) => setOdo(e.target.value)} placeholder="ODO hiện tại" /></Field><Field label="Số lít"><input className="input" inputMode="decimal" value={l} onChange={(e) => setL(e.target.value)} /></Field>
        <Field label="Đơn giá (đ/lít)"><input className="input" inputMode="numeric" value={pr} onChange={(e) => setPr(e.target.value)} /></Field>
        {veh?.tankL && L > veh.tankL && <p role="alert" className="span-all pill pill-bad !whitespace-normal">Số lít vượt dung tích bình {veh.tankL} lít – phiếu sẽ bị đưa vào Cảnh báo.</p>}</> }] },
    ]}
    preview={<div className="space-y-3" data-preview="do-dau"><div className="eyebrow">Phiếu đổ dầu · {viDate(todayISO())}</div><div className="text-[26px] font-bold text-ink tabular-nums leading-none">{num(Math.round(L * P))}đ</div>
      {veh && <span className="plate !text-[15px] !min-w-0 !py-1 !px-2.5">{veh.plate}</span>}
      <div><PrevRow l="Số lít × đơn giá" v={`${num(L, 1)} × ${num(P)}`} /><PrevRow l="Quãng đường từ lần trước" v={km ? `${num(km)} km` : '—'} /><PrevRow l="Tiêu hao" v={rate ? `${num(rate, 1)} L/100km` : '—'} tone={!rate ? undefined : over > tol ? 'bad' : over > 0 ? 'warn' : 'ok'} /><PrevRow l="Định mức xe" v={veh ? `${num(veh.fuelNormL100, 1)} L/100km` : '—'} />{veh?.tankL ? <PrevRow l="Dung tích bình" v={`${veh.tankL} lít`} tone={L > veh.tankL ? 'bad' : undefined} /> : null}{tr && <PrevRow l="Gắn lệnh" v={tr.orderNo ?? tr.code} />}</div>
      {over > tol && <p className="pill pill-bad !whitespace-normal">Vượt định mức {Math.round(over * 100)}% – sẽ vào Cảnh báo.</p>}</div>}
    footer={<><button type="button" className="btn-ghost btn-md" onClick={onDone}>Huỷ</button><button className="btn-primary btn-md min-w-[150px]">Lưu phiếu đổ dầu</button></>} />
}

function EtcLog() {
  const { s } = useOwnerCtx()
  const latestEtc = useMemo(() => s.etcTxns.reduce((m, e) => (e.date > m ? e.date : m), ''), [s.etcTxns])
  const r = useRange('m', latestEtc), [by, setBy] = useState<'thang' | 'xe' | 'tram'>('xe')
  const tx = useMemo(() => s.etcTxns.filter((e) => e.date >= r.from && e.date <= r.to), [s, r.from, r.to])
  const key = (e: typeof tx[number]) => by === 'thang' ? e.date.slice(0, 7) : by === 'xe' ? s.vehicles.find((v) => v.id === e.vehicleId)?.plate ?? '?' : e.stationName
  const groups = [...tx.reduce((m, e) => { const k = key(e), g = m.get(k) ?? { k, n: 0, amt: 0, unmatched: 0 }; g.n++; g.amt += e.amount; if (!e.tripId) g.unmatched++; return m.set(k, g) }, new Map<string, { k: string; n: number; amt: number; unmatched: number }>()).values()].sort((a, b) => b.amt - a.amt)
  const total = tx.reduce((a, e) => a + e.amount, 0)
  return (
    <>
      {r.auto && <AutoRangeNote from={r.from} what="phí ETC" />}
      <Toolbar><RangePicker from={r.from} to={r.to} on={r.set} /><ModeToggle label="Gom theo" v={by} on={setBy} opts={[['thang', 'Tháng'], ['xe', 'Xe'], ['tram', 'Trạm']]} />
        <div className="ml-auto"><ExportBtn onClick={() => exportXlsx(`So-ETC_${r.from}_${r.to}`, [{ name: 'Tổng hợp', rows: [[by === 'thang' ? 'Tháng' : by === 'xe' ? 'Xe' : 'Trạm', 'Lượt', 'Số tiền', 'Chưa khớp chuyến'], ...groups.map((g) => [g.k, g.n, g.amt, g.unmatched])] }, { name: 'Chi tiết', rows: [['Ngày', 'Giờ', 'Xe', 'Trạm', 'Số tiền', 'Lệnh điều xe', 'Nguồn'], ...tx.map((e) => [viDate(e.date), e.time, s.vehicles.find((v) => v.id === e.vehicleId)?.plate ?? '', e.stationName, e.amount, s.trips.find((t) => t.id === e.tripId)?.orderNo ?? '', e.source])] }])} /></div></Toolbar>
      <div className="grid lg:grid-cols-[minmax(0,480px)_1fr] gap-3 items-start">
        <DataTable rows={groups} foot cols={[{ h: by === 'thang' ? 'Tháng' : by === 'xe' ? 'Xe' : 'Trạm', r: (g) => <b>{g.k}</b>, f: 'Cộng' }, { h: 'Lượt', num: true, r: (g) => num(g.n), f: num(tx.reduce((a, e) => a + (e.qty ?? 1), 0)) }, { h: 'Số tiền', num: true, r: (g) => num(g.amt), f: num(total) }, { h: 'Tỷ trọng', num: true, r: (g) => pct(g.amt / Math.max(1, total)) }, { h: 'Chưa khớp', num: true, r: (g) => g.unmatched ? <span className="pill pill-warn">{g.unmatched}</span> : '—' }]} />
        <DataTable rows={[...tx].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))} limit={200} cols={[{ h: 'Ngày giờ', r: (e) => e.batchId === 'excel-so-etc' ? `Tháng ${e.date.slice(5, 7)}/${e.date.slice(0, 4)}` : `${viDate(e.date)} ${e.time}` }, { h: 'Xe', r: (e) => s.vehicles.find((v) => v.id === e.vehicleId)?.plate }, { h: 'Trạm', r: (e) => e.stationName }, { h: 'Lượt', num: true, r: (e) => e.qty ? num(e.qty) : '1' }, { h: 'Số tiền', num: true, r: (e) => num(e.amount) }, { h: 'Lệnh', r: (e) => s.trips.find((t) => t.id === e.tripId)?.orderNo ?? <span className="pill pill-warn">Chưa khớp</span> }, { h: 'Nguồn', r: (e) => e.source === 'import' ? 'Sao kê' : e.source === 'driver' ? 'Lái xe' : 'Tự động' }]} />
      </div>
    </>
  )
}

function Tyres() {
  const { s, tenantId, user } = useOwnerCtx()
  const [st, setSt] = useState('mounted'), [own, setOwn] = useState(''), [mount, setMount] = useState<string | null>(null)
  const ownerName = (id: string) => s.vehicles.find((v) => v.id === id)?.plate ?? s.trailers.find((t) => t.id === id)?.plate ?? '—'
  const rows = useMemo(() => s.tyres.filter((t) => (!st || t.status === st) && (!own || t.ownerId === own)).map((t) => ({ t, d: tyreDepr(s, t) })).sort((a, b) => b.d.pct - a.d.pct), [s, st, own])
  const mounted = s.tyres.filter((t) => t.status === 'mounted').map((t) => ({ t, d: tyreDepr(s, t) }))
  const m0 = todayISO().slice(0, 8) + '01', kmMonth = (id: string) => s.trips.filter((x) => (x.vehicleId === id || x.trailerId === id) && x.status === 'delivered' && x.date >= m0).reduce((a, x) => a + x.distanceKm, 0)
  const monthDepr = mounted.filter((x) => x.t.position !== 'DP').reduce((a, x) => a + kmMonth(x.t.ownerId) * x.d.rate, 0)
  const canEdit = can(s.tenant, user, 'a:catalog')
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-3">
        <Kpi icon={Disc3} color="#1d6ff2" label="Lốp đang lắp" value={num(mounted.length)} sub={`Nguyên giá ${tr(mounted.reduce((a, x) => a + x.t.cost, 0))}`} />
        <Kpi icon={Receipt} color="#ea580c" label="Khấu hao lũy kế" value={tr(mounted.reduce((a, x) => a + x.d.accum, 0))} sub={`Còn lại ${tr(mounted.reduce((a, x) => a + x.d.remain, 0))}`} />
        <Kpi icon={Coins} color="#7c3aed" label="Khấu hao lốp tháng này" value={tr(monthDepr)} sub="= km chạy × nguyên giá ÷ định mức km" />
        <Kpi icon={TriangleAlert} color="#dc2626" label="Sắp hết định mức (≥90%)" value={num(mounted.filter((x) => x.d.pct >= 0.9).length)} sub={`Lốp trong kho: ${s.tyres.filter((t) => t.status === 'stock').length}`} />
      </div>
      <Toolbar><Select label="Tình trạng" value={st} on={setSt} all="Tất cả" opts={[{ v: 'mounted', l: 'Đang lắp' }, { v: 'stock', l: 'Trong kho' }, { v: 'scrapped', l: 'Đã thanh lý' }]} />
        <Select label="Đầu kéo / rơ moóc" value={own} on={setOwn} all="Tất cả" opts={[...s.vehicles.map((v) => ({ v: v.id, l: `Đầu kéo ${v.plate}` })), ...s.trailers.map((t) => ({ v: t.id, l: `Moóc ${t.plate}` }))]} />
        <div className="ml-auto"><ExportBtn onClick={() => exportXlsx('Khau-hao-lop', [{ name: 'Lốp', rows: [['Số serial', 'Hãng', 'Cỡ', 'Gắn trên', 'Vị trí', 'Ngày lắp', 'ODO lắp', 'ODO hiện tại', 'Km đã chạy', 'Định mức km', 'Nguyên giá', 'Đơn giá/km', 'KH lũy kế', 'Còn lại', '% định mức'], ...rows.map(({ t, d }) => [t.serial, t.brand, t.size, ownerName(t.ownerId), t.position, viDate(t.installDate), t.installOdo, d.odo, d.kmRun, t.normKm, t.cost, +d.rate.toFixed(2), Math.round(d.accum), Math.round(d.remain), +(d.pct * 100).toFixed(1)])] }])} /></div></Toolbar>
      <DataTable rows={rows} cols={[
        { h: 'Serial', r: ({ t }) => <b>{t.serial}</b> }, { h: 'Hãng / cỡ', r: ({ t }) => `${t.brand} ${t.size}` }, { h: 'Gắn trên', r: ({ t }) => t.status === 'stock' ? <span className="pill pill-info">Kho</span> : ownerName(t.ownerId) }, { h: 'Vị trí', r: ({ t }) => t.position },
        { h: 'Ngày lắp', r: ({ t }) => t.status === 'stock' ? '—' : viDate(t.installDate) }, { h: 'Km đã chạy', num: true, r: ({ d }) => num(d.kmRun) }, { h: 'Định mức km', num: true, r: ({ t }) => num(t.normKm) },
        { h: 'Nguyên giá', num: true, r: ({ t }) => num(t.cost) }, { h: 'đ/km', num: true, r: ({ d }) => num(d.rate, 2) }, { h: 'KH lũy kế', num: true, r: ({ d }) => num(d.accum) }, { h: 'Còn lại', num: true, r: ({ d }) => num(d.remain) },
        { h: '% định mức', r: ({ d }) => <span className="inline-flex items-center gap-2"><span className="bar w-20"><i className={d.pct >= 1 ? 'b' : d.pct >= 0.85 ? 'w' : ''} style={{ width: `${Math.min(100, d.pct * 100)}%` }} /></span>{pct(d.pct, 0)}</span> },
        { h: '', r: ({ t }) => canEdit && t.status !== 'scrapped' ? (t.status === 'stock' ? <button type="button" className="btn-ghost btn-sm" onClick={() => setMount(t.id)}>Lắp lên xe</button> : <HoldButton label="Giữ để tháo & thanh lý" className="btn-ghost btn-sm text-[var(--bad)]" onConfirm={() => { patch('tyres', t.id, { status: 'scrapped' }); toast(`Đã tháo & thanh lý ${t.serial}`) }}>Thanh lý</HoldButton>) : null },
      ]} />
      <MountSheet id={mount} onClose={() => setMount(null)} tenantId={tenantId} />
    </>
  )
}
function MountSheet({ id, onClose }: { id: string | null; onClose: () => void; tenantId: string }) {
  const { s } = useOwnerCtx()
  const [o, setO] = useState(''), [pos, setPos] = useState('')
  const owner = o || s.vehicles[0]?.id || '', isV = s.vehicles.some((v) => v.id === owner)
  const odo = isV ? s.vehicles.find((v) => v.id === owner)?.odometerKm ?? 0 : s.trailers.find((t) => t.id === owner)?.odometerKm ?? 0
  const cur = s.tyres.find((t) => t.status === 'mounted' && t.ownerId === owner && t.position === pos)
  return <Sheet open={!!id} onClose={onClose} title="Lắp lốp từ kho">
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!pos) return toast('Nhập vị trí lốp', 'err'); update((d) => { const t = d.tyres.find((x) => x.id === id); if (t) Object.assign(t, { status: 'mounted', ownerId: owner, ownerType: isV ? 'vehicle' : 'trailer', position: pos, installOdo: odo, installDate: todayISO(), updatedAt: Date.now() }); const old = cur && d.tyres.find((x) => x.id === cur.id); if (old) Object.assign(old, { status: 'scrapped', updatedAt: Date.now() }) }); toast(cur ? `Đã thay lốp ${cur.serial}` : 'Đã lắp lốp'); onClose() }}>
      <Field label="Lắp lên"><select className="input" value={owner} onChange={(e) => setO(e.target.value)}>{s.vehicles.map((v) => <option key={v.id} value={v.id}>Đầu kéo {v.plate}</option>)}{s.trailers.map((t) => <option key={t.id} value={t.id}>Moóc {t.plate}</option>)}</select></Field>
      <Field label="Vị trí (VD 2TN = trục 2 trái ngoài)"><input className="input" value={pos} onChange={(e) => setPos(e.target.value.toUpperCase())} /></Field>
      <p className="text-[13px] text-muted">ODO lúc lắp: <b>{num(odo)}</b> km. {cur && <>Lốp đang ở vị trí này (<b>{cur.serial}</b>) sẽ được tháo và thanh lý.</>}</p>
      <button className="btn-primary btn-md w-full">Lắp lốp</button>
    </form>
  </Sheet>
}

function Docs() {
  const { s, user } = useOwnerCtx()
  const t = todayISO(), [ed, setEd] = useState<{ kind: 'v' | 't'; id: string } | null>(null)
  const rows = [...s.vehicles.map((v) => ({ kind: 'v' as const, id: v.id, label: v.kind === 'tractor' || !/xe con/i.test(v.model) ? 'Đầu kéo' : 'Xe con', plate: v.plate, reg: v.registrationDue, ins: v.insuranceDue })), ...s.trailers.map((r) => ({ kind: 't' as const, id: r.id, label: 'Sơ mi rơ moóc', plate: r.plate, reg: r.registrationDue, ins: r.insuranceDue }))]
  const dd = (d: string) => (d ? daysBetween(t, d) : 99999), due = (d: string) => { if (!d) return <span className="pill pill-mute">Chưa nhập</span>; const n = daysBetween(t, d); return <span className="inline-flex items-center gap-2">{viDate(d)}<span className={`pill whitespace-nowrap ${n < 0 ? 'pill-bad' : n <= 15 ? 'pill-bad' : n <= 30 ? 'pill-warn' : 'pill-ok'}`}>{n < 0 ? `Quá ${-n} ngày` : n === 0 ? 'Hết hạn hôm nay' : `Còn ${n} ngày`}</span></span> }
  const cur = ed && rows.find((x) => x.id === ed.id)
  return (
    <>
      <Toolbar><p className="text-[12.5px] text-muted">Đỏ: ≤ 15 ngày hoặc quá hạn · Vàng: ≤ 30 ngày. Nhắc tự động trong mục Cảnh báo.</p>
        <div className="ml-auto"><ExportBtn onClick={() => exportXlsx('Dang-kiem-bao-hiem', [{ name: 'Hạn', rows: [['Loại', 'Biển số', 'Hạn đăng kiểm', 'Còn (ngày)', 'Hạn bảo hiểm', 'Còn (ngày)'], ...rows.map((x) => [x.label, x.plate, x.reg ? viDate(x.reg) : '', x.reg ? daysBetween(t, x.reg) : '', x.ins ? viDate(x.ins) : '', x.ins ? daysBetween(t, x.ins) : ''])] }])} /></div></Toolbar>
      <DataTable rows={rows.sort((a, b) => Math.min(dd(a.reg), dd(a.ins)) - Math.min(dd(b.reg), dd(b.ins)))} onRow={can(s.tenant, user, 'a:catalog') ? (x) => setEd({ kind: x.kind, id: x.id }) : undefined} cols={[{ h: 'Biển số', r: (x) => <b>{x.plate}</b> }, { h: 'Loại', r: (x) => x.label }, { h: 'Hạn đăng kiểm', r: (x) => due(x.reg) }, { h: 'Hạn bảo hiểm', r: (x) => due(x.ins) }]} />
      <DocsPanel />
      <Sheet open={!!cur} onClose={() => setEd(null)} title={`Gia hạn ${cur?.plate ?? ''}`}>{cur && <DocForm key={cur.id} reg={cur.reg} ins={cur.ins} onSave={(reg, ins) => { patch(cur.kind === 'v' ? 'vehicles' : 'trailers', cur.id, { registrationDue: reg, insuranceDue: ins }); toast('Đã cập nhật hạn'); setEd(null) }} />}</Sheet>
    </>
  )
}
function DocForm({ reg, ins, onSave }: { reg: string; ins: string; onSave: (r: string, i: string) => void }) {
  const [r, setR] = useState(reg), [i, setI] = useState(ins)
  return <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSave(r, i) }}><Field label="Hạn đăng kiểm mới"><input type="date" className="input" value={r} onChange={(e) => setR(e.target.value)} /></Field><Field label="Hạn bảo hiểm mới"><input type="date" className="input" value={i} onChange={(e) => setI(e.target.value)} /></Field><button className="btn-primary btn-md w-full">Lưu</button></form>
}
function BankDocs() {
  const { s } = useOwnerCtx()
  const t = todayISO(), rows = s.vehicles.filter((v) => v.bankDoc)
  return (
    <>
      <p className="text-[13px] text-muted my-3 max-w-[900px]">Xe đang thế chấp ngân hàng: bản gốc đăng ký do ngân hàng giữ, lái xe mang <b className="text-ink">bản sao có xác nhận của ngân hàng</b> khi chạy. Theo dõi hạn hiệu lực và ai đang cầm để tránh bị giữ xe khi kiểm tra.</p>
      <DataTable rows={rows} empty="Chưa có xe thế chấp" cols={[
        { h: 'Xe', r: (v) => <b>{v.plate}</b> }, { h: 'Ngân hàng', r: (v) => v.bankDoc!.bank }, { h: 'Số xác nhận', r: (v) => v.bankDoc!.certNo }, { h: 'Ngày cấp', r: (v) => viDate(v.bankDoc!.issued) },
        { h: 'Hết hạn', r: (v) => { const n = daysBetween(t, v.bankDoc!.expires); return <span className="inline-flex gap-2 items-center">{viDate(v.bankDoc!.expires)}<span className={`pill ${n < 0 ? 'pill-bad' : n <= 30 ? 'pill-warn' : 'pill-ok'}`}>{n < 0 ? 'Hết hạn' : `${n} ngày`}</span></span> } },
        { h: 'Lái xe đang cầm', r: (v) => s.drivers.find((d) => d.id === (v.bankDoc!.holderDriverId ?? v.driverId))?.name ?? '—' }, { h: 'Bản gốc', r: (v) => v.bankDoc!.original },
      ]} />
    </>
  )
}
