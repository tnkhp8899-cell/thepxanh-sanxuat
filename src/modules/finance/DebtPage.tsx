// Công nợ khách hàng: Tổng hợp & tuổi nợ · Biên bản đối chiếu (in) · Khách trả tiền.
import { PrevRow, Studio } from '../../ui/Studio'
import { useMemo, useState } from 'react'
import { HandCoins, Plus, AlarmClock, CircleCheckBig, FilePlus2 } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, ExportBtn, exportXlsx, Field, Kpi, PrintBtn, RangePicker, Tabs, Toolbar, pct, useRange, useTab, Select } from '../../ui/ops'
import { Sheet, toast } from '../../ui/kit'
import { num, todayISO, tr, viDate } from '../../core/format'
import { DEBT_LEVEL, debts, type Debt } from './calc'
import { createVoucher } from './service'
import { can } from '../../core/perm'

const TABS = ['tong-hop', 'doi-chieu', 'tra-tien'] as const
export default function DebtPage() {
  const { s, user } = useOwnerCtx()
  const [tab, setTab] = useTab<typeof TABS[number]>('tong-hop', TABS)
  const r = useRange('m')
  const dd = useMemo(() => debts(s, r.from, r.to), [s, r.from, r.to])
  const [sel, setSel] = useState<Debt | null>(null)
  const [pay, setPay] = useState<string | null>(null)
  const T = (f: (d: Debt) => number) => dd.reduce((a, d) => a + f(d), 0)
  return (
    <div className="py-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Kpi icon={HandCoins} color="#ea580c" label="Còn phải thu" value={tr(T((d) => d.closing))} sub={`${dd.filter((d) => d.closing > 0).length} khách còn nợ`} />
        <Kpi icon={AlarmClock} color="#dc2626" label="Nợ quá hạn" value={tr(T((d) => d.overdue))} sub={`>60 ngày: ${tr(T((d) => d.buckets[3]))}`} />
        <Kpi icon={CircleCheckBig} color="#16a34a" label="Đã thu trong kỳ" value={tr(T((d) => d.paid))} sub={`Cấn trừ ${tr(T((d) => d.offset))}`} />
        <Kpi icon={FilePlus2} color="#1d6ff2" label="Phát sinh trong kỳ" value={tr(T((d) => d.arising))} sub={`% đã thu ${pct(T((d) => d.paid + d.offset) / Math.max(1, T((d) => d.opening + d.arising)))}`} />
      </div>
      <div className="flex flex-wrap gap-2 items-center mt-3">
        <Tabs v={tab} on={setTab} label="Công nợ" tabs={[{ k: 'tong-hop', label: 'Tổng hợp & tuổi nợ' }, { k: 'doi-chieu', label: 'Biên bản đối chiếu' }, { k: 'tra-tien', label: 'Khách trả tiền' }]} />
        {can(s.tenant, user, 'a:voucher') && <button type="button" className="btn-primary btn-md ml-auto" onClick={() => setPay('')}><Plus className="w-4 h-4" />Ghi nhận khách trả</button>}
      </div>
      <Toolbar><RangePicker from={r.from} to={r.to} on={r.set} />
        {tab === 'tong-hop' && <div className="ml-auto"><ExportBtn onClick={() => exportXlsx(`Cong-no_${r.from}_${r.to}`, [{ name: 'Công nợ', rows: [['Khách hàng', 'MST', 'Hạn TT (ngày)', 'Nợ đầu kỳ', 'Phát sinh', 'Đã thu', 'Cấn trừ', 'Nợ cuối kỳ', '% đã thu', 'Trong hạn', '1-30 ngày', '31-60 ngày', '>60 ngày', 'Đánh giá'], ...dd.map((d) => [d.c.name, d.c.taxCode, d.c.creditDays, Math.round(d.opening), Math.round(d.arising), Math.round(d.paid), Math.round(d.offset), Math.round(d.closing), +(d.pctPaid * 100).toFixed(1), ...d.buckets.map(Math.round), DEBT_LEVEL[d.level].label])], widths: [34, 14, 10, 15, 15, 15, 12, 15, 9, 14, 14, 14, 14, 30] }])} /></div>}</Toolbar>
      {tab === 'tong-hop' && <DataTable rows={dd} foot onRow={setSel} cols={[
        { h: 'Khách hàng', r: (d) => <b>{d.c.name}</b>, f: 'Cộng' }, { h: 'Hạn TT', num: true, r: (d) => `${d.c.creditDays} ngày` },
        { h: 'Nợ đầu kỳ', num: true, r: (d) => num(d.opening), f: num(T((d) => d.opening)) }, { h: 'Phát sinh', num: true, r: (d) => num(d.arising), f: num(T((d) => d.arising)) },
        { h: 'Đã thu', num: true, r: (d) => num(d.paid), f: num(T((d) => d.paid)) }, { h: 'Cấn trừ', num: true, r: (d) => d.offset ? num(d.offset) : '—', f: num(T((d) => d.offset)) },
        { h: 'Nợ cuối kỳ', num: true, r: (d) => <b>{num(d.closing)}</b>, f: num(T((d) => d.closing)) }, { h: '% đã thu', num: true, r: (d) => <span className="inline-flex items-center gap-2"><span className="bar w-14"><i className={d.pctPaid < 0.5 ? 'b' : d.pctPaid < 0.8 ? 'w' : ''} style={{ width: `${Math.min(100, d.pctPaid * 100)}%` }} /></span>{pct(d.pctPaid, 0)}</span> },
        { h: 'Trong hạn', num: true, r: (d) => num(d.buckets[0]) }, { h: '1–30 ngày', num: true, r: (d) => d.buckets[1] ? num(d.buckets[1]) : '—' }, { h: '31–60 ngày', num: true, r: (d) => d.buckets[2] ? <span className="text-[var(--warn)]">{num(d.buckets[2])}</span> : '—' },
        { h: '>60 ngày', num: true, r: (d) => d.buckets[3] ? <b className="text-[var(--bad)]">{num(d.buckets[3])}</b> : '—', f: num(T((d) => d.buckets[3])) },
        { h: 'Đánh giá', r: (d) => <span className={`pill ${DEBT_LEVEL[d.level].cls}`}>{DEBT_LEVEL[d.level].label}</span> },
      ]} />}
      {tab === 'doi-chieu' && <Reconcile dd={dd} from={r.from} to={r.to} />}
      {tab === 'tra-tien' && <Payments from={r.from} to={r.to} />}
      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? sel.c.name : ''}>
        {sel && <div className="space-y-3 text-[13.5px]">
          <div className="grid grid-cols-2 gap-2">{[['Nợ đầu kỳ', sel.opening], ['Phát sinh', sel.arising], ['Đã thu', sel.paid], ['Cấn trừ', sel.offset], ['Nợ cuối kỳ', sel.closing], ['Quá hạn', sel.overdue]].map(([l, v]) => <div key={l as string} className="card p-2"><span className="block text-muted text-[12px]">{l}</span><b className="tabular-nums">{num(v as number)}</b></div>)}</div>
          <span className={`pill ${DEBT_LEVEL[sel.level].cls}`}>{DEBT_LEVEL[sel.level].label}</span>
          <div className="flex gap-2 flex-wrap"><PrintBtn kind="doi-chieu" id={sel.c.id} q={`from=${r.from}&to=${r.to}`} label="In biên bản đối chiếu" />{can(s.tenant, user, 'a:voucher') && <button type="button" className="btn-primary btn-md" onClick={() => { setPay(sel.c.id); setSel(null) }}>Ghi nhận khách trả</button>}</div>
          <div className="text-muted">{sel.trips.length} chuyến trong kỳ · {sel.c.contact} · {sel.c.phone}</div>
        </div>}
      </Sheet>
      <PaySheet cid={pay} onClose={() => setPay(null)} />
    </div>
  )
}
function Reconcile({ dd, from, to }: { dd: Debt[]; from: string; to: string }) {
  const [cid, setCid] = useState(dd.find((d) => d.closing > 0)?.c.id ?? dd[0]?.c.id ?? '')
  const d = dd.find((x) => x.c.id === cid)
  return (
    <>
      <Toolbar><Select label="Khách hàng" value={cid} on={setCid} opts={dd.map((x) => ({ v: x.c.id, l: x.c.name }))} /> {d && <PrintBtn kind="doi-chieu" id={d.c.id} q={`from=${from}&to=${to}`} label="Xem bản in / PDF" />}</Toolbar>
      {d && <div className="card p-4 max-w-[760px] text-[13.5px]">
        <b className="block text-[15px] text-ink">Đối chiếu công nợ {viDate(from)} – {viDate(to)}: {d.c.name}</b>
        <table className="tbl mt-2"><tbody>
          <tr><td>(1) Nợ đầu kỳ</td><td className="num">{num(d.opening)}</td></tr><tr><td>(2) Phát sinh trong kỳ ({d.trips.length} chuyến)</td><td className="num">{num(d.arising)}</td></tr>
          <tr><td>(3) Đã thanh toán + cấn trừ</td><td className="num">{num(d.paid + d.offset)}</td></tr><tr className="hl"><td>(4) = (1) + (2) − (3) Còn phải thanh toán</td><td className="num">{num(d.closing)}</td></tr>
        </tbody></table>
        <p className="text-muted mt-2">Bản in gồm bảng kê từng chuyến (ngày, số lệnh, biển số, tuyến, trọng lượng cân, đơn giá, thành tiền), các lần thanh toán, chữ ký hai bên.</p>
      </div>}
    </>
  )
}
function Payments({ from, to }: { from: string; to: string }) {
  const { s } = useOwnerCtx()
  const rows = s.vouchers.filter((v) => v.partyType === 'customer' && v.kind === 'thu' && v.date >= from && v.date <= to).sort((a, b) => b.date.localeCompare(a.date))
  return <DataTable rows={rows} foot cols={[
    { h: 'Ngày', r: (v) => viDate(v.date), f: 'Cộng' }, { h: 'Số CT', r: (v) => v.code }, { h: 'Khách hàng', r: (v) => <b>{v.partyName}</b> },
    { h: 'Số tiền', num: true, r: (v) => num(v.amount), f: num(rows.reduce((a, v) => a + v.amount, 0)) }, { h: 'Hình thức', r: (v) => v.offset ? <span className="pill pill-mute">Cấn trừ</span> : s.funds.find((f) => f.id === v.fundId)?.name ?? '' },
    { h: 'Nội dung', r: (v) => <span className="whitespace-normal min-w-[220px] inline-block">{v.reason}</span> }, { h: 'Tham chiếu NH', r: (v) => v.bankRef ?? '' }, { h: '', r: (v) => v.fundId ? <PrintBtn sm kind="phieu" id={v.id} label="In" /> : null },
  ]} />
}
function PaySheet({ cid, onClose }: { cid: string | null; onClose: () => void }) {
  const { s } = useOwnerCtx()
  const banks = s.funds.filter((f) => f.kind === 'bank')
  const [c, setC] = useState(''), [amount, setAmount] = useState(''), [date, setDate] = useState(todayISO()), [fund, setFund] = useState(banks[0]?.id ?? ''), [ref, setRef] = useState(''), [offset, setOffset] = useState(false), [reason, setReason] = useState('')
  const cust = c || cid || ''
  const save = () => {
    const n = Number(amount.replace(/\D/g, '')), cu = s.customers.find((x) => x.id === cust)
    if (!cu) return toast('Chọn khách hàng', 'err'); if (!n) return toast('Nhập số tiền', 'err'); if (!offset && !fund) return toast('Chọn quỹ / tài khoản nhận', 'err')
    const v = createVoucher(s, { kind: 'thu', date, fundId: offset ? '' : fund, amount: n, category: 'Thu tiền cước', partyType: 'customer', partyId: cu.id, partyName: cu.name, reason: reason || (offset ? 'Cấn trừ công nợ' : `Thanh toán cước vận chuyển`), bankRef: ref || undefined, offset: offset || undefined })
    toast(`Đã ghi nhận ${v.code}`); setAmount(''); setRef(''); setReason(''); setC(''); onClose()
  }
  return (
    cid !== null ? (() => { const n = Number(amount.replace(/\D/g, '')) || 0, d0 = debts(s, '2000-01-01', todayISO()).find((x) => x.c.id === cust), owed = d0?.closing ?? 0, after = owed - n
      return <Studio title="Ghi nhận khách trả tiền" onClose={onClose} onSubmit={save} testId="studio-khach-tra"
        steps={[
          { k: 'khach', label: 'Khách hàng', groups: [{ k: 'kh', label: 'Khách hàng & số tiền', body: <><div className="span-all"><Field label="Khách hàng"><select className="input" value={cust} onChange={(e) => setC(e.target.value)}><option value="">— chọn —</option>{s.customers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field></div><Field label="Số tiền (đ)"><input className="input" inputMode="numeric" value={amount} onChange={(e) => setAmount(num(Number(e.target.value.replace(/\D/g, '')) || 0))} /></Field><Field label="Ngày"><input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></Field></> }] },
          { k: 'nhan', label: 'Nhận vào', groups: [{ k: 'quy', label: 'Quỹ hoặc cấn trừ', hint: 'Cấn trừ: không qua quỹ', body: <><div className="span-all"><label className="flex items-center gap-2 min-h-11 text-[14px]"><input type="checkbox" className="w-5 h-5" checked={offset} onChange={(e) => setOffset(e.target.checked)} />Cấn trừ công nợ (không qua quỹ: hàng thiếu, bốc xếp hộ…)</label></div><div className="span-all">{!offset && <div className="grid grid-cols-2 gap-2"><Field label="Nhận vào"><select className="input" value={fund} onChange={(e) => setFund(e.target.value)}>{s.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field><Field label="Số tham chiếu NH"><input className="input" value={ref} onChange={(e) => setRef(e.target.value)} /></Field></div>}</div><div className="span-all"><Field label="Nội dung"><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Thanh toán cước tháng…" /></Field></div></> }] },
        ]}
        preview={<div className="space-y-3" data-preview="khach-tra"><div className="eyebrow">{offset ? 'Cấn trừ công nợ' : 'Phiếu thu'}</div><div className="text-[26px] font-bold text-ink tabular-nums leading-none">{num(n)}đ</div><div className="text-[13px] text-muted">{d0?.c.name ?? 'Chưa chọn khách hàng'}</div>
          <div><PrevRow l="Còn phải thu" v={`${num(owed)}đ`} /><PrevRow l="Quá hạn" v={`${num(d0?.overdue ?? 0)}đ`} tone={d0?.overdue ? 'bad' : undefined} /><PrevRow l="Còn lại sau phiếu" v={`${num(after)}đ`} tone={after <= 0 ? 'ok' : 'warn'} /></div></div>}
        footer={<><button type="button" className="btn-ghost btn-md" onClick={onClose}>Huỷ</button><button className="btn-primary btn-md min-w-[140px]">Lưu phiếu thu</button></>} /> })() : null
  )
}
