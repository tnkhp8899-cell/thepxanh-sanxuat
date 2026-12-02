// KHÁCH HÀNG: tổng quan + danh sách + công nợ tất cả khách + tuyến & bảng giá + báo giá + hàng hoá + tham số;
// trang riêng từng khách: Tổng quan (phải thu/đã thu/còn nợ/quá hạn theo tuổi nợ, hạn mức, thao tác nhanh), Chuyến hàng, Giá cước & hợp đồng,
// Công nợ (sổ chi tiết), Hoá đơn, Người liên hệ & địa chỉ giao nhận, Báo cáo doanh thu.
import { SigView } from '../trips/receipt'
import { PrevRow, Studio } from '../../ui/Studio'
import { ImportCard } from '../import/ImportPage'
import { lazy, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { AlertTriangle, BadgeDollarSign, Boxes, Building2, CircleDollarSign, FileSpreadsheet, HandCoins, LayoutDashboard, List, MapPinned, Pencil, Plus, Receipt, Route as RouteIcon, SlidersHorizontal, Trash2, Truck, Wallet } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import Hub from '../../ui/Hub'
import HubOverview from '../../ui/HubOverview'
import { Card } from '../../ui/owner'
import { DataTable, ExportBtn, exportXlsx, Field, Only, PrintBtn, Toolbar } from '../../ui/ops'
import { BarLine } from '../../ui/charts'
import { Sheet, toast } from '../../ui/kit'
import { can } from '../../core/perm'
import { update, type Scoped } from '../../core/store'
import { addDays, num, todayISO, tr, uid, viDate } from '../../core/format'
import type { Customer } from '../../core/types'
import { debts, DEBT_LEVEL, params, tripCost } from '../finance/calc'
import { createVoucher } from '../finance/service'
import { CatalogEditor, catalogDefaults } from '../catalog/CatalogPage'
import { ParamsTab } from '../../apps/owner/SettingsPage'
import { OrderSheet } from '../trips/TripLog'
import { DetailHead, DetailTabs, Info, Note } from './ui'
import { collected, customerOf, gross, revenue, tripsIn, by, plateOf, driverOf } from './lib'
import type { Span } from '../../ui/period'

const DebtPage = lazy(() => import('../finance/DebtPage'))
const CatalogPage = lazy(() => import('../catalog/CatalogPage'))

const debtNow = (s: Scoped) => debts(s, todayISO().slice(0, 8) + '01', todayISO())
export default function CustomerHub() {
  const { s, user } = useOwnerCtx(), c = (k: string) => can(s.tenant, user, k)
  const over = useMemo(() => debtNow(s).filter((d) => d.overdue > 0).length, [s])
  return <Hub base="/owner/khach-hang" label="Khách hàng" detail={(id) => <CustomerDetail id={id} />} sections={[
    { k: 'tong-quan', label: 'Tổng quan', icon: LayoutDashboard, el: () => <CustomerOverview /> },
    { k: 'danh-sach', label: `Danh sách (${s.customers.length})`, icon: List, el: () => <><ImportCard k="khach-hang" /><CustomerList /></> },
    { k: 'cong-no', label: 'Công nợ', icon: HandCoins, hidden: !c('m:cong-no'), cnt: over || undefined, el: () => <DebtPage /> },
    { k: 'tuyen', label: 'Tuyến & bảng giá', icon: RouteIcon, el: () => <Only k={['tuyen']}><CatalogPage /></Only> },
    { k: 'bao-gia', label: 'Báo giá', icon: FileSpreadsheet, el: () => <Only k={['bao-gia']}><CatalogPage /></Only> },
    { k: 'hang-hoa', label: 'Hàng hoá', icon: Boxes, el: () => <Only k={['hang-hoa']}><CatalogPage /></Only> },
    { k: 'tham-so', label: 'Tham số công nợ', icon: SlidersHorizontal, el: () => <ParamsTab keys={['blockOverdueDays']} note="Khách nợ quá hạn quá số ngày này sẽ bị chặn nhận lệnh mới (chỉ chủ doanh nghiệp được tạo). Hạn thanh toán và hạn mức công nợ đặt riêng từng khách trong “Sửa khách”." /> },
  ]} />
}

const cusMetrics = (s: Scoped, customerId?: string) => [
  { k: 'rev', label: 'Doanh thu', unit: 'vnd' as const, icon: CircleDollarSign, better: 'up' as const, chart: true, color: '#1d6ff2', get: (p: Span) => revenue(s, p, { customerId }) },
  { k: 'paid', label: 'Đã thu', unit: 'vnd' as const, icon: Wallet, better: 'up' as const, chart: true, color: '#16a34a', get: (p: Span) => collected(s, p, customerId) },
  { k: 'gross', label: 'Lãi gộp', unit: 'vnd' as const, icon: BadgeDollarSign, better: 'up' as const, chart: true, line: true, color: '#7c3aed', get: (p: Span) => gross(s, p, { customerId }) },
  { k: 'trips', label: 'Chuyến hàng', icon: Truck, better: 'up' as const, get: (p: Span) => tripsIn(s, p, { customerId }).length },
  { k: 'tons', label: 'Sản lượng (tấn)', icon: Boxes, better: 'up' as const, get: (p: Span) => tripsIn(s, p, { customerId }).reduce((a, t) => a + t.weightTons, 0) },
]
function CustomerOverview() {
  const { s } = useOwnerCtx(), dd = useMemo(() => debtNow(s), [s])
  const tot = dd.reduce((a, d) => ({ closing: a.closing + d.closing, overdue: a.overdue + d.overdue }), { closing: 0, overdue: 0 })
  const live = s.vehicles.filter((v) => s.trips.some((t) => t.vehicleId === v.id && t.status === 'running' && t.customerId))
  return (
    <HubOverview id="khach-hang" chartTitle="Doanh thu, tiền thu & lãi gộp từ khách hàng"
      metrics={[...cusMetrics(s), { k: 'debt', label: 'Còn phải thu', unit: 'vnd', icon: HandCoins, better: 'down', get: () => tot.closing, sub: () => `quá hạn ${tr(tot.overdue)}`, to: '/owner/khach-hang/cong-no' }]}
      donuts={[{ title: 'Doanh thu theo khách hàng', unit: 'vnd', get: (p) => by(tripsIn(s, p), (t) => customerOf(s, t), (t) => t.revenue) }, { title: 'Tuổi nợ hiện tại', unit: 'vnd', to: '/owner/khach-hang/cong-no', get: () => [{ label: 'Trong hạn', value: dd.reduce((a, d) => a + d.buckets[0], 0) }, { label: 'Quá hạn 1–30 ngày', value: dd.reduce((a, d) => a + d.buckets[1], 0) }, { label: 'Quá hạn 31–60 ngày', value: dd.reduce((a, d) => a + d.buckets[2], 0) }, { label: 'Quá hạn trên 60 ngày', value: dd.reduce((a, d) => a + d.buckets[3], 0) }] }]}
      map={{ title: 'Xe đang giao nhận hàng cho khách', points: live, to: '/owner/dieu-khien/ban-do', empty: 'Không có xe đang chạy chuyến cho khách' }}>
      <CustomerList compact />
    </HubOverview>
  )
}

export function CustomerList({ compact = false }: { compact?: boolean }) {
  const { s, user } = useOwnerCtx(), nav = useNavigate(), [q, setQ] = useState(''), [ed, setEd] = useState<Record<string, unknown> | null>(null)
  const dd = useMemo(() => new Map(debtNow(s).map((d) => [d.c.id, d])), [s]), y0 = todayISO().slice(0, 5) + '01-01'
  const rows = s.customers.filter((c) => !q || `${c.code} ${c.name} ${c.phone} ${c.taxCode}`.toLowerCase().includes(q.toLowerCase())).map((c) => ({ c, d: dd.get(c.id), rev: revenue(s, { from: y0, to: todayISO() }, { customerId: c.id }) }))
  return (
    <div className={compact ? '' : 'pt-1'}>
      <Toolbar>{compact ? <h3 className="text-[15px] font-bold text-ink self-center">Danh sách khách hàng ({s.customers.length})</h3> : <Field label="Tìm"><input className="input !w-[220px]" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mã, tên, MST, điện thoại…" /></Field>}
        <div className="ml-auto flex gap-2">{can(s.tenant, user, 'a:catalog') && <button type="button" className="btn-primary btn-md" onClick={() => setEd(catalogDefaults('khach-hang', s))}><Plus className="w-4 h-4" />Thêm khách</button>}
          <ExportBtn onClick={() => exportXlsx('Danh-sach-khach-hang', [{ name: 'Khách hàng', rows: [['Mã', 'Tên', 'Nhóm', 'Sản phẩm', 'NV phụ trách', 'Miền', 'Ghi chú', 'MST', 'Điện thoại', 'Hạn TT (ngày)', 'Hạn mức', 'Doanh thu năm', 'Còn nợ', 'Quá hạn'], ...rows.map((r) => [r.c.code, r.c.name, r.c.group ?? '', r.c.product ?? '', r.c.salesRep ?? '', r.c.region ?? '', r.c.note ?? '', r.c.taxCode, r.c.phone, r.c.creditDays, r.c.creditLimit ?? '', Math.round(r.rev), Math.round(r.d?.closing ?? 0), Math.round(r.d?.overdue ?? 0)])] }])} /></div></Toolbar>
      <DataTable rows={rows} onRow={(r) => nav(`/owner/khach-hang/chi-tiet/${r.c.id}`, { viewTransition: true })} empty="Chưa có khách hàng — bấm “Thêm khách”" cols={[
        { h: 'Khách hàng', r: (r) => <b className="text-primary">{r.c.name}</b> }, { h: 'Mã', r: (r) => r.c.code }, { h: 'Nhóm', r: (r) => r.c.group ?? '' }, { h: 'NV phụ trách', r: (r) => r.c.salesRep ?? '' }, { h: 'Điện thoại', r: (r) => r.c.phone },
        { h: 'Doanh thu năm', num: true, r: (r) => tr(r.rev) }, { h: 'Còn nợ', num: true, r: (r) => tr(r.d?.closing ?? 0) },
        { h: 'Quá hạn', num: true, r: (r) => r.d?.overdue ? <span className="text-[var(--bad)] font-semibold">{tr(r.d.overdue)}</span> : '—' },
        { h: 'Tình trạng', r: (r) => { const over = r.c.creditLimit && (r.d?.closing ?? 0) > r.c.creditLimit; return over ? <span className="pill pill-bad">Vượt hạn mức</span> : r.d ? <span className={`pill ${DEBT_LEVEL[r.d.level].cls}`}>{r.d.level === 'ok' ? 'Trong hạn' : r.d.level === 'remind' ? 'Quá hạn' : 'Chặn lệnh mới'}</span> : '' } },
      ]} />
      {ed && <CatalogEditor k="khach-hang" rec={ed} onClose={() => setEd(null)} onSaved={(id) => !ed.id && nav(`/owner/khach-hang/chi-tiet/${id}`, { viewTransition: true })} />}
    </div>
  )
}

// ---------------- Trang riêng từng khách ----------------
function CustomerDetail({ id }: { id: string }) {
  const { s, user } = useOwnerCtx(), c = s.customers.find((x) => x.id === id), [ed, setEd] = useState(false), [act, setAct] = useState<'debt' | 'pay' | 'trip' | null>(null)
  const d = useMemo(() => c && debtNow(s).find((x) => x.c.id === c.id), [s, c])
  if (!c || !d) return <div className="card p-6 text-center text-muted">Không tìm thấy khách hàng.</div>
  const over = !!c.creditLimit && d.closing > c.creditLimit, cv = can(s.tenant, user, 'a:voucher')
  const quick = <>{cv && <button type="button" className="btn-ghost btn-md" onClick={() => setAct('debt')}><Receipt className="w-4 h-4" />Ghi công nợ</button>}{cv && <button type="button" className="btn-primary btn-md" onClick={() => setAct('pay')}><Wallet className="w-4 h-4" />Thu tiền</button>}{can(s.tenant, user, 'a:trip') && <button type="button" className="btn-ghost btn-md" onClick={() => setAct('trip')}><Truck className="w-4 h-4" />Tạo chuyến</button>}</>
  return (
    <div>
      <DetailHead back="/owner/khach-hang/danh-sach" backLabel="danh sách khách hàng" icon={Building2} color="#0f766e" title={c.name} badge={over ? <span className="pill pill-bad">Vượt hạn mức công nợ</span> : <span className={`pill ${DEBT_LEVEL[d.level].cls}`}>{d.level === 'ok' ? 'Trong hạn' : d.level === 'remind' ? 'Có nợ quá hạn' : 'Chặn lệnh mới'}</span>}
        sub={`${c.code} · MST ${c.taxCode || '—'} · ${c.phone || ''} · Hạn thanh toán ${c.creditDays} ngày`}
        actions={<>{quick}{can(s.tenant, user, 'a:catalog') && <button type="button" className="btn-ghost btn-md" onClick={() => setEd(true)}><Pencil className="w-4 h-4" />Sửa khách</button>}</>} />
      <DetailTabs label="Thông tin khách hàng" tabs={[{ k: 'tong-quan', label: 'Tổng quan' }, { k: 'chuyen', label: 'Chuyến hàng' }, { k: 'gia-cuoc', label: 'Giá cước & hợp đồng' }, { k: 'cong-no', label: 'Công nợ' }, { k: 'hoa-don', label: 'Hoá đơn' }, { k: 'lien-he', label: 'Người liên hệ & địa chỉ' }, { k: 'bao-cao', label: 'Báo cáo doanh thu' }]} render={(k) =>
        k === 'tong-quan' ? <CusSummary c={c} d={d} over={over} quick={quick} />
        : k === 'chuyen' ? <CusTrips c={c} />
        : k === 'gia-cuoc' ? <CusRates c={c} />
        : k === 'cong-no' ? <CusLedger c={c} />
        : k === 'hoa-don' ? <CusInvoices c={c} />
        : k === 'lien-he' ? <CusContacts c={c} />
        : <CusReport c={c} />} />
      {ed && <CatalogEditor k="khach-hang" rec={c as unknown as Record<string, unknown>} onClose={() => setEd(false)} />}
      {act === 'pay' && <PaySheet c={c} owed={d.closing} onClose={() => setAct(null)} />}
      {act === 'debt' && <DebtSheet c={c} onClose={() => setAct(null)} />}
      {act === 'trip' && <OrderSheet open onClose={() => setAct(null)} date={todayISO()} customerId={c.id} />}
    </div>
  )
}
function CusSummary({ c, d, over, quick }: { c: Customer; d: ReturnType<typeof debts>[number]; over: boolean; quick: React.ReactNode }) {
  const { s } = useOwnerCtx(), t = todayISO(), m0 = t.slice(0, 8) + '01', y0 = t.slice(0, 5) + '01-01'
  const allPaid = s.vouchers.filter((v) => v.kind === 'thu' && v.partyType === 'customer' && v.partyId === c.id).reduce((a, v) => a + v.amount, 0)
  const tile = (l: string, v: string, cls = '', sub?: string) => <div className="card p-3 min-w-0"><div className="text-[12px] text-muted">{l}</div><div className={`text-[19px] font-bold leading-tight ${cls}`}>{v}</div>{sub && <div className="text-[11.5px] text-muted">{sub}</div>}</div>
  return (
    <div className="space-y-3">
      {over && <div className="card p-3 flex items-center gap-2 border-[var(--bad)] text-[13.5px]"><AlertTriangle className="w-5 h-5 text-[var(--bad)] shrink-0" />Còn nợ {num(d.closing)}đ vượt hạn mức {num(c.creditLimit!)}đ. Cân nhắc thu tiền trước khi nhận chuyến mới.</div>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {tile('Tổng phải thu', tr(d.closing + allPaid), '', 'nợ đầu kỳ + mọi chuyến đã giao')}{tile('Đã thu', tr(allPaid), 'text-[#16a34a]')}{tile('Còn nợ', tr(d.closing), d.closing > 0 ? 'text-[#b45309]' : '', c.creditLimit ? `hạn mức ${tr(c.creditLimit)}` : 'chưa đặt hạn mức')}{tile('Quá hạn', tr(d.overdue), d.overdue > 0 ? 'text-[var(--bad)]' : '', d.maxOverdueDays ? `lâu nhất ${d.maxOverdueDays} ngày` : 'không có')}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="Tuổi nợ"><ul className="space-y-2 text-[13.5px]">{([['Trong hạn', d.buckets[0], '#16a34a'], ['Quá hạn 0–30 ngày', d.buckets[1], '#f59e0b'], ['Quá hạn 31–60 ngày', d.buckets[2], '#ea580c'], ['Quá hạn trên 60 ngày', d.buckets[3], '#dc2626']] as const).map(([l, v, col]) => { const pct = d.closing > 0 ? Math.max(0, v) / d.closing : 0; return (
          <li key={l}><div className="flex justify-between"><span>{l}</span><b>{num(v)}đ</b></div><div className="h-2 rounded-full bg-[color-mix(in_srgb,var(--color-line)_70%,transparent)] mt-1 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.min(100, pct * 100)}%`, background: col }} /></div></li>) })}</ul></Card>
        <Card title="Doanh thu & số chuyến"><Info rows={[['Tháng này', `${tr(revenue(s, { from: m0, to: t }, { customerId: c.id }))} · ${tripsIn(s, { from: m0, to: t }, { customerId: c.id }).length} chuyến`], ['Năm nay', `${tr(revenue(s, { from: y0, to: t }, { customerId: c.id }))} · ${tripsIn(s, { from: y0, to: t }, { customerId: c.id }).length} chuyến`], ['Lãi gộp năm nay', tr(gross(s, { from: y0, to: t }, { customerId: c.id }))], ['Hạn thanh toán', `${c.creditDays} ngày`], ['Hạn mức công nợ', c.creditLimit ? `${num(c.creditLimit)}đ` : 'Chưa đặt'], ['Người liên hệ', [c.contact, c.phone].filter(Boolean).join(' · ')], ...([['Nhóm KH', c.group], ['Sản phẩm', c.product], ['NV phụ trách', c.salesRep], ['Miền', c.region], ['Ghi chú', c.note]].filter((x) => x[1]) as [string, string][])]} />
          <div className="flex flex-wrap gap-2 mt-3">{quick}</div></Card>
      </div>
      <HubOverview id="khach-1" metrics={cusMetrics(s, c.id)} chartTitle={`Doanh thu & tiền thu – ${c.name}`} donuts={[{ title: 'Doanh thu theo tuyến', unit: 'vnd', get: (p) => by(tripsIn(s, p, { customerId: c.id }), (x) => `${x.from} → ${x.to}`, (x) => x.revenue) }]}
        map={{ title: 'Xe đang chạy cho khách', points: s.vehicles.filter((v) => s.trips.some((x) => x.vehicleId === v.id && x.customerId === c.id && x.status === 'running')), empty: 'Không có xe đang chạy cho khách này' }} />
    </div>
  )
}
function CusTrips({ c }: { c: Customer }) {
  const { s } = useOwnerCtx()
  const rows = s.trips.filter((t) => t.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date)).map((t) => ({ t, k: t.status === 'delivered' ? tripCost(s, t) : null }))
  return <DataTable rows={rows} importable={false} empty="Khách chưa có chuyến" cols={[{ h: 'Mã', r: (r) => <b>{r.t.code}</b> }, { h: 'Ký nhận', r: (r) => r.t.signatureId || r.t.signature ? <span className="inline-flex items-center gap-1.5" data-testid="cus-sign"><SigView id={r.t.signatureId} legacy={r.t.signature} className="h-8 w-16" /><span className="text-[12px]">{r.t.signedBy?.name ?? 'Đã ký'}</span></span> : r.t.status === 'delivered' ? <span className="pill pill-warn">Chưa ký</span> : '—' }, { h: 'Ngày', r: (r) => viDate(r.t.date) }, { h: 'Tuyến', r: (r) => `${r.t.from} → ${r.t.to}` }, { h: 'Xe', r: (r) => plateOf(s, r.t.vehicleId) }, { h: 'Lái xe', r: (r) => driverOf(s, r.t.driverId) }, { h: 'Tấn', num: true, r: (r) => num(r.t.weightTons, 1) }, { h: 'Cước', num: true, r: (r) => num(r.t.revenue) }, { h: 'Lãi gộp', num: true, r: (r) => r.k ? num(r.k.gross) : '' }, { h: 'Trạng thái', r: (r) => <span className={`pill ${r.t.status === 'delivered' ? 'pill-ok' : r.t.status === 'running' ? 'pill-info' : 'pill-mute'}`}>{r.t.status === 'delivered' ? 'Đã giao' : r.t.status === 'running' ? 'Đang chạy' : r.t.status === 'pending' ? 'Chờ' : 'Huỷ'}</span> }]} />
}
function CusRates({ c }: { c: Customer }) {
  const { s } = useOwnerCtx(), nav = useNavigate()
  const routes = s.routes.filter((r) => r.customerId === c.id || !r.customerId), quotes = s.quotes.filter((q) => q.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date))
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2"><button type="button" className="btn-ghost btn-md" onClick={() => nav('/owner/khach-hang/tuyen', { viewTransition: true })}><RouteIcon className="w-4 h-4" />Sửa bảng giá tuyến</button><button type="button" className="btn-ghost btn-md" onClick={() => nav('/owner/khach-hang/bao-gia', { viewTransition: true })}><FileSpreadsheet className="w-4 h-4" />Lập báo giá</button></div>
      <DataTable rows={routes} importable={false} empty="Chưa có tuyến/bảng giá" cols={[{ h: 'Tuyến', r: (r) => <b>{r.from} → {r.to}</b> }, { h: 'Mã', r: (r) => r.code }, { h: 'Km', num: true, r: (r) => num(r.km) }, { h: 'Đơn giá (đ/tấn)', num: true, r: (r) => num(r.unitPrice) }, { h: 'Tải chuẩn', num: true, r: (r) => num(r.payloadTons) }, { h: 'Áp dụng', r: (r) => r.customerId ? 'Riêng khách này' : 'Giá chung' }]} />
      <h3 className="text-[15px] font-bold text-ink">Báo giá & hợp đồng đã gửi</h3>
      <DataTable rows={quotes} importable={false} empty="Chưa có báo giá cho khách này" cols={[{ h: 'Số', r: (q) => <b>{q.code}</b> }, { h: 'Ngày', r: (q) => viDate(q.date) }, { h: 'Số tuyến', num: true, r: (q) => q.lines.length }, { h: 'Hiệu lực đến', r: (q) => viDate(q.validTo) }, { h: '', r: (q) => <PrintBtn kind="bao-gia" id={q.id} sm /> }]} />
    </div>
  )
}
/** Sổ chi tiết công nợ: nợ đầu kỳ + chuyến đã giao (tự ghi nợ) + công nợ khác − tiền thu (TM/CK), số dư luỹ kế. */
function CusLedger({ c }: { c: Customer }) {
  const { s } = useOwnerCtx(), [from, setFrom] = useState(addDays(todayISO(), -90)), to = todayISO()
  const fund = (id: string) => s.funds.find((f) => f.id === id)
  const ev = [
    ...s.trips.filter((t) => t.customerId === c.id && t.status === 'delivered').map((t) => ({ d: t.date, k: 'Chuyến đã giao', ref: t.code, note: `${t.from} → ${t.to}`, inc: t.revenue, dec: 0 })),
    ...(c.extraDebts ?? []).map((e) => ({ d: e.date, k: 'Ghi công nợ', ref: '', note: e.note, inc: e.amount, dec: 0 })),
    ...s.vouchers.filter((v) => v.kind === 'thu' && v.partyType === 'customer' && v.partyId === c.id).map((v) => ({ d: v.date, k: v.offset ? 'Bù trừ' : fund(v.fundId)?.kind === 'bank' ? 'Thu chuyển khoản' : 'Thu tiền mặt', ref: v.code, note: v.reason, inc: 0, dec: v.amount })),
  ].sort((a, b) => a.d.localeCompare(b.d))
  let bal = c.openingDebt; const open = c.openingDebt + ev.filter((e) => e.d < from).reduce((a, e) => a + e.inc - e.dec, 0); bal = open
  const rows = ev.filter((e) => e.d >= from && e.d <= to).map((e) => { bal += e.inc - e.dec; return { ...e, bal } })
  return (
    <div className="space-y-2">
      <Toolbar><Field label="Từ ngày"><input type="date" className="input !w-[160px]" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field><div className="self-end text-[13px]">Số dư đầu: <b>{num(open)}đ</b> · cuối: <b>{num(bal)}đ</b></div>
        <div className="ml-auto flex gap-2"><PrintBtn kind="doi-chieu" id={c.id} q={`from=${from}&to=${to}`} label="In đối chiếu" /><ExportBtn onClick={() => exportXlsx(`Cong-no_${c.code}`, [{ name: 'Sổ chi tiết', rows: [['Ngày', 'Loại', 'Chứng từ', 'Diễn giải', 'Phát sinh nợ', 'Đã thu', 'Số dư'], ['', 'Số dư đầu kỳ', '', '', '', '', Math.round(open)], ...rows.map((r) => [r.d, r.k, r.ref, r.note, r.inc || '', r.dec || '', Math.round(r.bal)])] }])} /></div></Toolbar>
      <DataTable rows={rows} importable={false} empty="Không có phát sinh trong kỳ" cols={[{ h: 'Ngày', r: (r) => viDate(r.d) }, { h: 'Loại', r: (r) => <span className={`pill ${r.dec ? 'pill-ok' : 'pill-mute'}`}>{r.k}</span> }, { h: 'Chứng từ', r: (r) => r.ref }, { h: 'Diễn giải', r: (r) => r.note }, { h: 'Phát sinh nợ', num: true, r: (r) => r.inc ? num(r.inc) : '' }, { h: 'Đã thu', num: true, r: (r) => r.dec ? num(r.dec) : '' }, { h: 'Số dư', num: true, r: (r) => <b>{num(r.bal)}</b> }]} />
      <Note>Chuyến giao xong tự ghi nợ theo cước chuyến. Phiếu thu ghi ở “Thu tiền” vào Sổ quỹ (tiền mặt hoặc ngân hàng) và trừ nợ theo nguyên tắc nợ cũ trừ trước.</Note>
    </div>
  )
}
function CusInvoices({ c }: { c: Customer }) {
  const { s } = useOwnerCtx()
  const months = [...new Set(s.trips.filter((t) => t.customerId === c.id && t.status === 'delivered').map((t) => t.date.slice(0, 7)))].sort().reverse()
  const paidAll = s.vouchers.filter((v) => v.kind === 'thu' && v.partyType === 'customer' && v.partyId === c.id).reduce((a, v) => a + v.amount, 0)
  let pool = paidAll
  const asc = [...months].reverse().map((m) => { const tr0 = s.trips.filter((t) => t.customerId === c.id && t.status === 'delivered' && t.date.startsWith(m)), amt = tr0.reduce((a, t) => a + t.revenue, 0), take = Math.min(pool, amt); pool -= take; const last = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(); return { m, n: tr0.length, amt, paid: take, due: addDays(`${m}-${last}`, c.creditDays) } })
  const rows = asc.reverse()
  return (
    <div className="space-y-2">
      <Note>Bảng kê cước theo tháng (mỗi tháng một bảng kê/hoá đơn). Hạn thanh toán = cuối tháng + {c.creditDays} ngày. Tiền thu trừ cho tháng cũ trước.</Note>
      <DataTable rows={rows} importable={false} empty="Chưa có chuyến đã giao để lập bảng kê" cols={[{ h: 'Kỳ', r: (r) => <b>Tháng {r.m.slice(5)}/{r.m.slice(0, 4)}</b> }, { h: 'Số chuyến', num: true, r: (r) => r.n }, { h: 'Thành tiền', num: true, r: (r) => num(r.amt) }, { h: 'Đã thu', num: true, r: (r) => num(r.paid) }, { h: 'Còn lại', num: true, r: (r) => num(r.amt - r.paid) }, { h: 'Hạn TT', r: (r) => viDate(r.due) }, { h: 'Tình trạng', r: (r) => r.amt - r.paid <= 0 ? <span className="pill pill-ok">Đã thu đủ</span> : r.due < todayISO() ? <span className="pill pill-bad">Quá hạn</span> : <span className="pill pill-warn">Chờ thu</span> }, { h: '', r: (r) => <PrintBtn kind="doi-chieu" id={c.id} q={`from=${r.m}-01&to=${r.m}-31`} label="In bảng kê" sm /> }]} />
    </div>
  )
}
function CusContacts({ c }: { c: Customer }) {
  const { s, user } = useOwnerCtx(), edit = can(s.tenant, user, 'a:catalog')
  const [contacts, setContacts] = useState(c.contacts ?? (c.contact ? [{ name: c.contact, phone: c.phone, role: '' }] : []))
  const [places, setPlaces] = useState(c.places ?? (c.address ? [{ kind: 'nhan' as const, label: 'Trụ sở', address: c.address }] : []))
  const save = () => { update((d) => { const x = d.customers.find((y) => y.id === c.id); if (x) { x.contacts = contacts.filter((k) => k.name.trim()); x.places = places.filter((p) => p.address.trim()); x.updatedAt = Date.now(); x.synced = false } }); toast('Đã lưu người liên hệ & địa chỉ') }
  const used = [...new Set(s.trips.filter((t) => t.customerId === c.id).flatMap((t) => [t.from, t.to]))]
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card title="Người liên hệ">
        <div className="space-y-2">{contacts.map((k, i) => <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-1.5 items-end"><Field label="Họ tên"><input className="input" disabled={!edit} value={k.name} onChange={(e) => setContacts(contacts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} /></Field><Field label="Điện thoại"><input className="input" inputMode="tel" disabled={!edit} value={k.phone} onChange={(e) => setContacts(contacts.map((x, j) => (j === i ? { ...x, phone: e.target.value } : x)))} /></Field><Field label="Chức vụ"><input className="input" disabled={!edit} value={k.role ?? ''} onChange={(e) => setContacts(contacts.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)))} /></Field>{edit && <button type="button" className="icon-btn !w-10 !h-10" aria-label="Xoá người liên hệ" onClick={() => setContacts(contacts.filter((_, j) => j !== i))}><Trash2 className="w-4 h-4" /></button>}</div>)}
          {edit && <button type="button" className="btn-ghost btn-sm" onClick={() => setContacts([...contacts, { name: '', phone: '', role: '' }])}><Plus className="w-4 h-4" />Thêm người liên hệ</button>}</div>
      </Card>
      <Card title="Địa chỉ giao nhận">
        <div className="space-y-2">{places.map((p, i) => <div key={i} className="grid grid-cols-[110px_1fr_auto] gap-1.5 items-end"><Field label="Loại"><select className="input" disabled={!edit} value={p.kind} onChange={(e) => setPlaces(places.map((x, j) => (j === i ? { ...x, kind: e.target.value as 'nhan' | 'giao' } : x)))}><option value="nhan">Điểm nhận</option><option value="giao">Điểm giao</option></select></Field><Field label="Địa chỉ"><input className="input" disabled={!edit} value={p.address} onChange={(e) => setPlaces(places.map((x, j) => (j === i ? { ...x, address: e.target.value, label: x.label || e.target.value.split(',')[0] } : x)))} /></Field>{edit && <button type="button" className="icon-btn !w-10 !h-10" aria-label="Xoá địa chỉ" onClick={() => setPlaces(places.filter((_, j) => j !== i))}><Trash2 className="w-4 h-4" /></button>}</div>)}
          {edit && <button type="button" className="btn-ghost btn-sm" onClick={() => setPlaces([...places, { kind: 'giao', label: '', address: '' }])}><Plus className="w-4 h-4" />Thêm địa chỉ</button>}
          {used.length > 0 && <Note><MapPinned className="w-3.5 h-3.5 inline -mt-0.5" /> Điểm đã chạy: {used.slice(0, 12).join(' · ')}</Note>}</div>
      </Card>
      {edit && <div className="lg:col-span-2"><button type="button" className="btn-primary btn-md" onClick={save}>Lưu</button></div>}
    </div>
  )
}
function CusReport({ c }: { c: Customer }) {
  const { s } = useOwnerCtx()
  const months = Array.from({ length: 12 }, (_, i) => { const x = new Date(); x.setDate(1); x.setMonth(x.getMonth() - 11 + i); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}` })
  const rows = months.map((m) => { const sp = { from: m + '-01', to: m + '-31' }, t = tripsIn(s, sp, { customerId: c.id }); return { label: `T${+m.slice(5)}`, m, trips: t.length, tons: t.reduce((a, x) => a + x.weightTons, 0), rev: revenue(s, sp, { customerId: c.id }), paid: collected(s, sp, c.id), g: gross(s, sp, { customerId: c.id }) } })
  const has = rows.some((r) => r.rev || r.paid)
  return (
    <div className="space-y-3">
      <Card title="Doanh thu, tiền thu & lãi gộp 12 tháng">{has ? <BarLine data={rows} height={230} xLabel={(r) => r.label} series={[{ key: 'rev', label: 'Doanh thu', color: '#1d6ff2' }, { key: 'paid', label: 'Đã thu', color: '#16a34a' }, { key: 'g', label: 'Lãi gộp', color: '#7c3aed', type: 'line' }]} /> : <div className="py-10 text-center text-muted text-[13px]">Chưa có doanh thu</div>}</Card>
      <div className="flex justify-end"><ExportBtn onClick={() => exportXlsx(`Doanh-thu_${c.code}`, [{ name: 'Theo tháng', rows: [['Tháng', 'Chuyến', 'Tấn', 'Doanh thu', 'Đã thu', 'Lãi gộp'], ...rows.map((r) => [r.m, r.trips, r.tons, Math.round(r.rev), Math.round(r.paid), Math.round(r.g)])] }])} /></div>
      <DataTable rows={[...rows].reverse()} importable={false} cols={[{ h: 'Tháng', r: (r) => <b>{r.m.slice(5)}/{r.m.slice(0, 4)}</b> }, { h: 'Chuyến', num: true, r: (r) => r.trips }, { h: 'Tấn', num: true, r: (r) => num(r.tons, 1) }, { h: 'Doanh thu', num: true, r: (r) => num(r.rev) }, { h: 'Đã thu', num: true, r: (r) => num(r.paid) }, { h: 'Lãi gộp', num: true, r: (r) => num(r.g) }]} />
    </div>
  )
}

/** Thu tiền khách: chọn Tiền mặt (TM) hoặc Chuyển khoản (CK) → lập phiếu thu vào Sổ quỹ tương ứng, tự trừ công nợ. */
function PaySheet({ c, owed, onClose }: { c: Customer; owed: number; onClose: () => void }) {
  const { s } = useOwnerCtx(), [f, setF] = useState({ method: 'ck' as 'tm' | 'ck', amount: owed > 0 ? num(owed) : '', date: todayISO(), ref: '', note: '' })
  const funds = s.funds.filter((x) => x.kind === (f.method === 'tm' ? 'cash' : 'bank')), [fid, setFid] = useState('')
  const save = () => {
    const amount = Number(f.amount.replace(/\D/g, '')); if (!amount) return toast('Nhập số tiền', 'err')
    let fundId = fid || funds[0]?.id
    if (!fundId) { fundId = uid('f'); const kind = f.method === 'tm' ? 'cash' as const : 'bank' as const; update((d) => { d.funds.push({ id: fundId!, tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, code: kind === 'cash' ? 'TM' : 'NH', kind, name: kind === 'cash' ? 'Quỹ tiền mặt' : 'Tài khoản ngân hàng', openingBalance: 0, openingDate: todayISO() }) }) }
    const v = createVoucher({ ...s, funds: [...s.funds] }, { kind: 'thu', date: f.date, fundId, amount, category: 'Thu tiền cước', partyType: 'customer', partyId: c.id, partyName: c.name, reason: f.note.trim() || `Thu tiền cước ${c.name}`, bankRef: f.ref || undefined })
    toast(`Đã lập ${v.code} – ${num(amount)}đ (${f.method === 'tm' ? 'tiền mặt' : 'chuyển khoản'})`); onClose()
  }
  return (
    (() => { const n = Number(f.amount.replace(/\D/g, '')) || 0, after = owed - n
      return <Studio title={`Thu tiền – ${c.name}`} onClose={onClose} onSubmit={save} testId="studio-thu-tien"
        steps={[
          { k: 'hinh-thuc', label: 'Hình thức', groups: [{ k: 'tm-ck', label: 'Tiền mặt hay chuyển khoản', hint: 'Phiếu thu ghi vào đúng quỹ', body: <><div className="span-all grid grid-cols-2 gap-2" role="radiogroup" aria-label="Hình thức">{([['tm', 'Tiền mặt (TM)'], ['ck', 'Chuyển khoản (CK)']] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={f.method === k} onClick={() => { setF({ ...f, method: k }); setFid('') }} className={`btn-md rounded-xl border ${f.method === k ? 'border-primary text-primary font-semibold bg-[color-mix(in_srgb,var(--color-primary)_8%,transparent)]' : 'border-line'}`}>{l}</button>)}</div><div className="span-all">{funds.length > 1 && <Field label="Quỹ / tài khoản"><select className="input" value={fid || funds[0].id} onChange={(e) => setFid(e.target.value)}>{funds.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>}{!funds.length && <Note>Chưa có {f.method === 'tm' ? 'quỹ tiền mặt' : 'tài khoản ngân hàng'} – hệ thống sẽ tự tạo khi lưu.</Note>}</div></> }] },
          { k: 'so-tien', label: 'Số tiền', groups: [{ k: 'tien', label: 'Số tiền & diễn giải', body: <><Field label="Số tiền (đ)"><input className="input" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: num(Number(e.target.value.replace(/\D/g, '')) || 0) })} /></Field><Field label="Ngày thu"><input type="date" className="input" value={f.date} max={todayISO()} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field><div className="span-all">{f.method === 'ck' && <Field label="Mã giao dịch ngân hàng"><input className="input" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} /></Field>}</div><div className="span-all"><Field label="Diễn giải"><input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder={`Thu tiền cước ${c.name}`} /></Field></div></> }] },
        ]}
        preview={<div className="space-y-3" data-preview="thu-tien"><div className="eyebrow">Phiếu thu · {f.method === 'tm' ? 'Tiền mặt' : 'Chuyển khoản'}</div><div className="text-[26px] font-bold text-ink tabular-nums leading-none">{num(n)}đ</div><div className="text-[13px] text-muted">{c.name}</div>
          <div><PrevRow l="Còn nợ hiện tại" v={`${num(owed)}đ`} /><PrevRow l="Thu lần này" v={`− ${num(n)}đ`} /><PrevRow l="Còn nợ sau phiếu" v={`${num(after)}đ`} tone={after <= 0 ? 'ok' : 'warn'} /></div>
          {after < 0 && <p className="pill pill-warn !whitespace-normal">Thu dư {num(-after)}đ – sẽ thành tiền khách trả trước.</p>}</div>}
        footer={<><button type="button" className="btn-ghost btn-md" onClick={onClose}>Huỷ</button><button className="btn-primary btn-md min-w-[140px]">Lập phiếu thu</button></>} /> })()
  )
}
/** Ghi công nợ khác (phụ phí, lưu ca, bốc xếp thu hộ…) ngoài cước chuyến — cộng vào phải thu và tuổi nợ. */
function DebtSheet({ c, onClose }: { c: Customer; onClose: () => void }) {
  const { s } = useOwnerCtx(), [f, setF] = useState({ amount: '', date: todayISO(), note: '' })
  return (
    <Sheet open onClose={onClose} title={`Ghi công nợ – ${c.name}`}>
      <form className="grid gap-2.5" onSubmit={(e) => { e.preventDefault(); const amount = Number(f.amount.replace(/\D/g, '')); if (!amount) return toast('Nhập số tiền', 'err'); if (!f.note.trim()) return toast('Nhập nội dung', 'err'); update((d) => { const x = d.customers.find((y) => y.id === c.id); if (x) { x.extraDebts = [...(x.extraDebts ?? []), { id: uid('cd'), date: f.date, amount, note: f.note.trim() }]; x.updatedAt = Date.now(); x.synced = false } }); toast('Đã ghi công nợ'); onClose() }}>
        <Note>Cước các chuyến đã giao tự ghi nợ. Dùng mục này cho khoản phải thu khác: phụ phí, lưu ca, bốc xếp thu hộ, nợ cũ chuyển sang…</Note>
        <div className="grid grid-cols-2 gap-2"><Field label="Số tiền (đ)"><input className="input" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: num(Number(e.target.value.replace(/\D/g, '')) || 0) })} /></Field><Field label="Ngày"><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field></div>
        <Field label="Nội dung"><input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        <p className="text-[12px] text-muted">Hạn thanh toán tính theo {c.creditDays} ngày ({params(s).blockOverdueDays} ngày quá hạn sẽ chặn lệnh mới).</p>
        <button className="btn-primary btn-md">Ghi công nợ</button>
      </form>
    </Sheet>
  )
}
