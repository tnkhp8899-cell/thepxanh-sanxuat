// Nhật ký chuyến (lọc, xuất Excel, sửa cân/đơn giá), Lệnh điều xe mới (kiểm tra công nợ, nghỉ phép, định mức dầu), Lịch xe & nghỉ phép.
import { ShareReceipt, SigView, signerLine } from './receipt'
import { Photo } from '../../ui/kit'
import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarRange, RotateCcw } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, ExportBtn, exportXlsx, Field, PrintBtn, RangePicker, Select, Toolbar, openPrint, pct, useRange } from '../../ui/ops'
import { Sheet, toast } from '../../ui/kit'
import { PrevRow, Studio } from '../../ui/Studio'
import { addDays, num, todayISO, uid, viDate } from '../../core/format'
import { currentFuelPrice, customerBlocked, DEBT_LEVEL, DEFAULT_PARAMS, params, tripCost } from '../finance/calc'
import { update } from '../../core/store'
import { notify } from '../../core/notify'
import { TRIP_STATUS } from './service'
import type { Trip } from '../../core/types'
import { can } from '../../core/perm'
import { requestAdvanceForTrip } from './orders'
import { TripGps } from '../gps/TripGps'

export function TripLog() {
  const { s, user } = useOwnerCtx()
  const r = useRange('m'), [cus, setCus] = useState(''), [veh, setVeh] = useState(''), [drv, setDrv] = useState(''), [q, setQ] = useState(''), [low, setLow] = useState(false), [ed, setEd] = useState<Trip | null>(null)
  const minM = params(s).minMarginPct / 100
  const rows = useMemo(() => s.trips.filter((t) => t.date >= r.from && t.date <= r.to && (!cus || t.customerId === cus) && (!veh || t.vehicleId === veh) && (!drv || t.driverId === drv) && (!q || `${t.orderNo} ${t.code} ${t.customer} ${t.from} ${t.to} ${t.note ?? ''}`.toLowerCase().includes(q.toLowerCase())))
    .map((t) => ({ t, c: tripCost(s, t, 'actual') })).filter((x) => !low || (x.t.status === 'delivered' && x.c.margin < minM)).sort((a, b) => b.t.date.localeCompare(a.t.date) || b.t.departAt.localeCompare(a.t.departAt)), [s, r.from, r.to, cus, veh, drv, q, low, minM])
  type R = typeof rows[number]
  const S = (f: (x: R) => number) => rows.reduce((a, x) => a + f(x), 0)
  const pl = (t: Trip) => s.vehicles.find((v) => v.id === t.vehicleId)?.plate ?? '', dn = (t: Trip) => s.drivers.find((d) => d.id === t.driverId)?.name ?? ''
  return (
    <>
      <Toolbar><RangePicker from={r.from} to={r.to} on={r.set} /></Toolbar>
      <Toolbar>
        <Select label="Khách" value={cus} on={setCus} all="Tất cả" opts={s.customers.map((c) => ({ v: c.id, l: c.name }))} />
        <Select label="Xe" value={veh} on={setVeh} all="Tất cả" opts={s.vehicles.map((v) => ({ v: v.id, l: v.plate }))} />
        <Select label="Lái xe" value={drv} on={setDrv} all="Tất cả" opts={s.drivers.map((d) => ({ v: d.id, l: d.name }))} />
        <Field label="Tìm"><input className="input !w-[180px]" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Số lệnh, tuyến, ghi chú" /></Field>
        <label className="flex items-center gap-2 min-h-11 text-[13.5px]"><input type="checkbox" className="w-5 h-5" checked={low} onChange={(e) => setLow(e.target.checked)} />Chỉ chuyến lãi thấp / lỗ (&lt; {num(minM * 100)}%)</label>
        {can(s.tenant, user, 'a:export') && <div className="ml-auto"><ExportBtn onClick={() => exportXlsx(`Nhat-ky-chuyen_${r.from}_${r.to}`, [{ name: 'Nhật ký chuyến', rows: [['Ngày', 'Số lệnh', 'Khách hàng', 'Tuyến', 'Xe', 'Rơ moóc', 'Lái xe', 'Trọng lượng cân (kg)', 'Đơn giá (đ/tấn)', 'Doanh thu', 'Km', 'Lương chuyến', 'Nhiên liệu', 'ETC', 'Lốp+SC', 'Khấu hao+ĐK-BH', 'Lãi gộp', 'Tỷ suất %', 'Trạng thái', 'Ghi chú'], ...rows.map(({ t, c }) => [viDate(t.date), t.orderNo ?? t.code, t.customer, `${t.from} – ${t.to}`, pl(t), s.trailers.find((x) => x.id === t.trailerId)?.plate ?? '', dn(t), t.weighKg ?? Math.round(t.weightTons * 1000), t.unitPrice ?? '', t.revenue, t.distanceKm, Math.round(c.driverPay), Math.round(c.fuel), Math.round(c.etc), Math.round(c.tyre + c.repair), Math.round(c.depreciation + c.regIns), Math.round(c.gross), +(c.margin * 100).toFixed(1), TRIP_STATUS[t.status].label, t.note ?? ''])], widths: [11, 16, 30, 26, 11, 11, 20, 12, 12, 14, 8, 12, 12, 10, 10, 12, 13, 9, 11, 30] }])} /></div>}
      </Toolbar>
      <DataTable rows={rows} foot onRow={(x) => setEd(x.t)} rowCls={(x) => (x.t.status === 'delivered' && x.c.gross < 0 ? 'text-[var(--bad)]' : '')} cols={[
        { h: 'Ngày', r: ({ t }) => viDate(t.date), f: `${rows.length} chuyến` }, { h: 'Số lệnh', r: ({ t }) => <b>{t.orderNo ?? t.code}</b> }, { h: 'Khách', r: ({ t }) => t.customer }, { h: 'Tuyến', r: ({ t }) => `${t.from} – ${t.to}` },
        { h: 'Xe', r: ({ t }) => pl(t) }, { h: 'Lái xe', r: ({ t }) => dn(t) }, { h: 'Cân (kg)', num: true, r: ({ t }) => t.weighKg ? num(t.weighKg) : <span className="pill pill-warn">Chưa cân</span>, f: num(S((x) => x.t.weighKg ?? 0)) },
        { h: 'Đơn giá', num: true, r: ({ t }) => t.unitPrice ? num(t.unitPrice) : '—' }, { h: 'Doanh thu', num: true, r: ({ t }) => num(t.revenue), f: num(S((x) => x.t.revenue)) }, { h: 'Km', num: true, r: ({ t }) => num(t.distanceKm), f: num(S((x) => x.t.distanceKm)) },
        { h: 'Lương chuyến', num: true, r: ({ c }) => num(c.driverPay), f: num(S((x) => x.c.driverPay)) }, { h: 'Lãi gộp', num: true, r: ({ c, t }) => t.status === 'delivered' ? <b className={c.gross < 0 ? 'text-[var(--bad)]' : 'text-[var(--ok)]'}>{num(c.gross)}</b> : '—', f: num(S((x) => (x.t.status === 'delivered' ? x.c.gross : 0))) },
        { h: 'Tỷ suất', num: true, r: ({ c, t }) => t.status === 'delivered' ? <span className={c.margin < minM ? 'pill pill-bad' : ''}>{pct(c.margin)}</span> : '—' },
        { h: 'Trạng thái', r: ({ t }) => <span className={`pill ${t.status === 'delivered' ? 'pill-ok' : t.status === 'running' ? 'pill-info' : t.status === 'pending' ? 'pill-warn' : 'pill-mute'}`}>{TRIP_STATUS[t.status].label}</span> },
        { h: 'Ghi chú', r: ({ t }) => <span className="whitespace-normal inline-block min-w-[160px] text-muted">{t.note ?? ''}</span> },
      ]} />
      <EditTrip t={ed} onClose={() => setEd(null)} />
    </>
  )
}
function EditTrip({ t, onClose }: { t: Trip | null; onClose: () => void }) {
  const [kg, setKg] = useState(''), [price, setPrice] = useState(''), [note, setNote] = useState(''), [hd, setHd] = useState(''), [hdDate, setHdDate] = useState('')
  const [id, setId] = useState('')
  if (t && t.id !== id) { setId(t.id); setKg(String(t.weighKg ?? '')); setPrice(String(t.unitPrice ?? '')); setNote(t.note ?? ''); setHd(t.contractNo ?? ''); setHdDate(t.contractDate ?? '') }
  return (
    <Sheet open={!!t} onClose={onClose} title={`Chuyến ${t?.orderNo ?? t?.code ?? ''}`}>
      {t && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const K = Number(kg.replace(/\D/g, '')), P = Number(price.replace(/\D/g, '')); update((d) => { const x = d.trips.find((y) => y.id === t.id); if (x) { x.weighKg = K || undefined; x.unitPrice = P || undefined; if (K && P) { x.revenue = Math.round((K / 1000) * P); x.weightTons = K / 1000 } x.note = note || undefined; x.contractNo = hd.trim() || undefined; x.contractDate = hdDate || undefined; x.updatedAt = Date.now(); x.synced = false } }); toast('Đã cập nhật chuyến'); onClose() }}>
        <p className="text-[13px] text-muted">{viDate(t.date)} · {t.from} → {t.to} · {t.customer}</p>
        {(t.deliveryAddress || t.receiverPhone || t.stops?.length) && <p className="text-[13px]">Giao tới: <b>{t.deliveryAddress ?? t.to}</b>{t.receiverName || t.receiverPhone ? ` · ${t.receiverName ?? ''} ${t.receiverPhone ?? ''}` : ''}{t.stops?.length ? ` · Dừng: ${t.stops.join(' → ')}` : ''}</p>}
        {t.status === 'delivered' && <div className="card p-3 space-y-2" data-testid="pod-owner"><b className="text-[13.5px] text-ink">Biên nhận giao hàng{t.completedAt ? ` · ${new Date(t.completedAt).toLocaleString('vi-VN')}` : ''}</b>
          <div className="flex flex-wrap gap-2">{(t.podPhotoIds ?? []).map((p) => <Photo key={p} id={p} className="w-20 h-20 rounded-lg" alt="Ảnh giao hàng" />)}{(t.photos ?? []).map((p, i) => <img key={i} src={p} alt="Ảnh giao hàng" className="w-20 h-20 object-cover rounded-lg border border-line" />)}</div>
          {(t.signatureId || t.signature) && <div data-testid="owner-sign"><SigView id={t.signatureId} legacy={t.signature} className="h-16 w-full" /><p className="text-[12.5px] text-ink mt-1">Người nhận ký: <b>{signerLine(t)}</b></p></div>}
          <div className="flex flex-wrap gap-2"><ShareReceipt t={t} className="btn-ghost btn-sm" /><PrintBtn kind="bien-nhan" id={t.id} label="Biên nhận (PDF)" sm /></div></div>}
        <div className="grid grid-cols-2 gap-2"><Field label="Trọng lượng cân (kg)"><input className="input" inputMode="numeric" value={kg} onChange={(e) => setKg(e.target.value)} /></Field><Field label="Đơn giá (đ/tấn)"><input className="input" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} /></Field></div>
        {Number(kg) > 0 && Number(price) > 0 && <p className="text-[13px]">Doanh thu = {num(Number(kg) / 1000, 3)} tấn × {num(Number(price))} = <b>{num(Math.round(Number(kg) / 1000 * Number(price)))}đ</b></p>}
        <div className="grid grid-cols-2 gap-2"><Field label="Số hợp đồng vận chuyển"><input className="input" value={hd} onChange={(e) => setHd(e.target.value)} /></Field><Field label="Ngày ký hợp đồng"><input type="date" className="input" value={hdDate} onChange={(e) => setHdDate(e.target.value)} /></Field></div>
        <p className="text-[12.5px] text-muted">Xác nhận khối lượng đã xếp: {t.loadConfirm ? <b className="text-ink">{num(t.loadConfirm.kg)} kg · {t.loadConfirm.name} · {new Date(t.loadConfirm.at).toLocaleString('vi-VN')}</b> : 'chưa có (lái xe lấy chữ ký chủ hàng khi xếp hàng)'}</p>
        {(t.orderPay != null || t.fixedPay != null || t.fuelPx || t.costAdj != null || t.salesRep || t.checkState) && <p className="text-[12.5px] text-muted" data-testid="trip-xl">{[t.orderPay != null && `Cước lệnh ${num(t.orderPay)}`, t.fixedPay != null && `cước khoán ${num(t.fixedPay)}`, t.fuelPx && `giá dầu tính giá vốn ${num(t.fuelPx)} đ/lít`, t.costAdj != null && `giá vốn điều chỉnh ${num(t.costAdj)}`, t.salesRep && `NV phụ trách ${t.salesRep}`, t.checkState && `trạng thái sổ: ${t.checkState}`].filter(Boolean).join(' · ')}</p>}
        <TripGps t={t} />
        <Field label="Ghi chú"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="flex flex-wrap gap-2"><button className="btn-primary btn-md flex-1">Lưu</button><PrintBtn kind="giay-van-tai" id={t.id} label="Giấy vận tải" /><PrintBtn kind="lenh" id={t.id} label="In lệnh điều xe" /></div>
      </form>}
    </Sheet>
  )
}

export function OrderSheet({ open, onClose, date, customerId = '' }: { open: boolean; onClose: () => void; date: string; customerId?: string }) {
  const { s, user } = useOwnerCtx()
  const vs = s.vehicles.filter((v) => v.status !== 'offline')
  const [f, setF] = useState({ customerId, routeId: '', cargoTypeId: '', vehicleId: '', trailerId: '', driverId: '', date, departAt: '07:00', tons: '', advance: '', note: '', addr: '', recv: '', recvPhone: '', stops: '', hd: '', hdDate: '' })
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  const cu = s.customers.find((c) => c.id === f.customerId), routes = s.routes.filter((r) => !r.customerId || !f.customerId || r.customerId === f.customerId)
  const rt = s.routes.find((r) => r.id === f.routeId), veh = s.vehicles.find((v) => v.id === (f.vehicleId || vs[0]?.id))
  const drvId = f.driverId || veh?.driverId || '', trl = f.trailerId || veh?.trailerId || ''
  const block = customerBlocked(s, f.customerId), leave = s.leaves.find((l) => l.driverId === drvId && l.status !== 'tu_choi' && l.status !== 'huy' && l.from <= f.date && l.to >= f.date)
  const tons = Number(f.tons.replace(',', '.')) || rt?.payloadTons || 0, revenue = rt ? Math.round(tons * rt.unitPrice) : 0, quota = rt && veh ? Math.round(rt.km * veh.fuelNormL100 / 100) : 0
  const last = [...s.trips].filter((t) => t.routeId && t.status !== 'cancelled' && (!f.customerId || t.customerId === f.customerId)).sort((a, b) => (b.date + b.departAt).localeCompare(a.date + a.departAt))[0]
  const repeat = () => { if (!last) return; setF((x) => ({ ...x, customerId: last.customerId ?? x.customerId, routeId: last.routeId ?? '', cargoTypeId: last.cargoTypeId ?? '', vehicleId: last.vehicleId, trailerId: last.trailerId ?? '', driverId: last.driverId, departAt: last.departAt || x.departAt, tons: last.weightTons ? String(last.weightTons) : '' })); toast(`Đã chép từ chuyến ${last.orderNo ?? last.code} – kiểm tra lại ngày giờ`) }
  const save = (print: boolean) => {
    if (!cu || !rt || !veh || !drvId) return toast('Chọn khách hàng, tuyến, xe và lái xe', 'err')
    if (block && user.role !== 'owner') return toast(`Khách đang nợ quá hạn ${block.maxOverdueDays} ngày – cần chủ doanh nghiệp duyệt`, 'err')
    const ym = f.date.slice(2, 4) + f.date.slice(5, 7), head = `LĐX-${ym}-`, n = s.trips.filter((t) => t.orderNo?.startsWith(head)).map((t) => +t.orderNo!.slice(head.length) || 0)
    const [h, m] = f.departAt.split(':').map(Number), eta = h * 60 + m + Math.round(rt.km / 2 * 1.6 + 90)
    const t: Trip = { id: uid('trip'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, code: `CX-${f.date.slice(0, 4)}-${String(s.trips.length + 1).padStart(5, '0')}`, orderNo: head + String((n.length ? Math.max(...n) : 0) + 1).padStart(4, '0'), from: rt.from, to: rt.to, customer: cu.name, customerId: cu.id, routeId: rt.id, cargoTypeId: f.cargoTypeId || rt.cargoTypeId, vehicleId: veh.id, trailerId: trl || undefined, driverId: drvId, date: f.date, departAt: f.departAt, etaAt: `${String(Math.floor(eta / 60) % 24).padStart(2, '0')}:${String(eta % 60).padStart(2, '0')}`, status: 'pending', weightTons: tons, revenue, distanceKm: rt.km, unitPrice: rt.unitPrice, driverPay: rt.driverPay, loadingFee: rt.loadingFee * tons, fuelQuotaL: quota, advance: Number(f.advance.replace(/\D/g, '')) || undefined, note: f.note || undefined, branch: veh.branch, checklist: [false, false, false, false, false], photos: [] }
    Object.assign(t, { deliveryAddress: (f.addr || cu.address || '').trim() || undefined, receiverName: (f.recv || cu.contact || '').trim() || undefined, receiverPhone: (f.recvPhone || cu.phone || '').replace(/[^\d+]/g, '') || undefined, stops: f.stops.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 10), contractNo: (f.hd || cu.contractNo || '').trim() || undefined, contractDate: f.hdDate || cu.contractDate || undefined, gvtNo: t.orderNo!.replace('LĐX', 'GVT'), ...(cu.lat != null && cu.lng != null ? { destLat: cu.lat, destLng: cu.lng, geoRadiusM: 300 } : {}) })
    update((d) => { d.trips.push(t) })
    notify({ tenantId: s.tenant.id, driverId: drvId, level: 'cao', title: `Lệnh điều xe mới ${t.orderNo}`, body: `${t.from} → ${t.to} · ${viDate(t.date)} ${t.departAt} · ${cu.name}`, to: '/driver' }, { local: false })
    if (t.advance) requestAdvanceForTrip(s, t, user.name)
    toast(`Đã giao lệnh ${t.orderNo} cho lái xe`); onClose()
    if (print) openPrint('lenh', t.id)
  }
  return (
    open ? <Studio title="Lệnh điều xe mới" onClose={onClose} onSubmit={() => save(false)} testId="studio-lenh"
      steps={[
        { k: 'khach', label: 'Khách & tuyến', groups: [
          { k: 'khach-hang', label: 'Khách hàng', hint: 'Kiểm tra công nợ trước khi nhận chuyến', body: <>{last && <div className="span-all flex flex-wrap items-center gap-2 text-[12.5px] text-muted"><button type="button" className="btn-ghost btn-sm" onClick={repeat}><RotateCcw className="w-4 h-4" />Lặp lại chuyến gần nhất</button><span className="truncate">{last.orderNo ?? last.code} · {last.from} → {last.to} · {viDate(last.date)}</span></div>}<div className="span-all"><Field label="Khách hàng"><select className="input" value={f.customerId} onChange={(e) => set('customerId', e.target.value)}><option value="">— chọn —</option>{s.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field></div><Field label="Số hợp đồng vận chuyển"><input className="input" value={f.hd} placeholder={cu?.contractNo || 'Nếu có – in lên giấy vận tải'} onChange={(e) => set('hd', e.target.value)} /></Field><Field label="Ngày ký hợp đồng"><input type="date" className="input" value={f.hdDate || cu?.contractDate || ''} onChange={(e) => set('hdDate', e.target.value)} /></Field>{block && <div className="span-all">{block && <div className="card p-2.5 border-[var(--bad)] text-[13px] flex gap-2"><AlertTriangle className="w-4 h-4 text-[var(--bad)] shrink-0 mt-0.5" /><span><b className="text-[var(--bad)]">{DEBT_LEVEL.block.label}</b>. Nợ quá hạn {num(block.overdue)}đ, lâu nhất {block.maxOverdueDays} ngày. {user.role === 'owner' ? 'Bạn là chủ DN nên vẫn có thể giao lệnh.' : 'Cần chủ doanh nghiệp duyệt.'}</span></div>}</div>}</> },
          { k: 'tuyen', label: 'Tuyến & hàng hoá', hint: 'Giá cước, km, lương chuyến lấy theo bảng giá', body: <><div className="span-all"><Field label="Tuyến (bảng giá)"><select className="input" value={f.routeId} onChange={(e) => set('routeId', e.target.value)}><option value="">— chọn —</option>{routes.map((r) => <option key={r.id} value={r.id}>{r.code} · {r.from} → {r.to} · {num(r.unitPrice)}đ/tấn</option>)}</select></Field></div><Field label="Hàng hoá"><select className="input" value={f.cargoTypeId || rt?.cargoTypeId || ''} onChange={(e) => set('cargoTypeId', e.target.value)}><option value="">—</option>{s.cargoTypes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field></> },
          { k: 'giao', label: 'Điểm giao hàng', hint: 'Lái xe bấm dẫn đường & gọi người nhận ngay trên app', body: <><div className="span-all"><Field label="Địa chỉ giao hàng"><input className="input" value={f.addr} placeholder={cu?.address || 'Số nhà, đường, phường/xã, tỉnh'} onChange={(e) => set('addr', e.target.value)} /></Field></div><Field label="Người nhận"><input className="input" value={f.recv} placeholder={cu?.contact || ''} onChange={(e) => set('recv', e.target.value)} /></Field><Field label="SĐT người nhận"><input className="input" inputMode="tel" value={f.recvPhone} placeholder={cu?.phone || ''} onChange={(e) => set('recvPhone', e.target.value)} /></Field><div className="span-all"><Field label="Điểm dừng thêm (mỗi dòng 1 điểm, theo thứ tự)"><textarea className="input min-h-[64px]" value={f.stops} onChange={(e) => set('stops', e.target.value)} /></Field></div></> },
        ] },
        { k: 'xe', label: 'Xe & lái xe', groups: [
          { k: 'dau-keo', label: 'Đầu kéo & rơ moóc', body: <><Field label="Đầu kéo"><select className="input" value={veh?.id ?? ''} onChange={(e) => setF((x) => ({ ...x, vehicleId: e.target.value, driverId: '', trailerId: '' }))}>{vs.map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}</select></Field><Field label="Rơ moóc"><select className="input" value={trl} onChange={(e) => set('trailerId', e.target.value)}><option value="">— không —</option>{s.trailers.map((t) => <option key={t.id} value={t.id}>{t.plate}</option>)}</select></Field></> },
          { k: 'lai-xe', label: 'Lái xe', hint: 'Mặc định lái xe chính của xe', body: <><div className="span-all"><Field label="Lái xe"><select className="input" value={drvId} onChange={(e) => set('driverId', e.target.value)}>{s.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field></div>{leave && <div className="span-all">{leave && <p className="text-[13px] text-[var(--warn)] flex gap-1.5"><CalendarRange className="w-4 h-4 shrink-0 mt-0.5" />Lái xe {leave.status === 'cho' ? 'đang xin' : 'đã được duyệt'} nghỉ {viDate(leave.from)}–{viDate(leave.to)}: {leave.reason}</p>}</div>}</> },
        ] },
        { k: 'lich', label: 'Lịch & tải', groups: [{ k: 'gio', label: 'Ngày, giờ, tải', cols: 3, body: <><Field label="Ngày"><input type="date" className="input" value={f.date} onChange={(e) => set('date', e.target.value)} /></Field><Field label="Giờ đi"><input type="time" className="input" value={f.departAt} onChange={(e) => set('departAt', e.target.value)} /></Field><Field label="Tấn dự kiến"><input className="input" inputMode="decimal" value={f.tons} placeholder={rt ? String(rt.payloadTons) : ''} onChange={(e) => set('tons', e.target.value)} /></Field></> }] },
        { k: 'ung', label: 'Tạm ứng & ghi chú', groups: [{ k: 'tam-ung', label: 'Tạm ứng & lời nhắn', body: <><Field label="Tạm ứng kèm lệnh (đ)"><input className="input" inputMode="numeric" value={f.advance} onChange={(e) => set('advance', e.target.value)} placeholder="0" /></Field><div className="span-all"><Field label="Ghi chú cho lái xe"><input className="input" value={f.note} onChange={(e) => set('note', e.target.value)} /></Field></div></> }] },
      ]}
      preview={(() => { const p = params(s), lastFuel = s.costs.filter((c) => c.type === 'fuel' && c.unitPrice).sort((a, b) => b.date.localeCompare(a.date))[0]?.unitPrice, fp0 = currentFuelPrice(s) || p.fuelPrice, fp = fp0 || lastFuel || DEFAULT_PARAMS.fuelPrice, fuel = quota * fp, pay = rt?.driverPay ?? 0, etc = rt?.etcFee ?? 0, load = Math.round((rt?.loadingFee ?? 0) * tons), cost = fuel + pay + etc + load, margin = revenue - cost, pc = revenue ? Math.round(margin / revenue * 100) : 0, drv = s.drivers.find((x) => x.id === drvId)
        return <div className="space-y-3" data-preview="lenh"><div><div className="text-[12px] text-muted">{viDate(f.date)} · {f.departAt}</div><div className="text-[18px] font-bold text-ink leading-snug">{rt ? `${rt.from} → ${rt.to}` : 'Chọn tuyến'}</div><div className="text-[12.5px] text-muted">{cu?.name ?? 'Chưa chọn khách hàng'}</div></div>
          <div className="flex flex-wrap items-center gap-1.5">{veh && <span className="plate !text-[15px] !min-w-0 !py-1 !px-2.5">{veh.plate}</span>}<span className="text-[13px] text-ink">{drv?.name ?? 'Chưa có lái xe'}</span>{block && <span className="pill pill-bad">Nợ quá hạn</span>}{leave && <span className="pill pill-warn">Lái xe nghỉ</span>}</div>
          <div><PrevRow l="Tải dự kiến" v={tons ? `${tons} tấn` : '—'} /><PrevRow l="Km khứ hồi" v={rt ? num(rt.km) : '—'} /><PrevRow l={fp0 ? 'Dầu khoán' : 'Dầu khoán (giá dầu tạm tính)'} v={`${num(quota)} lít × ${num(fp)} = ${num(fuel)}đ`} tone={fp0 ? undefined : 'warn'} /><PrevRow l="Lương chuyến + ETC + bốc xếp" v={`${num(pay + etc + load)}đ`} /><PrevRow l="Doanh thu dự kiến" v={`${num(revenue)}đ`} /><PrevRow l="Lãi gộp dự kiến" v={`${num(margin)}đ · ${pc}%`} tone={!rt ? undefined : pc < (p.minMarginPct || 0) ? (margin < 0 ? 'bad' : 'warn') : 'ok'} /></div></div> })()}
      footer={<><button type="button" className="btn-ghost btn-md" onClick={() => save(true)}>Giao & in lệnh</button><button className="btn-primary btn-md min-w-[140px]">Giao lệnh</button></>} /> : null
  )
}

export function Schedule() {
  const { s } = useOwnerCtx()
  const [from, setFrom] = useState(addDays(todayISO(), -3))
  const days = Array.from({ length: 14 }, (_, i) => addDays(from, i)), t = todayISO()
  const LT = { phep: 'P', om: 'Ô', rieng: 'R' } as const
  return (
    <>
      <Toolbar><Field label="Từ ngày"><input type="date" className="input !w-[160px]" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field>
        <p className="text-[12.5px] text-muted">Số = số chuyến trong ngày. <span className="pill pill-warn">P/Ô/R</span> nghỉ phép / ốm / việc riêng đã duyệt, viền gạch = đang chờ duyệt.</p></Toolbar>
      <DataTable rows={s.drivers} maxH="70vh" cols={[{ h: 'Lái xe', r: (d) => <span><b>{d.name}</b><span className="block text-[11.5px] text-muted">{s.vehicles.find((v) => v.id === d.vehicleId)?.plate ?? 'Chưa gán xe'}</span></span> },
        ...days.map((x) => ({ h: <span className={x === t ? 'text-primary' : ''}>{x.slice(8)}/{x.slice(5, 7)}</span>, num: true, r: (d: typeof s.drivers[number]) => {
          const lv = s.leaves.find((l) => l.driverId === d.id && (l.status === 'duyet' || l.status === 'cho') && l.from <= x && l.to >= x), n = s.trips.filter((tr) => tr.driverId === d.id && tr.date === x && tr.status !== 'cancelled').length
          return <span className="inline-flex gap-1 items-center justify-end">{lv && <span className={`pill pill-warn ${lv.status === 'cho' ? 'outline outline-1 outline-dashed' : ''}`} title={lv.reason}>{LT[lv.type] ?? 'P'}{lv.half ? '½' : ''}</span>}{n ? <b>{n}</b> : <span className="text-muted">·</span>}</span>
        } }))]} />
    </>
  )
}
