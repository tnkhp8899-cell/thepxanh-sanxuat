// Sổ quỹ thu chi: tồn quỹ = đầu kỳ + thu − chi; phiếu thu/chi, chuyển quỹ, tạm ứng lái xe (duyệt → ứng → quyết toán), theo hạng mục, kiểm kê quỹ.
import { PrevRow, Studio } from '../../ui/Studio'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ArrowLeftRight, Banknote, Building2, ClipboardCheck, FileMinus2, FilePlus2, Receipt, Wallet } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, ExportBtn, exportXlsx, Field, Kpi, PrintBtn, RangePicker, Select, Tabs, Toolbar, useRange, useTab } from '../../ui/ops'
import { HoldButton, Photo, Sheet, toast } from '../../ui/kit'
import { addDays, num, todayISO, tr, viDate } from '../../core/format'
import { advanceHeld, fundBalance, ledger } from './calc'
import { OwnerReqPanel } from '../hr/Requests'
import { ADV_KIND, ADV_STATUS, approveAdvance, CAT_CHI, CAT_THU, createVoucher, DENOMS, rejectAdvance, settleAdvance, transferFunds } from './service'
import { can } from '../../core/perm'
import { add, nextCode } from '../../core/crud'
import type { Advance, Voucher } from '../../core/types'
import { docSo } from '../../core/docso'

const TABS = ['phieu', 'so-quy', 'tam-ung', 'hang-muc', 'kiem-ke'] as const
export default function CashPage() {
  const { s, user } = useOwnerCtx()
  const [tab, setTab] = useTab<typeof TABS[number]>('phieu', TABS)
  const r = useRange('m')
  const [form, setForm] = useState<'thu' | 'chi' | null>(null), [tf, setTf] = useState(false)
  const cash = s.funds.filter((f) => f.kind === 'cash'), bank = s.funds.filter((f) => f.kind === 'bank')
  const bal = (fs: typeof cash) => fs.reduce((a, f) => a + fundBalance(s, f.id), 0)
  const canV = can(s.tenant, user, 'a:voucher')
  const pendingAdv = s.advances.filter((a) => a.kind === 'chi-phi' && (a.status === 'cho' || a.status === 'cho_qt')).length
  return (
    <div className="py-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <Kpi icon={Banknote} color="#16a34a" label="Tiền mặt văn phòng" value={tr(bal(cash))} sub={cash.map((f) => `${f.code}: ${tr(fundBalance(s, f.id))}`).join(' · ')} />
        <Kpi icon={Building2} color="#1d6ff2" label="Tài khoản ngân hàng" value={tr(bal(bank))} sub={bank.map((f) => `${f.code}: ${tr(fundBalance(s, f.id))}`).join(' · ')} />
        <Kpi icon={Wallet} color="#ea580c" label="Lái xe đang giữ tạm ứng" value={tr(advanceHeld(s))} sub={`${s.advances.filter((a) => a.kind === 'chi-phi' && (a.status === 'da_ung' || a.status === 'cho_qt')).length} khoản chưa quyết toán`} onClick={() => setTab('tam-ung')} />
      </div>
      <div className="flex flex-wrap gap-2 items-center mt-3">
        <Tabs v={tab} on={setTab} label="Sổ quỹ" tabs={[{ k: 'phieu', label: 'Phiếu thu chi' }, { k: 'so-quy', label: 'Sổ quỹ' }, { k: 'tam-ung', label: 'Tạm ứng lái xe', cnt: pendingAdv }, { k: 'hang-muc', label: 'Thu chi theo hạng mục' }, { k: 'kiem-ke', label: 'Kiểm kê quỹ' }]} />
        {canV && <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto sm:ml-auto">
          <button type="button" className="btn-primary btn-md justify-center sm:order-3" onClick={() => setForm('thu')}><FilePlus2 className="w-4 h-4" />Phiếu thu</button>
          <button type="button" className="btn-primary btn-md justify-center sm:order-4 !bg-none !bg-[#c2410c]" onClick={() => setForm('chi')}><FileMinus2 className="w-4 h-4" />Phiếu chi</button>
          <button type="button" className="btn-ghost btn-md justify-center sm:order-1" onClick={() => setTab('tam-ung')}><ClipboardCheck className="w-4 h-4" />Quyết toán<span className="hidden min-[400px]:inline sm:inline">&nbsp;tạm ứng</span></button>
          <button type="button" className="btn-ghost btn-md justify-center sm:order-2" onClick={() => setTf(true)}><ArrowLeftRight className="w-4 h-4" />Chuyển quỹ</button>
        </div>}
      </div>
      {tab !== 'tam-ung' && tab !== 'kiem-ke' && <Toolbar><RangePicker from={r.from} to={r.to} on={r.set} /></Toolbar>}
      {tab === 'phieu' && <Vouchers from={r.from} to={r.to} />}
      {tab === 'so-quy' && <Ledger from={r.from} to={r.to} />}
      {tab === 'tam-ung' && <Advances />}
      {tab === 'hang-muc' && <ByCategory from={r.from} to={r.to} />}
      {tab === 'kiem-ke' && <CashCounts />}
      <VoucherSheet kind={form} onClose={() => setForm(null)} />
      <TransferSheet open={tf} onClose={() => setTf(false)} />
    </div>
  )
}
function Vouchers({ from, to }: { from: string; to: string }) {
  const { s } = useOwnerCtx()
  const [k, setK] = useState(''), [fund, setFund] = useState(''), [cat, setCat] = useState(''), [q, setQ] = useState('')
  const rows = s.vouchers.filter((v) => v.date >= from && v.date <= to && (!k || v.kind === k) && (!fund || v.fundId === fund) && (!cat || v.category === cat) && (!q || `${v.code} ${v.partyName} ${v.reason}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b.date.localeCompare(a.date) || b.code.localeCompare(a.code))
  const cats = [...new Set(s.vouchers.map((v) => v.category))].sort()
  return (
    <>
      <Toolbar>
        <Select label="Loại" value={k} on={setK} all="Thu + chi" opts={[{ v: 'thu', l: 'Phiếu thu' }, { v: 'chi', l: 'Phiếu chi' }]} />
        <Select label="Quỹ" value={fund} on={setFund} all="Tất cả quỹ" opts={s.funds.map((f) => ({ v: f.id, l: f.name }))} />
        <Select label="Hạng mục" value={cat} on={setCat} all="Tất cả" opts={cats.map((c) => ({ v: c, l: c }))} />
        <Field label="Tìm"><input className="input !w-[200px]" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Số CT, đối tượng…" /></Field>
        <div className="ml-auto"><ExportBtn onClick={() => exportXlsx(`Phieu-thu-chi_${from}_${to}`, [{ name: 'Phiếu thu chi', rows: [['Ngày', 'Số CT', 'Loại', 'Quỹ', 'Hạng mục', 'Đối tượng', 'Nội dung', 'Thu', 'Chi', 'Tham chiếu'], ...rows.map((v) => [viDate(v.date), v.code, v.kind === 'thu' ? 'Thu' : 'Chi', s.funds.find((f) => f.id === v.fundId)?.name ?? (v.offset ? 'Cấn trừ' : ''), v.category, v.partyName, v.reason, v.kind === 'thu' ? v.amount : '', v.kind === 'chi' ? v.amount : '', v.bankRef ?? ''])] }])} /></div>
      </Toolbar>
      <DataTable rows={rows} foot cols={[
        { h: 'Số CT', r: (v) => <b>{v.code}</b>, f: `${rows.length} phiếu` }, { h: 'Ngày', r: (v) => viDate(v.date) }, { h: 'Quỹ', r: (v) => s.funds.find((f) => f.id === v.fundId)?.code ?? (v.offset ? 'Cấn trừ' : '') },
        { h: 'Hạng mục', r: (v) => v.category }, { h: 'Đối tượng', r: (v) => v.partyName }, { h: 'Nội dung', r: (v) => <span className="whitespace-normal inline-block min-w-[220px]">{v.reason}</span> },
        { h: 'Thu', num: true, r: (v) => v.kind === 'thu' ? <span className="text-[var(--ok)] font-semibold">{num(v.amount)}</span> : '', f: num(rows.filter((v) => v.kind === 'thu').reduce((a, v) => a + v.amount, 0)) },
        { h: 'Chi', num: true, r: (v) => v.kind === 'chi' ? <span className="text-[var(--bad)] font-semibold">{num(v.amount)}</span> : '', f: num(rows.filter((v) => v.kind === 'chi').reduce((a, v) => a + v.amount, 0)) },
        { h: '', r: (v) => v.fundId ? <PrintBtn sm kind="phieu" id={v.id} label="In" /> : null },
      ]} />
    </>
  )
}
function Ledger({ from, to }: { from: string; to: string }) {
  const { s } = useOwnerCtx()
  const [fund, setFund] = useState(s.funds[0]?.id ?? '')
  const L = useMemo(() => ledger(s, fund, from, to), [s, fund, from, to])
  const f = s.funds.find((x) => x.id === fund)
  const thu = L.rows.filter((x) => x.v.kind === 'thu').reduce((a, x) => a + x.v.amount, 0), chi = L.rows.filter((x) => x.v.kind === 'chi').reduce((a, x) => a + x.v.amount, 0)
  return (
    <>
      <Toolbar><Select label="Quỹ / tài khoản" value={fund} on={setFund} opts={s.funds.map((x) => ({ v: x.id, l: x.name }))} />
        <div className="card px-3 py-2 text-[13px]">Đầu kỳ <b>{num(L.open)}</b> + Thu <b className="text-[var(--ok)]">{num(thu)}</b> − Chi <b className="text-[var(--bad)]">{num(chi)}</b> = Tồn cuối <b className="text-primary">{num(L.close)}</b></div>
        <div className="ml-auto"><ExportBtn onClick={() => exportXlsx(`So-quy_${f?.code}_${from}_${to}`, [{ name: 'Sổ quỹ', rows: [[`SỔ ${f?.kind === 'cash' ? 'QUỸ TIỀN MẶT' : 'TIỀN GỬI NGÂN HÀNG'} – ${f?.name}`], [`Từ ${viDate(from)} đến ${viDate(to)}`], [], ['Ngày', 'Số CT', 'Diễn giải', 'Đối tượng', 'Thu', 'Chi', 'Tồn'], ['', '', 'Tồn đầu kỳ', '', '', '', L.open], ...L.rows.map((x) => [viDate(x.v.date), x.v.code, x.v.reason, x.v.partyName, x.v.kind === 'thu' ? x.v.amount : '', x.v.kind === 'chi' ? x.v.amount : '', x.bal]), ['', '', 'Cộng phát sinh', '', thu, chi, L.close]] }])} /></div></Toolbar>
      <DataTable rows={[{ v: null as Voucher | null, bal: L.open }, ...L.rows]} limit={600} cols={[
        { h: 'Ngày', r: (x) => x.v ? viDate(x.v.date) : '' }, { h: 'Số CT', r: (x) => x.v?.code ?? '' }, { h: 'Diễn giải', r: (x) => x.v ? <span className="whitespace-normal inline-block min-w-[240px]">{x.v.reason}</span> : <b>Tồn đầu kỳ</b> },
        { h: 'Thu', num: true, r: (x) => x.v?.kind === 'thu' ? num(x.v.amount) : '' }, { h: 'Chi', num: true, r: (x) => x.v?.kind === 'chi' ? num(x.v.amount) : '' },
        { h: 'Tồn', num: true, r: (x) => <b className={x.bal < 0 ? 'text-[var(--bad)]' : ''}>{num(x.bal)}</b> },
      ]} />
    </>
  )
}
export function Advances({ fixedKind }: { fixedKind?: 'chi-phi' | 'ung-luong' | 'staff' }) {
  const { s, user } = useOwnerCtx()
  const [qs] = useSearchParams(), [st, setSt] = useState('open'), [kind0, setKind] = useState('chi-phi'), kind = fixedKind ?? kind0, [sel, setSel] = useState<Advance | null>(() => s.advances.find((a) => a.id === qs.get('id')) ?? null)
  const STAFF = ['ung-luong', 'hoan-chi', 'luong']
  const t = todayISO()
  const rows = s.advances.filter((a) => (kind === 'staff' ? STAFF.includes(a.kind) : a.kind === kind) && (st === 'all' || (st === 'open' ? ['cho', 'da_ung', 'cho_qt', 'duyet'].includes(a.status) : a.status === st))).sort((a, b) => b.date.localeCompare(a.date))
  const dn = (id: string) => s.drivers.find((d) => d.id === id)?.name ?? ''
  return (
    <>
      <Toolbar>
        {!fixedKind && <Select label="Loại" value={kind} on={setKind} opts={[{ v: 'chi-phi', l: 'Tạm ứng chi phí (không trừ lương)' }, { v: 'staff', l: 'Yêu cầu của nhân viên (ứng tiền, hoàn chi, lương)' }]} />}
        <Select label="Trạng thái" value={st} on={setSt} opts={[{ v: 'open', l: 'Đang mở' }, { v: 'all', l: 'Tất cả' }, ...Object.entries(ADV_STATUS).map(([k, v]) => ({ v: k, l: v.label }))]} />
        <p className="text-[12.5px] text-muted max-w-[560px]">{kind !== 'chi-phi' ? 'Yêu cầu của nhân viên: Ứng tiền (trừ lương), Mua đồ / hoàn chi (có ảnh hoá đơn), Thanh toán lương. Chờ duyệt → Đã chi (quét VietQR hoặc tiền mặt, lập phiếu chi) · hoặc Từ chối. Nhân viên được báo ngay.' : <>Vòng đời: chờ duyệt → đã ứng (lập phiếu chi) → lái xe nộp hoá đơn + thực chi → quyết toán (thừa: lái xe hoàn lại · vượt: công ty bù). Quá 7 ngày chưa quyết toán sẽ được nhắc.</>}</p>
      </Toolbar>
      <DataTable rows={rows} onRow={setSel} cols={[
        { h: 'Số', r: (a) => <b>{a.code}</b> }, { h: 'Ngày', r: (a) => viDate(a.date) }, { h: 'Người gửi', r: (a) => dn(a.driverId) }, { h: 'Loại', r: (a) => ADV_KIND[a.kind] }, { h: 'Ảnh', r: (a) => a.receiptPhotoIds?.length ? <Photo id={a.receiptPhotoIds[0]} className="w-9 h-9 rounded" alt="" /> : '—' },
        { h: 'Gắn với', r: (a) => a.tripId ? `Chuyến ${s.trips.find((x) => x.id === a.tripId)?.orderNo ?? ''}` : a.vehicleId ? `Xe ${s.vehicles.find((v) => v.id === a.vehicleId)?.plate ?? ''}` : '—' },
        { h: 'Mục đích', r: (a) => <span className="whitespace-normal inline-block min-w-[200px]">{a.purpose}</span> }, { h: 'Dự kiến', num: true, r: (a) => num(a.amount) },
        { h: 'Thực chi', num: true, r: (a) => a.spent != null ? num(a.spent) : '—' }, { h: 'Chênh lệch', num: true, r: (a) => a.spent != null ? <span className={a.amount - a.spent < 0 ? 'text-[var(--bad)]' : 'text-[var(--ok)]'}>{num(a.amount - a.spent)}</span> : '—' },
        { h: 'Trạng thái', r: (a) => <span className="inline-flex gap-1"><span className={`pill ${ADV_STATUS[a.status].cls}`}>{ADV_STATUS[a.status].label}</span>{a.status === 'da_ung' && a.settleDue && a.settleDue < t && <span className="pill pill-bad">Quá hạn QT</span>}</span> },
      ]} />
      <AdvanceSheet a={sel} onClose={() => setSel(null)} canAct={can(s.tenant, user, 'a:advance')} by={user.name} />
    </>
  )
}
function AdvanceSheet({ a, onClose, canAct, by }: { a: Advance | null; onClose: () => void; canAct: boolean; by: string }) {
  const { s } = useOwnerCtx()
  const cash = s.funds.filter((f) => f.kind === 'cash')
  const d = a ? s.drivers.find((x) => x.id === a.driverId) : undefined
  const [fund, setFund] = useState(''), [amt, setAmt] = useState(''), [note, setNote] = useState('')
  const f = fund || (d?.branch === 'Thái Nguyên' ? cash.find((x) => x.code.includes('TN'))?.id : cash[0]?.id) || s.funds[0]?.id || ''
  if (!a) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>
  const cur = s.advances.find((x) => x.id === a.id) ?? a
  return (
    <Sheet open onClose={onClose} title={`${ADV_KIND[cur.kind]} ${cur.code}`}>
      <div className="space-y-3 text-[13.5px]">
        <div className="flex flex-wrap gap-2 items-center"><span className={`pill ${ADV_STATUS[cur.status].cls}`}>{ADV_STATUS[cur.status].label}</span><b>{d?.name}</b><span className="text-muted">{viDate(cur.date)}</span></div>
        <div className="card p-3">{cur.purpose}<div className="grid grid-cols-3 gap-2 mt-2"><span><span className="block text-muted text-[12px]">Dự kiến</span><b>{num(cur.amount)}</b></span><span><span className="block text-muted text-[12px]">Thực chi</span><b>{cur.spent != null ? num(cur.spent) : '—'}</b></span><span><span className="block text-muted text-[12px]">Chênh lệch</span><b>{cur.spent != null ? num(cur.amount - cur.spent) : '—'}</b></span></div>
          {cur.settleNote && <p className="text-muted mt-1">Lái xe ghi chú: {cur.settleNote}</p>}{cur.settleDue && cur.kind === 'chi-phi' && <p className="text-muted mt-1">Hạn quyết toán {viDate(cur.settleDue)}</p>}</div>
        {!!cur.receiptPhotoIds?.length && <div><b className="text-[13px]">Ảnh hoá đơn ({cur.receiptPhotoIds.length})</b><div className="grid grid-cols-3 gap-2 mt-1">{cur.receiptPhotoIds.map((p) => <Photo key={p} id={p} className="w-full aspect-[4/3] rounded-lg" alt="Hoá đơn" />)}</div></div>}
        {cur.kind !== 'chi-phi' && <OwnerReqPanel s={s} a={cur} by={by} canAct={canAct} onDone={onClose} />}
        {canAct && cur.kind === 'chi-phi' && cur.status === 'cho' && <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2"><Field label="Chi từ quỹ"><select className="input" value={f} onChange={(e) => setFund(e.target.value)}>{s.funds.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field><Field label="Số duyệt (đ)"><input className="input" inputMode="numeric" placeholder={num(cur.amount)} value={amt} onChange={(e) => setAmt(e.target.value)} /></Field></div>
          <div className="flex gap-2"><button type="button" className="btn-primary btn-md flex-1" onClick={() => { const v = approveAdvance(s, cur, by, f, Number(amt.replace(/\D/g, '')) || cur.amount); toast(`Đã duyệt, lập ${v.code}`); onClose() }}>Duyệt & lập phiếu chi</button>
            <HoldButton label="Giữ để từ chối" className="btn-ghost btn-md text-[var(--bad)]" onConfirm={() => { rejectAdvance(s, cur, by, note); toast('Đã từ chối'); onClose() }}>Từ chối</HoldButton></div>
          <Field label="Lý do (nếu từ chối)"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>}
        {canAct && cur.status === 'cho_qt' && <div className="space-y-2">
          <p className="text-muted">{(cur.spent ?? 0) < cur.amount ? `Lái xe hoàn lại ${num(cur.amount - (cur.spent ?? 0))}đ → lập phiếu thu.` : (cur.spent ?? 0) > cur.amount ? `Công ty bù ${num((cur.spent ?? 0) - cur.amount)}đ → lập phiếu chi.` : 'Khớp số tạm ứng, không lập phiếu.'}</p>
          <Field label="Quỹ"><select className="input" value={f} onChange={(e) => setFund(e.target.value)}>{s.funds.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
          <button type="button" className="btn-primary btn-md w-full" onClick={() => { const v = settleAdvance(s, cur, f, by); toast(v ? `Đã quyết toán, lập ${v.code}` : 'Đã quyết toán'); onClose() }}>Quyết toán</button>
        </div>}
        {cur.voucherId && <PrintBtn kind="phieu" id={cur.voucherId} label="In phiếu chi tạm ứng" />}
      </div>
    </Sheet>
  )
}
function ByCategory({ from, to }: { from: string; to: string }) {
  const { s } = useOwnerCtx()
  const vs = s.vouchers.filter((v) => v.date >= from && v.date <= to && !v.transferId && v.fundId)
  const months = [...new Set(vs.map((v) => v.date.slice(0, 7)))].sort()
  const rows = (['thu', 'chi'] as const).flatMap((k) => [...new Set(vs.filter((v) => v.kind === k).map((v) => v.category))].sort().map((c) => ({ k, c, by: months.map((m) => vs.filter((v) => v.kind === k && v.category === c && v.date.startsWith(m)).reduce((a, v) => a + v.amount, 0)) })))
  return (
    <>
      <Toolbar><p className="text-[12.5px] text-muted">Không tính chuyển quỹ nội bộ và cấn trừ công nợ.</p><div className="ml-auto"><ExportBtn onClick={() => exportXlsx(`Thu-chi-hang-muc_${from}_${to}`, [{ name: 'Theo hạng mục', rows: [['Loại', 'Hạng mục', ...months, 'Cộng'], ...rows.map((r) => [r.k === 'thu' ? 'Thu' : 'Chi', r.c, ...r.by, r.by.reduce((a, b) => a + b, 0)])] }])} /></div></Toolbar>
      <DataTable rows={rows} cols={[{ h: 'Hạng mục', r: (r) => <span><span className={`pill ${r.k === 'thu' ? 'pill-ok' : 'pill-bad'} mr-1`}>{r.k === 'thu' ? 'Thu' : 'Chi'}</span>{r.c}</span> }, ...months.map((m, i) => ({ h: `T${+m.slice(5)}/${m.slice(2, 4)}`, num: true, r: (r: typeof rows[number]) => r.by[i] ? num(r.by[i]) : '—' })), { h: 'Cộng', num: true, r: (r) => <b>{num(r.by.reduce((a, b) => a + b, 0))}</b> }]} />
    </>
  )
}
function CashCounts() {
  const { s, tenantId, user } = useOwnerCtx()
  const cash = s.funds.filter((f) => f.kind === 'cash')
  const [fund, setFund] = useState(cash[0]?.id ?? ''), [qty, setQty] = useState<Record<number, string>>({}), [members, setMembers] = useState(`${s.tenant.profile?.chiefAccountant ?? ''}, ${s.tenant.profile?.cashier ?? ''}`), [note, setNote] = useState('')
  const total = DENOMS.reduce((a, d) => a + d * (Number(qty[d]) || 0), 0), book = fundBalance(s, fund)
  const save = () => { const id = add('cashCounts', tenantId, { code: nextCode(s.cashCounts, 'KK', todayISO()), date: todayISO(), fundId: fund, denoms: DENOMS.map((v) => ({ value: v, qty: Number(qty[v]) || 0 })), book, note, members: members.split(',').map((x) => x.trim()).filter(Boolean) }); toast('Đã lưu biên bản kiểm kê'); setQty({}); return id }
  return (
    <div className="grid lg:grid-cols-[minmax(0,420px)_1fr] gap-3 mt-3 items-start">
      <div className="card p-3 space-y-2">
        <b className="text-ink flex items-center gap-2"><Receipt className="w-4 h-4 text-primary" />Kiểm kê quỹ tiền mặt hôm nay</b>
        <Field label="Quỹ"><select className="input" value={fund} onChange={(e) => setFund(e.target.value)}>{cash.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field>
        <table className="tbl"><thead><tr><th>Mệnh giá</th><th className="num">Số tờ</th><th className="num">Thành tiền</th></tr></thead><tbody>{DENOMS.map((d) => <tr key={d}><td>{num(d)}</td><td className="num"><input aria-label={`Số tờ ${d}`} inputMode="numeric" className="input !min-h-11 !py-1 !w-[90px] text-right" value={qty[d] ?? ''} onChange={(e) => setQty({ ...qty, [d]: e.target.value.replace(/\D/g, '') })} /></td><td className="num">{num(d * (Number(qty[d]) || 0))}</td></tr>)}</tbody></table>
        <div className="grid grid-cols-3 gap-2 text-[13px]"><span><span className="block text-muted">Thực tế</span><b>{num(total)}</b></span><span><span className="block text-muted">Sổ sách</span><b>{num(book)}</b></span><span><span className="block text-muted">Chênh lệch</span><b className={total - book ? 'text-[var(--bad)]' : 'text-[var(--ok)]'}>{num(total - book)}</b></span></div>
        <div className="text-[12px] text-muted italic">{docSo(total)}</div>
        <Field label="Thành phần kiểm kê (cách nhau dấu phẩy)"><input className="input" value={members} onChange={(e) => setMembers(e.target.value)} /></Field>
        <Field label="Ghi chú / nguyên nhân chênh lệch"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <button type="button" className="btn-primary btn-md w-full" disabled={!can(s.tenant, user, 'a:voucher')} onClick={save}>Lưu biên bản kiểm kê</button>
      </div>
      <DataTable rows={[...s.cashCounts].sort((a, b) => b.date.localeCompare(a.date))} empty="Chưa có biên bản kiểm kê" cols={[
        { h: 'Số', r: (c) => <b>{c.code}</b> }, { h: 'Ngày', r: (c) => viDate(c.date) }, { h: 'Quỹ', r: (c) => s.funds.find((f) => f.id === c.fundId)?.name ?? '' },
        { h: 'Thực tế', num: true, r: (c) => num(c.denoms.reduce((a, d) => a + d.value * d.qty, 0)) }, { h: 'Sổ sách', num: true, r: (c) => num(c.book) },
        { h: 'Chênh lệch', num: true, r: (c) => { const v = c.denoms.reduce((a, d) => a + d.value * d.qty, 0) - c.book; return <b className={v ? 'text-[var(--bad)]' : 'text-[var(--ok)]'}>{num(v)}</b> } }, { h: '', r: (c) => <PrintBtn sm kind="kiem-ke" id={c.id} label="In" /> },
      ]} />
    </div>
  )
}
function VoucherSheet({ kind, onClose }: { kind: 'thu' | 'chi' | null; onClose: () => void }) {
  const { s } = useOwnerCtx()
  const [p, setP] = useState({ date: todayISO(), fundId: '', amount: '', category: '', partyType: 'other' as Voucher['partyType'], partyId: '', partyName: '', reason: '', bankRef: '' })
  const parties = p.partyType === 'customer' ? s.customers.map((c) => ({ id: c.id, name: c.name })) : p.partyType === 'driver' ? s.drivers : p.partyType === 'supplier' ? s.suppliers : []
  const save = (print: boolean) => {
    const amount = Number(p.amount.replace(/\D/g, '')); const fundId = p.fundId || s.funds[0]?.id
    if (!amount) return toast('Nhập số tiền', 'err'); if (!p.reason.trim()) return toast('Nhập lý do', 'err')
    const name = parties.find((x) => x.id === p.partyId)?.name ?? p.partyName
    const v = createVoucher(s, { kind: kind!, date: p.date, fundId, amount, category: p.category || (kind === 'thu' ? CAT_THU[0] : CAT_CHI[0]), partyType: p.partyType, partyId: p.partyId || undefined, partyName: name, reason: p.reason.trim(), bankRef: p.bankRef || undefined })
    toast(`Đã lập ${v.code}`); setP({ ...p, amount: '', reason: '', bankRef: '' }); onClose()
    if (print) import('../../ui/ops').then((m) => m.openPrint('phieu', v.id))
  }
  return (
    kind ? (() => { const n = Number(p.amount.replace(/\D/g, '')) || 0, fid = p.fundId || s.funds[0]?.id, fund = s.funds.find((f) => f.id === fid), bal = fid ? fundBalance(s, fid) : 0, after = bal + (kind === 'thu' ? n : -n), who = parties.find((x) => x.id === p.partyId)?.name ?? p.partyName, pr = s.tenant.profile
      return <Studio title={kind === 'thu' ? 'Lập phiếu thu' : 'Lập phiếu chi'} onClose={onClose} onSubmit={() => save(false)} testId="studio-phieu"
        steps={[
          { k: 'quy', label: 'Quỹ & hạng mục', groups: [{ k: 'ngay-quy', label: 'Ngày, quỹ, hạng mục', body: <><Field label="Ngày"><input type="date" className="input" value={p.date} onChange={(e) => setP({ ...p, date: e.target.value })} /></Field><Field label="Quỹ"><select className="input" value={p.fundId || s.funds[0]?.id} onChange={(e) => setP({ ...p, fundId: e.target.value })}>{s.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field><div className="span-all"><Field label="Hạng mục"><select className="input" value={p.category} onChange={(e) => setP({ ...p, category: e.target.value })}>{(kind === 'thu' ? CAT_THU : CAT_CHI).map((c) => <option key={c}>{c}</option>)}</select></Field></div></> }] },
          { k: 'doi-tuong', label: 'Đối tượng', groups: [{ k: 'nguoi', label: kind === 'thu' ? 'Người nộp tiền' : 'Người nhận tiền', hint: 'Chọn khách hàng để trừ công nợ tự động', body: <><Field label="Đối tượng"><select className="input" value={p.partyType} onChange={(e) => setP({ ...p, partyType: e.target.value as Voucher['partyType'], partyId: '' })}><option value="customer">Khách hàng</option><option value="driver">Lái xe</option><option value="supplier">Nhà cung cấp</option><option value="other">Khác</option></select></Field>{parties.length ? <Field label="Tên"><select className="input" value={p.partyId} onChange={(e) => setP({ ...p, partyId: e.target.value })}><option value="">— chọn —</option>{parties.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field> : <Field label="Tên người nộp/nhận"><input className="input" value={p.partyName} onChange={(e) => setP({ ...p, partyName: e.target.value })} /></Field>}</> }] },
          { k: 'so-tien', label: 'Số tiền & lý do', groups: [{ k: 'tien', label: 'Số tiền & lý do', body: <><div className="span-all"><Field label="Số tiền (đ)"><input className="input" inputMode="numeric" value={p.amount} onChange={(e) => setP({ ...p, amount: num(Number(e.target.value.replace(/\D/g, '')) || 0) })} /></Field>{n > 0 && <p className="text-[12px] text-muted italic mt-1">{docSo(n)}</p>}</div><div className="span-all"><Field label="Lý do"><input className="input" value={p.reason} onChange={(e) => setP({ ...p, reason: e.target.value })} /></Field></div><div className="span-all"><Field label="Số tham chiếu ngân hàng (nếu có)"><input className="input" value={p.bankRef} onChange={(e) => setP({ ...p, bankRef: e.target.value })} /></Field></div></> }] },
        ]}
        preview={<div className="space-y-3" data-preview="phieu"><div className="text-[11.5px] leading-snug text-muted"><b className="block text-ink uppercase">{pr?.legalName || s.tenant.name}</b>{pr?.address}</div>
          <div className="text-center"><b className="text-[17px] tracking-wide text-ink">{kind === 'thu' ? 'PHIẾU THU' : 'PHIẾU CHI'}</b><div className="text-[12px] text-muted">Ngày {viDate(p.date)}</div></div>
          <div><PrevRow l={kind === 'thu' ? 'Người nộp' : 'Người nhận'} v={who || '—'} /><PrevRow l="Lý do" v={p.reason || '—'} /><PrevRow l="Hạng mục" v={p.category || (kind === 'thu' ? CAT_THU[0] : CAT_CHI[0])} /><PrevRow l="Số tiền" v={`${num(n)}đ`} /></div>
          {n > 0 && <p className="text-[12px] italic text-muted">Bằng chữ: {docSo(n)}</p>}
          <div className="pt-2 border-t border-line"><PrevRow l={`Số dư ${fund?.name ?? 'quỹ'}`} v={`${num(bal)}đ`} /><PrevRow l="Sau phiếu" v={`${num(after)}đ`} tone={after < 0 ? 'bad' : kind === 'thu' ? 'ok' : undefined} /></div></div>}
        footer={<><button type="button" className="btn-ghost btn-md" onClick={() => save(true)}>Lưu & in</button><button className="btn-primary btn-md min-w-[120px]">Lưu</button></>} /> })() : null
  )
}
function TransferSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s } = useOwnerCtx()
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [amt, setAmt] = useState(''), [date, setDate] = useState(todayISO()), [note, setNote] = useState('')
  const fF = from || s.funds.find((f) => f.kind === 'bank')?.id || '', fT = to || s.funds.find((f) => f.kind === 'cash')?.id || ''
  return (
    <Sheet open={open} onClose={onClose} title="Chuyển quỹ / rút tiền mặt">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const n = Number(amt.replace(/\D/g, '')); if (!n || fF === fT) return toast('Kiểm tra số tiền và hai quỹ khác nhau', 'err'); const [a, b] = transferFunds(s, fF, fT, n, date, note); toast(`Đã lập ${a.code} và ${b.code}`); setAmt(''); onClose() }}>
        <div className="grid grid-cols-2 gap-2"><Field label="Từ quỹ"><select className="input" value={fF} onChange={(e) => setFrom(e.target.value)}>{s.funds.map((f) => <option key={f.id} value={f.id}>{f.name} ({tr(fundBalance(s, f.id))})</option>)}</select></Field>
          <Field label="Sang quỹ"><select className="input" value={fT} onChange={(e) => setTo(e.target.value)}>{s.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field></div>
        <div className="grid grid-cols-2 gap-2"><Field label="Số tiền"><input className="input" inputMode="numeric" value={amt} onChange={(e) => setAmt(num(Number(e.target.value.replace(/\D/g, '')) || 0))} /></Field><Field label="Ngày"><input type="date" className="input" value={date} max={addDays(todayISO(), 0)} onChange={(e) => setDate(e.target.value)} /></Field></div>
        <Field label="Nội dung"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Rút tiền mặt về quỹ văn phòng" /></Field>
        <button className="btn-primary btn-md w-full">Lập cặp phiếu chi / thu</button>
      </form>
    </Sheet>
  )
}
