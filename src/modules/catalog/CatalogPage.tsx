// Danh mục: khách hàng, tuyến & bảng giá, báo giá, lái xe, đầu kéo, rơ moóc, hàng hoá, trạm ETC, nhà cung cấp, quỹ & tài khoản.
import { syncVehicleDriver } from '../vehicles/service'
import { useMemo, useState, type ReactNode } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, ExportBtn, exportXlsx, Field, PrintBtn, Tabs, Toolbar, useTab, type Col } from '../../ui/ops'
import { HoldButton, Sheet, toast } from '../../ui/kit'
import { DueBadge, PrevRow, Studio, type StudioStep } from '../../ui/Studio'
import { add, patch, remove } from '../../core/crud'
import type { Coll, Scoped } from '../../core/store'
import { addDays, num, todayISO, viDate } from '../../core/format'
import { can } from '../../core/perm'
import { BANKS, bankName } from '../../core/vietqr'
import { routeCosting } from '../finance/calc'
import type { Quote } from '../../core/types'

type FT = 'text' | 'num' | 'date' | 'select' | 'multi'
interface F { k: string; label: string; t?: FT; opts?: (s: Scoped) => { v: string; l: string }[]; show?: (r: Record<string, unknown>, s: Scoped) => ReactNode; list?: boolean; req?: boolean }
export interface Def { coll: Coll; label: string; fields: F[]; uses?: (s: Scoped, id: string) => string | null; defaults?: (s: Scoped) => Record<string, unknown> }
const veh = (s: Scoped) => s.vehicles.map((v) => ({ v: v.id, l: v.plate })), drv = (s: Scoped) => s.drivers.map((d) => ({ v: d.id, l: d.name })), cus = (s: Scoped) => s.customers.map((c) => ({ v: c.id, l: c.name }))
const branches = (s: Scoped) => (s.tenant.profile?.branches ?? []).map((b) => ({ v: b, l: b }))
export const DEFS: Record<string, Def> = {
  'khach-hang': { coll: 'customers', label: 'Khách hàng', fields: [{ k: 'code', label: 'Mã', req: true }, { k: 'name', label: 'Tên khách hàng', req: true }, { k: 'taxCode', label: 'MST' }, { k: 'address', label: 'Địa chỉ', list: false }, { k: 'contact', label: 'Người liên hệ' }, { k: 'phone', label: 'Điện thoại' }, { k: 'email', label: 'Email', list: false }, { k: 'creditDays', label: 'Hạn thanh toán (ngày)', t: 'num' }, { k: 'creditLimit', label: 'Hạn mức công nợ (đ)', t: 'num', list: false }, { k: 'openingDebt', label: 'Nợ đầu kỳ', t: 'num' }, { k: 'contractNo', label: 'Số hợp đồng vận chuyển', list: false }, { k: 'contractDate', label: 'Ngày ký hợp đồng', t: 'date', list: false }, { k: 'branch', label: 'Nhánh', t: 'select', opts: branches }, { k: 'group', label: 'Nhóm KH (TM/SX…)', list: false }, { k: 'product', label: 'Sản phẩm vận chuyển', list: false }, { k: 'salesRep', label: 'NV phụ trách', list: false }, { k: 'region', label: 'Miền', list: false }, { k: 'note', label: 'Ghi chú', list: false }],
    uses: (s, id) => s.trips.some((t) => t.customerId === id) ? 'Khách đã có chuyến – không xoá được (giữ lịch sử công nợ).' : null, defaults: () => ({ creditDays: 30, openingDebt: 0 }) },
  'tuyen': { coll: 'routes', label: 'Tuyến & bảng giá', fields: [{ k: 'code', label: 'Mã tuyến', req: true }, { k: 'from', label: 'Điểm đi', req: true }, { k: 'to', label: 'Điểm đến', req: true }, { k: 'km', label: 'Km khứ hồi', t: 'num' }, { k: 'payloadTons', label: 'Tải chuẩn (tấn)', t: 'num' }, { k: 'unitPrice', label: 'Đơn giá (đ/tấn)', t: 'num' }, { k: 'etcFee', label: 'ETC/chuyến', t: 'num' }, { k: 'driverPay', label: 'Lương chuyến', t: 'num' }, { k: 'loadingFee', label: 'Bốc xếp (đ/tấn)', t: 'num' }, { k: 'customerId', label: 'Khách riêng', t: 'select', opts: cus }, { k: 'cargoTypeId', label: 'Hàng hoá', t: 'select', opts: (s) => s.cargoTypes.map((c) => ({ v: c.id, l: c.name })) }, { k: 'stationIds', label: 'Trạm ETC đi qua', t: 'multi', opts: (s) => s.etcStations.map((x) => ({ v: x.id, l: x.name })), list: false }],
    uses: (s, id) => s.trips.some((t) => t.routeId === id && t.status !== 'delivered') ? 'Tuyến đang có lệnh chưa hoàn thành.' : null, defaults: () => ({ stationIds: [], km: 200, payloadTons: 32, unitPrice: 0, etcFee: 0, driverPay: 0, loadingFee: 0 }) },
  'lai-xe': { coll: 'drivers', label: 'Lái xe', fields: [{ k: 'name', label: 'Họ tên', req: true }, { k: 'phone', label: 'Điện thoại' }, { k: 'idNumber', label: 'CCCD', list: false }, { k: 'licenseClass', label: 'Hạng bằng' }, { k: 'licenseDue', label: 'Hạn bằng lái', t: 'date' }, { k: 'vehicleId', label: 'Xe phụ trách', t: 'select', opts: veh }, { k: 'branch', label: 'Nhánh', t: 'select', opts: branches }, { k: 'bankBin', label: 'Ngân hàng nhận lương', t: 'select', opts: () => BANKS.map((b) => ({ v: b.bin, l: b.name })), show: (r) => bankName(r.bankBin as string) }, { k: 'bankAccount', label: 'Số tài khoản' }, { k: 'bankHolder', label: 'Chủ tài khoản', list: false }, { k: 'allowance', label: 'Phụ cấp tháng', t: 'num', list: false }, { k: 'insSalary', label: 'Lương đóng BH', t: 'num', list: false }, { k: 'startDate', label: 'Ngày vào làm', t: 'date', list: false }],
    uses: (s, id) => s.trips.some((t) => t.driverId === id && t.status === 'running') ? 'Lái xe đang chạy chuyến.' : null, defaults: () => ({ licenseClass: 'FC', licenseDue: addDays(todayISO(), 365), avatarColor: '#1d6ff2' }) },
  'dau-keo': { coll: 'vehicles', label: 'Đầu kéo', fields: [{ k: 'plate', label: 'Biển số', req: true }, { k: 'model', label: 'Hiệu xe' }, { k: 'capacityTons', label: 'Tải kéo (tấn)', t: 'num' }, { k: 'driverId', label: 'Lái xe chính', t: 'select', opts: drv }, { k: 'trailerId', label: 'Rơ moóc thường kéo', t: 'select', opts: (s) => s.trailers.map((t) => ({ v: t.id, l: t.plate })) }, { k: 'fuelNormL100', label: 'Định mức dầu (L/100km)', t: 'num' }, { k: 'odometerKm', label: 'ODO (km)', t: 'num' }, { k: 'nextServiceKm', label: 'Mốc bảo dưỡng (km)', t: 'num', list: false }, { k: 'registrationDue', label: 'Hạn đăng kiểm', t: 'date' }, { k: 'insuranceDue', label: 'Hạn bảo hiểm', t: 'date' }, { k: 'purchasePrice', label: 'Nguyên giá', t: 'num', list: false }, { k: 'purchaseDate', label: 'Ngày mua', t: 'date', list: false }, { k: 'deprMonths', label: 'Số tháng khấu hao', t: 'num', list: false }, { k: 'loanMonthlyInterest', label: 'Lãi vay/tháng', t: 'num', list: false }, { k: 'branch', label: 'Nhánh', t: 'select', opts: branches }],
    uses: (s, id) => s.trips.some((t) => t.vehicleId === id && t.status === 'running') ? 'Xe đang chạy chuyến.' : null, defaults: () => ({ status: 'stopped', lat: 20.84, lng: 106.77, routeLabel: 'Tại bãi', speed: 0, capacityTons: 40, fuelNormL100: 36, odometerKm: 0, nextServiceKm: 15000, kind: 'tractor', deprMonths: 96, registrationDue: addDays(todayISO(), 180), insuranceDue: addDays(todayISO(), 365) }) },
  'ro-mooc': { coll: 'trailers', label: 'Sơ mi rơ moóc', fields: [{ k: 'plate', label: 'Biển số', req: true }, { k: 'kind', label: 'Loại' }, { k: 'axles', label: 'Số trục', t: 'num' }, { k: 'payloadTons', label: 'Tải (tấn)', t: 'num' }, { k: 'odometerKm', label: 'Km tích luỹ', t: 'num' }, { k: 'registrationDue', label: 'Hạn đăng kiểm', t: 'date' }, { k: 'insuranceDue', label: 'Hạn bảo hiểm', t: 'date' }, { k: 'purchasePrice', label: 'Nguyên giá', t: 'num', list: false }, { k: 'purchaseDate', label: 'Ngày mua', t: 'date', list: false }, { k: 'branch', label: 'Nhánh', t: 'select', opts: branches }],
    defaults: () => ({ axles: 3, payloadTons: 32, odometerKm: 0, purchasePrice: 0, purchaseDate: todayISO(), registrationDue: addDays(todayISO(), 365), insuranceDue: addDays(todayISO(), 365) }) },
  'hang-hoa': { coll: 'cargoTypes', label: 'Hàng hoá', fields: [{ k: 'code', label: 'Mã', req: true }, { k: 'name', label: 'Tên hàng', req: true }, { k: 'unit', label: 'Đơn vị tính' }, { k: 'note', label: 'Ghi chú' }], defaults: () => ({ unit: 'tấn' }) },
  'tram-etc': { coll: 'etcStations', label: 'Trạm ETC', fields: [{ k: 'code', label: 'Mã', req: true }, { k: 'name', label: 'Tên trạm', req: true }, { k: 'road', label: 'Tuyến đường' }, { k: 'fee4', label: 'Giá loại 4', t: 'num' }, { k: 'fee5', label: 'Giá loại 5 (đầu kéo)', t: 'num' }] },
  'ncc': { coll: 'suppliers', label: 'Nhà cung cấp', fields: [{ k: 'code', label: 'Mã', req: true }, { k: 'name', label: 'Tên', req: true }, { k: 'kind', label: 'Nhóm', t: 'select', opts: () => [{ v: 'garage', l: 'Gara sửa chữa' }, { v: 'fuel', l: 'Cây xăng dầu' }, { v: 'tyre', l: 'Lốp' }, { v: 'parts', l: 'Phụ tùng' }, { v: 'other', l: 'Khác' }] }, { k: 'taxCode', label: 'MST' }, { k: 'phone', label: 'Điện thoại' }, { k: 'address', label: 'Địa chỉ', list: false }], defaults: () => ({ kind: 'garage' }) },
  'quy': { coll: 'funds', label: 'Quỹ & tài khoản', fields: [{ k: 'code', label: 'Mã', req: true }, { k: 'name', label: 'Tên quỹ', req: true }, { k: 'kind', label: 'Loại', t: 'select', opts: () => [{ v: 'cash', l: 'Tiền mặt' }, { v: 'bank', l: 'Ngân hàng' }] }, { k: 'bank', label: 'Ngân hàng' }, { k: 'accountNo', label: 'Số tài khoản' }, { k: 'openingBalance', label: 'Số dư đầu kỳ', t: 'num' }, { k: 'openingDate', label: 'Ngày đầu kỳ', t: 'date' }],
    uses: (s, id) => s.vouchers.some((v) => v.fundId === id) ? 'Quỹ đã có phiếu thu/chi.' : null, defaults: (s) => ({ kind: 'cash', openingBalance: 0, openingDate: s.funds[0]?.openingDate ?? todayISO() }) },
}
const TABS = ['khach-hang', 'tuyen', 'bao-gia', 'lai-xe', 'dau-keo', 'ro-mooc', 'hang-hoa', 'tram-etc', 'ncc', 'quy'] as const
export default function CatalogPage() {
  const { s } = useOwnerCtx()
  const [tab, setTab] = useTab<typeof TABS[number]>('khach-hang', TABS)
  const cnt = (k: string) => k === 'bao-gia' ? s.quotes.length : (s[DEFS[k].coll] as unknown[]).length
  return (
    <div className="py-3">
      <Tabs v={tab} on={setTab} label="Danh mục" tabs={TABS.map((k) => ({ k, label: `${k === 'bao-gia' ? 'Báo giá' : DEFS[k].label} (${cnt(k)})` }))} />
      {tab === 'bao-gia' ? <Quotes /> : <Generic key={tab} def={DEFS[tab]} />}
    </div>
  )
}
export function Generic({ def }: { def: Def }) {
  const { s, tenantId, user } = useOwnerCtx()
  const [q, setQ] = useState(''), [ed, setEd] = useState<Record<string, unknown> | null>(null)
  const list = s[def.coll] as unknown as Record<string, unknown>[]
  const rows = list.filter((r) => !q || def.fields.some((f) => String(r[f.k] ?? '').toLowerCase().includes(q.toLowerCase())))
  const canEdit = can(s.tenant, user, 'a:catalog')
  const fmt = (f: F, r: Record<string, unknown>) => f.show ? f.show(r, s) : f.t === 'num' ? num(Number(r[f.k] ?? 0)) : f.t === 'date' ? (r[f.k] ? viDate(String(r[f.k])) : '') : f.t === 'select' ? f.opts?.(s).find((o) => o.v === r[f.k])?.l ?? '' : f.t === 'multi' ? `${(r[f.k] as string[] | undefined)?.length ?? 0} mục` : String(r[f.k] ?? '')
  const cols: Col<Record<string, unknown>>[] = def.fields.filter((f) => f.list !== false).map((f, i) => ({ h: f.label, num: f.t === 'num', r: (r) => i === 0 ? <b>{fmt(f, r)}</b> : fmt(f, r) }))
  return (
    <>
      <Toolbar><Field label="Tìm"><input className="input !w-[220px]" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mã, tên, số điện thoại…" /></Field>
        <div className="ml-auto flex gap-2">{canEdit && <button type="button" className="btn-primary btn-md" onClick={() => setEd({ ...def.defaults?.(s) })}><Plus className="w-4 h-4" />Thêm</button>}
          <ExportBtn onClick={() => exportXlsx(`Danh-muc_${def.label}`, [{ name: def.label, rows: [def.fields.map((f) => f.label), ...rows.map((r) => def.fields.map((f) => { const v = fmt(f, r); return typeof v === 'string' || typeof v === 'number' ? v : String(r[f.k] ?? '') }))] }])} /></div></Toolbar>
      <DataTable rows={rows} onRow={canEdit ? (r) => setEd(r) : undefined} cols={cols} />
      {ed && <EditSheet k={Object.keys(DEFS).find((x) => DEFS[x] === def)} def={def} rec={ed} onClose={() => setEd(null)} onSave={(r) => { if (def.coll === 'vehicles' && Number(r.odometerKm) !== Number(ed.odometerKm)) r = { ...r, odoAt: Date.now() }; const miss = def.fields.find((f) => f.req && !String(r[f.k] ?? '').trim()); if (miss) return toast(`Nhập ${miss.label}`, 'err'); const prevDrv = s.vehicles.find((v) => v.id === r.id)?.driverId; const nid = r.id ? (patch(def.coll, String(r.id), r as never), String(r.id)) : add(def.coll, tenantId, r as never); if (def.coll === 'vehicles') syncVehicleDriver(nid, (r.driverId as string) || undefined, prevDrv); toast('Đã lưu'); setEd(null) }}
        onDelete={ed.id ? () => { const why = def.uses?.(s, String(ed.id)); if (why) return toast(why, 'err'); remove(def.coll, String(ed.id)); toast('Đã xoá'); setEd(null) } : undefined} />}
    </>
  )
}
type Plan = { k: string; label: string; groups: { k: string; label: string; hint?: string; cols?: 2 | 3 | 4; keys: string[] }[] }[]
/** Bố cục Studio theo danh mục (bước → nhóm → trường). Trường không nằm trong kế hoạch tự vào nhóm "Khác". */
const PLANS: Record<string, Plan> = {
  'dau-keo': [
    { k: 'xe', label: 'Thông tin xe', groups: [{ k: 'nhan-dang', label: 'Nhận dạng', hint: 'Biển số, hiệu xe, nhánh', keys: ['plate', 'model', 'branch'] }, { k: 'dinh-muc', label: 'Tải & định mức', hint: 'Dùng tính dầu khoán và mốc bảo dưỡng', cols: 4, keys: ['capacityTons', 'fuelNormL100', 'odometerKm', 'nextServiceKm'] }] },
    { k: 'phan-cong', label: 'Phân công', groups: [{ k: 'lai-xe', label: 'Lái xe & rơ moóc', keys: ['driverId', 'trailerId'] }] },
    { k: 'han', label: 'Hạn & giấy tờ', groups: [{ k: 'han-dinh-ky', label: 'Hạn định kỳ', hint: 'Nhắc trước 30 ngày', keys: ['registrationDue', 'insuranceDue'] }] },
    { k: 'tai-chinh', label: 'Tài chính', groups: [{ k: 'khau-hao', label: 'Khấu hao & vay', cols: 4, keys: ['purchasePrice', 'purchaseDate', 'deprMonths', 'loanMonthlyInterest'] }] },
  ],
  'khach-hang': [
    { k: 'kh', label: 'Khách hàng', groups: [{ k: 'dinh-danh', label: 'Định danh', hint: 'Mã, tên, MST dùng để khớp sao kê', keys: ['code', 'name', 'taxCode', 'branch'] }, { k: 'dia-chi', label: 'Địa chỉ', keys: ['address'] }, { k: 'phan-loai', label: 'Phân loại & phụ trách', hint: 'Nhóm, sản phẩm, NV kinh doanh phụ trách, miền', keys: ['group', 'product', 'salesRep', 'region', 'note'] }] },
    { k: 'lien-he', label: 'Liên hệ', groups: [{ k: 'nguoi-lh', label: 'Người liên hệ', keys: ['contact', 'phone', 'email'] }] },
    { k: 'cong-no', label: 'Công nợ', groups: [{ k: 'dieu-khoan', label: 'Điều khoản thanh toán', hint: 'Quá hạn mức → cảnh báo, quá hạn ngày → chặn nhận chuyến', cols: 3, keys: ['creditDays', 'creditLimit', 'openingDebt'] }] },
  ],
}
function autoPlan(def: Def): Plan {
  const t = def.fields.filter((f) => !f.t || f.t === 'text' || f.t === 'select'), n = def.fields.filter((f) => f.t === 'num'), d = def.fields.filter((f) => f.t === 'date'), m = def.fields.filter((f) => f.t === 'multi')
  return [{ k: 'thong-tin', label: def.label, groups: [{ k: 'chung', label: 'Thông tin chung', keys: t.map((f) => f.k) }, { k: 'so', label: 'Thông số', cols: 4 as const, keys: n.map((f) => f.k) }, { k: 'ngay', label: 'Ngày & hạn', keys: d.map((f) => f.k) }, { k: 'chon', label: 'Lựa chọn', keys: m.map((f) => f.k) }].filter((g) => g.keys.length) }]
}
const PREVIEW: Record<string, (r: Record<string, unknown>, s: Scoped) => ReactNode> = {
  'dau-keo': (r, s) => { const d = s.drivers.find((x) => x.id === r.driverId), tr = s.trailers.find((x) => x.id === r.trailerId), km = Number(r.odometerKm) || 0, nx = Number(r.nextServiceKm) || 0
    return <div className="space-y-3" data-preview="xe"><div className="flex flex-col items-start gap-1.5"><span className="plate">{String(r.plate || '— —')}</span><span className="text-[13px] text-muted">{String(r.model || 'Chưa nhập hiệu xe')} · Đầu kéo{r.branch ? ` · ${r.branch}` : ''}</span></div>
      <div className="flex flex-wrap gap-1.5"><DueBadge label="Đăng kiểm" date={r.registrationDue as string} /><DueBadge label="Bảo hiểm" date={r.insuranceDue as string} /></div>
      <div><PrevRow l="Định mức dầu" v={r.fuelNormL100 ? `${r.fuelNormL100} L/100km` : '—'} /><PrevRow l="Tải kéo" v={r.capacityTons ? `${r.capacityTons} tấn` : '—'} /><PrevRow l="ODO" v={`${num(km)} km`} /><PrevRow l="Bảo dưỡng tiếp" v={nx ? `${num(nx)} km${nx - km <= 1000 ? ' · sắp tới' : ''}` : '—'} tone={nx && nx - km <= 0 ? 'bad' : nx && nx - km <= 1000 ? 'warn' : undefined} /><PrevRow l="Lái xe chính" v={d?.name ?? 'Chưa giao'} tone={d ? undefined : 'warn'} /><PrevRow l="Rơ moóc" v={tr?.plate ?? '—'} />{Number(r.purchasePrice) > 0 && <PrevRow l="Khấu hao/tháng" v={`${num(Math.round(Number(r.purchasePrice) / (Number(r.deprMonths) || 96)))}đ`} />}</div></div> },
  'khach-hang': (r, s) => { const id = String(r.id ?? ''), trips = id ? s.trips.filter((t) => t.customerId === id).length : 0, lim = Number(r.creditLimit) || 0, open = Number(r.openingDebt) || 0
    return <div className="space-y-3" data-preview="khach-hang"><div><div className="text-[17px] font-bold text-ink leading-snug">{String(r.name || 'Tên khách hàng')}</div><div className="text-[12.5px] text-muted mt-0.5">{String(r.code || 'Mã')}{r.taxCode ? ` · MST ${r.taxCode}` : ''}</div>{!!r.address && <div className="text-[12.5px] text-muted">{String(r.address)}</div>}</div>
      <div><PrevRow l="Liên hệ" v={[r.contact, r.phone].filter(Boolean).join(' · ') || '—'} /><PrevRow l="Hạn thanh toán" v={`${Number(r.creditDays) || 0} ngày`} /><PrevRow l="Hạn mức công nợ" v={lim ? `${num(lim)}đ` : 'Không giới hạn'} /><PrevRow l="Nợ đầu kỳ" v={`${num(open)}đ`} tone={lim && open > lim ? 'bad' : open > 0 ? 'warn' : 'ok'} />{id && <PrevRow l="Số chuyến đã chạy" v={trips} />}</div></div> },
}
function genericPreview(def: Def, r: Record<string, unknown>, s: Scoped) { return <div data-preview="chung">{def.fields.filter((f) => r[f.k] != null && r[f.k] !== '' && f.t !== 'multi').slice(0, 10).map((f) => <PrevRow key={f.k} l={f.label} v={f.t === 'select' ? f.opts!(s).find((o) => o.v === r[f.k])?.l ?? String(r[f.k]) : f.t === 'num' ? num(Number(r[f.k])) : f.t === 'date' ? viDate(String(r[f.k])) : String(r[f.k])} />)}</div> }

export function EditSheet({ def, rec, onClose, onSave, onDelete, k }: { def: Def; rec: Record<string, unknown>; onClose: () => void; onSave: (r: Record<string, unknown>) => void; onDelete?: () => void; k?: string }) {
  const { s } = useOwnerCtx()
  const [r, setR] = useState<Record<string, unknown>>(rec)
  const input = (f: F) => f.t === 'select' ? <select className="input" value={String(r[f.k] ?? '')} onChange={(e) => setR({ ...r, [f.k]: e.target.value || undefined })}><option value="">—</option>{f.opts!(s).map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select>
    : f.t === 'multi' ? <div className="flex flex-wrap gap-1.5 mt-1">{f.opts!(s).map((o) => { const on = ((r[f.k] as string[]) ?? []).includes(o.v); return <button key={o.v} type="button" aria-pressed={on} onClick={() => setR({ ...r, [f.k]: on ? (r[f.k] as string[]).filter((x) => x !== o.v) : [...((r[f.k] as string[]) ?? []), o.v] })} className={`btn-ghost btn-sm ${on ? '!border-primary text-primary font-semibold' : ''}`}>{o.l}</button> })}</div>
    : <input className="input" type={f.t === 'date' ? 'date' : 'text'} inputMode={f.t === 'num' ? 'decimal' : undefined} value={f.t === 'num' ? (r[f.k] == null ? '' : String(r[f.k])) : String(r[f.k] ?? '')} onChange={(e) => setR({ ...r, [f.k]: f.t === 'num' ? (e.target.value === '' ? undefined : Number(e.target.value.replace(/[^\d.]/g, ''))) : e.target.value })} />
  const plan = (k && PLANS[k]) || autoPlan(def), used = new Set(plan.flatMap((st) => st.groups.flatMap((g) => g.keys))), rest = def.fields.filter((f) => !used.has(f.k))
  const steps: StudioStep[] = plan.map((st, i) => ({ k: st.k, label: st.label, groups: [...st.groups, ...(i === plan.length - 1 && rest.length ? [{ k: 'khac', label: 'Khác', keys: rest.map((f) => f.k) }] : [])].map((g) => ({ k: g.k, label: g.label, hint: g.hint, cols: g.cols, body: g.keys.map((kk) => def.fields.find((f) => f.k === kk)).filter(Boolean).map((f) => <Field key={f!.k} label={`${f!.label}${f!.req ? ' *' : ''}`} className={f!.t === 'multi' || f!.k === 'name' || f!.k === 'address' ? 'span-all' : ''}>{input(f!)}</Field>) })) }))
  const pv = (k && PREVIEW[k]) ? PREVIEW[k](r, s) : genericPreview(def, r, s)
  return <Studio title={`${rec.id ? 'Sửa' : 'Thêm'} ${def.label.toLowerCase()}`} onClose={onClose} onSubmit={() => onSave(r)} steps={steps} preview={pv} testId={`studio-${k ?? def.coll}`}
    footer={<>{onDelete && <HoldButton label="Giữ để xoá" className="btn-ghost btn-md text-[var(--bad)]" onConfirm={onDelete}><Trash2 className="w-4 h-4" />Xoá</HoldButton>}<button type="button" className="btn-ghost btn-md max-lg:hidden" onClick={onClose}>Huỷ</button><button className="btn-primary btn-md min-w-[140px]">Lưu</button></>} />
}
function Quotes() {
  const { s, tenantId, user } = useOwnerCtx()
  const [open, setOpen] = useState(false)
  const rc = useMemo(() => routeCosting(s), [s])
  const [cid, setCid] = useState(''), [sel, setSel] = useState<Record<string, string>>({}), [note, setNote] = useState('Giá chưa gồm VAT 8%. Thanh toán trong 30 ngày kể từ ngày đối chiếu.')
  const save = () => {
    const lines = Object.entries(sel).filter(([, v]) => Number(v)).map(([routeId, v]) => ({ routeId, unitPrice: Number(v) }))
    if (!cid || !lines.length) return toast('Chọn khách và ít nhất 1 tuyến có giá', 'err')
    const t = todayISO(), head = `BG-${t.slice(2, 4)}${t.slice(5, 7)}-`, n = s.quotes.filter((q) => q.code.startsWith(head)).length
    const id = add('quotes', tenantId, { code: head + String(n + 1).padStart(3, '0'), date: t, validTo: addDays(t, 30), customerId: cid, lines, note, status: 'draft' } as Omit<Quote, 'id' | 'tenantId' | 'updatedAt'>)
    toast('Đã lập báo giá'); setOpen(false); setSel({}); import('../../ui/ops').then((m) => m.openPrint('bao-gia', id))
  }
  return (
    <>
      <Toolbar><p className="text-[12.5px] text-muted">Giá gợi ý = max(đơn giá đang chạy, giá tối thiểu theo giá vốn). Dưới giá tối thiểu sẽ được tô đỏ.</p>{can(s.tenant, user, 'a:catalog') && <button type="button" className="btn-primary btn-md ml-auto" onClick={() => setOpen(true)}><Plus className="w-4 h-4" />Lập báo giá</button>}</Toolbar>
      <DataTable rows={[...s.quotes].sort((a, b) => b.date.localeCompare(a.date))} empty="Chưa có báo giá" cols={[{ h: 'Số', r: (q) => <b>{q.code}</b> }, { h: 'Ngày', r: (q) => viDate(q.date) }, { h: 'Khách hàng', r: (q) => s.customers.find((c) => c.id === q.customerId)?.name }, { h: 'Số tuyến', num: true, r: (q) => q.lines.length }, { h: 'Hiệu lực đến', r: (q) => viDate(q.validTo) }, { h: 'Trạng thái', r: (q) => <span className={`pill ${q.status === 'accepted' ? 'pill-ok' : q.status === 'sent' ? 'pill-info' : 'pill-mute'}`}>{q.status === 'accepted' ? 'Khách đồng ý' : q.status === 'sent' ? 'Đã gửi' : 'Nháp'}</span> }, { h: '', r: (q) => <PrintBtn sm kind="bao-gia" id={q.id} label="In" /> }]} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Lập báo giá vận chuyển">
        <div className="space-y-3">
          <Field label="Khách hàng"><select className="input" value={cid} onChange={(e) => setCid(e.target.value)}><option value="">— chọn —</option>{s.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <ul className="space-y-1.5">{rc.map((x) => { const sug = Math.max(x.r.unitPrice, x.minPrice), v = sel[x.r.id] ?? '', low = Number(v) > 0 && Number(v) < x.minPrice; return (
            <li key={x.r.id} className="card p-2 flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 flex-1 min-w-[180px] min-h-11"><input type="checkbox" className="w-5 h-5" checked={v !== ''} onChange={(e) => setSel({ ...sel, [x.r.id]: e.target.checked ? String(sug) : '' })} /><span className="text-[13px]"><b>{x.r.from} → {x.r.to}</b><span className="block text-muted text-[12px]">Giá vốn {num(x.perTon)} · tối thiểu {num(x.minPrice)} đ/tấn</span></span></label>
              {v !== '' && <input aria-label="Đơn giá báo" inputMode="numeric" className={`input !w-[130px] !min-h-10 text-right ${low ? '!border-[var(--bad)]' : ''}`} value={v} onChange={(e) => setSel({ ...sel, [x.r.id]: e.target.value.replace(/\D/g, '') })} />}</li>) })}</ul>
          <Field label="Điều kiện"><textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <button type="button" className="btn-primary btn-md w-full" onClick={save}>Lưu & in báo giá</button>
        </div>
      </Sheet>
    </>
  )
}

/** Mở form thêm/sửa của một danh mục ở bất kỳ trang nào (vd. "Thêm xe", "Thêm khách"). */
export function CatalogEditor({ k, rec, onClose, onSaved }: { k: string; rec: Record<string, unknown>; onClose: () => void; onSaved?: (id: string) => void }) {
  const { s, tenantId } = useOwnerCtx(), def = DEFS[k]
  return <EditSheet k={k} def={def} rec={rec} onClose={onClose} onSave={(r) => { if (def.coll === 'vehicles' && Number(r.odometerKm) !== Number(rec.odometerKm)) r = { ...r, odoAt: Date.now() }; const miss = def.fields.find((f) => f.req && !String(r[f.k] ?? '').trim()); if (miss) return toast(`Nhập ${miss.label}`, 'err'); let id = String(r.id ?? ''); const prevDrv = s.vehicles.find((v) => v.id === id)?.driverId; if (id) patch(def.coll, id, r as never); else id = add(def.coll, tenantId, { ...def.defaults?.(s), ...r } as never); if (def.coll === 'vehicles') syncVehicleDriver(id, (r.driverId as string) || undefined, prevDrv); toast('Đã lưu'); onSaved?.(id); onClose() }}
    onDelete={rec.id ? () => { const why = def.uses?.(s, String(rec.id)); if (why) return toast(why, 'err'); remove(def.coll, String(rec.id)); toast('Đã xoá'); onClose() } : undefined} />
}
export const catalogDefaults = (k: string, s: Scoped) => ({ ...DEFS[k].defaults?.(s) })
