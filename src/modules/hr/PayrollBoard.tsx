// Bảng lương CMS (chủ / kế toán): kỳ lương, từng lái xe, gửi phiếu lương có KPI → lái xe xác nhận / khiếu nại → duyệt & khoá → chuyển khoản VietQR → xuất Excel. Nhật ký thao tác do máy chủ ghi.
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { BadgeCheck, CircleDollarSign, Lock, MessageSquareWarning, Send, Wallet } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, ExportBtn, exportXlsx, Field, Kpi, PrintBtn, Toolbar } from '../../ui/ops'
import { HoldButton, Sheet, toast } from '../../ui/kit'
import { num, todayISO, viDate } from '../../core/format'
import { can } from '../../core/perm'
import { bankName } from '../../core/vietqr'
import type { Payslip } from '../../core/types'
import { buildSlip, BANK_ST, banksOf, lockSlips, maskAcc, payBank, paySlip, PS_ST, qrPayload, replySlip, sendSlips, slipOf } from './payroll'
import { ADV_KIND, ADV_STATUS } from '../finance/service'
import { VietQR } from './Payslip'

const fmtT = (ms?: number) => ms ? new Date(ms).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : ''

export default function PayrollBoard({ onPayItem }: { onPayItem?: () => void }) {
  const { s, user } = useOwnerCtx(), [qs] = useSearchParams()
  const [m, setM] = useState(qs.get('m') || todayISO().slice(0, 7)), [sel, setSel] = useState<string | null>(null)
  const canPay = can(s.tenant, user, 'a:payroll')
  const rows = useMemo(() => s.drivers.map((d) => { const ps = slipOf(s, d.id, m), live = buildSlip(s, d.id, m); return { d, ps, live, bank: payBank(s, d.id), pend: banksOf(s, d.id).some((b) => b.status === 'cho') } }), [s, m])
  type R = typeof rows[number]
  const net = (r: R) => r.ps?.net ?? r.live.net
  const cnt = (st: Payslip['status']) => rows.filter((r) => r.ps?.status === st).length
  const confirmed = rows.filter((r) => r.ps?.status === 'xac-nhan').map((r) => r.ps!)
  const wds = s.advances.filter((a) => a.kind !== 'chi-phi' && (a.deductMonth === m || a.status === 'cho' || a.status === 'duyet'))
  const audit = s.audit.filter((a) => ['payslips', 'payPaid', 'payItems', 'advances', 'bankAccounts'].includes(a.coll)).sort((a, b) => b.at - a.at).slice(0, 40)
  const cur = sel ? rows.find((r) => r.d.id === sel) : undefined
  const xlsx = () => exportXlsx(`Bang-luong_${m}`, [
    { name: `Lương T${m.slice(5)}`, widths: [24, 18, 18, 22, 10, 12, 14, 14, 14, 22, 12, 60], rows: [['Lái xe', 'Ngân hàng', 'Số TK', 'Chủ TK', 'Chuyến', 'Ngày công', 'Thu nhập', 'Khấu trừ', 'Thực lĩnh', 'Trạng thái phiếu', 'Đã trả', 'Mã VietQR (EMVCo – dán vào app ngân hàng hỗ trợ)'],
      ...rows.map((r) => { const b = r.ps ?? r.live; return [r.d.name, r.bank ? bankName(r.bank.bin) : 'Chưa xác minh', r.bank?.account ?? '', r.bank?.holder ?? '', buildSlip(s, r.d.id, m).kpi[0].value, buildSlip(s, r.d.id, m).kpi[1].value, b.gross, b.deduct, b.net, r.ps ? PS_ST[r.ps.status].label : 'Chưa gửi', r.ps?.status === 'da-tra' ? 'Đã trả' : '', qrPayload(s, r.d.id, b.net, `Luong T${+m.slice(5)} ${r.d.name}`) ?? ''] }),
      ['Cộng', '', '', '', '', '', rows.reduce((a, r) => a + (r.ps ?? r.live).gross, 0), rows.reduce((a, r) => a + (r.ps ?? r.live).deduct, 0), rows.reduce((a, r) => a + net(r), 0)]] },
    { name: 'KPI', rows: [['Lái xe', ...rows[0]?.live.kpi.map((k) => k.label) ?? []], ...rows.map((r) => [r.d.name, ...(r.ps ?? r.live).kpi.map((k) => k.value)])] },
    { name: 'Yêu cầu chi tiền', rows: [['Số', 'Ngày', 'Người gửi', 'Loại', 'Số tiền', 'Lý do', 'Trạng thái', 'Trừ lương tháng', 'Mã VietQR'], ...wds.map((a) => [a.code, viDate(a.date), s.drivers.find((d) => d.id === a.driverId)?.name ?? '', ADV_KIND[a.kind], a.amount, a.purpose, ADV_STATUS[a.status].label, a.deductMonth ?? '', a.status === 'duyet' ? qrPayload(s, a.driverId, a.amount, `Ung luong ${a.code}`) ?? '' : ''])] },
  ])
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5 mt-3">
        <Kpi icon={CircleDollarSign} color="#1d6ff2" label="Tổng thực lĩnh" value={num(rows.reduce((a, r) => a + net(r), 0))} sub={`${rows.length} lái xe`} />
        <Kpi icon={Send} color="#0891b2" label="Đã gửi phiếu" value={`${rows.filter((r) => r.ps).length}/${rows.length}`} sub="chờ lái xe xác nhận" />
        <Kpi icon={BadgeCheck} color="#16a34a" label="Lái xe đã xác nhận" value={cnt('xac-nhan')} />
        <Kpi icon={MessageSquareWarning} color="#dc2626" label="Khiếu nại" value={cnt('khieu-nai')} />
        <Kpi icon={Lock} color="#7c3aed" label="Đã duyệt & khoá" value={cnt('khoa') + cnt('da-tra')} sub={`${cnt('da-tra')} đã trả`} />
        <Kpi icon={Wallet} color="#ea580c" label="Yêu cầu chi tiền chờ" value={wds.filter((a) => a.status === 'cho' || a.status === 'duyet').length} sub="xem tab Yêu cầu chi tiền" />
      </div>
      <Toolbar><Field label="Kỳ lương (tháng)"><input type="month" className="input !w-[170px]" value={m} onChange={(e) => e.target.value && setM(e.target.value)} /></Field>
        {canPay && <HoldButton label="Giữ để gửi phiếu lương" className="btn-primary btn-md" onConfirm={() => { const n = sendSlips(s, m, user.name); toast(n ? `Đã gửi ${n} phiếu lương cho lái xe` : 'Không có phiếu nào cần gửi (đã khoá hoặc chưa có số liệu)') }}><Send className="w-4 h-4" />Gửi phiếu lương</HoldButton>}
        {canPay && confirmed.length > 0 && <HoldButton label="Giữ để duyệt & khoá" className="btn-ghost btn-md" onConfirm={() => { lockSlips(s, confirmed, user.name); toast(`Đã duyệt & khoá ${confirmed.length} phiếu`) }}><Lock className="w-4 h-4" />Duyệt & khoá {confirmed.length} phiếu đã xác nhận</HoldButton>}
        {canPay && onPayItem && <button type="button" className="btn-ghost btn-md" onClick={onPayItem}>Thưởng / phạt / phụ cấp</button>}
        <div className="ml-auto"><ExportBtn onClick={xlsx} /></div></Toolbar>
      <DataTable rows={rows} foot onRow={(r) => setSel(r.d.id)} empty="Chưa có lái xe" cols={[
        { h: 'Lái xe', r: (r) => <b>{r.d.name}</b>, f: 'Cộng' },
        { h: 'Tài khoản nhận lương', r: (r) => r.bank ? <span>{bankName(r.bank.bin)} · {maskAcc(r.bank.account)}</span> : <span className={`pill ${r.pend ? 'pill-warn' : 'pill-mute'}`}>{r.pend ? 'Chờ xác minh' : 'Chưa có'}</span> },
        { h: 'Chuyến', num: true, r: (r) => (r.ps ?? r.live).kpi[0].value },
        { h: 'Điểm AT', num: true, r: (r) => (r.ps ?? r.live).kpi[3].value },
        { h: 'Thu nhập', num: true, r: (r) => num((r.ps ?? r.live).gross), f: num(rows.reduce((a, r) => a + (r.ps ?? r.live).gross, 0)) },
        { h: 'Khấu trừ', num: true, r: (r) => num((r.ps ?? r.live).deduct), f: num(rows.reduce((a, r) => a + (r.ps ?? r.live).deduct, 0)) },
        { h: 'Thực lĩnh', num: true, r: (r) => <b className="text-primary">{num(net(r))}</b>, f: num(rows.reduce((a, r) => a + net(r), 0)) },
        { h: 'Phiếu lương', r: (r) => r.ps ? <span className="inline-flex gap-1 items-center"><span className={`pill ${PS_ST[r.ps.status].cls}`}>{PS_ST[r.ps.status].label}</span>{r.ps.status !== 'khoa' && r.ps.status !== 'da-tra' && r.ps.net !== r.live.net && <span className="pill pill-warn">Số liệu đã đổi</span>}</span> : <span className="pill pill-mute">Chưa gửi</span> },
      ]} />
      <PayrollSheet r={cur} m={m} onClose={() => setSel(null)} />
      <div className="card p-3"><b className="text-[14px] text-ink">Nhật ký thao tác lương & rút tiền</b><p className="text-[12px] text-muted">Do máy chủ ghi lại: ai, lúc nào, làm gì. Không ai sửa được.</p>
        {audit.length ? <ul className="mt-2 divide-y divide-line/70 text-[13px]">{audit.map((a) => <li key={a.id} className="py-1.5 flex gap-2"><span className="text-muted shrink-0 w-[92px] tabular-nums">{fmtT(a.at)}</span><b className="shrink-0">{a.userName}</b><span className="min-w-0">{a.action} · {a.summary}</span></li>)}</ul> : <p className="text-muted text-[13px] mt-2">Chưa có thao tác nào được ghi (nhật ký xuất hiện sau khi đồng bộ với máy chủ).</p>}
      </div>
    </div>
  )
}

function PayrollSheet({ r, m, onClose }: { r?: { d: { id: string; name: string }; ps?: Payslip; live: ReturnType<typeof buildSlip> }; m: string; onClose: () => void }) {
  const { s, user } = useOwnerCtx(), canPay = can(s.tenant, user, 'a:payroll'), [reply, setReply] = useState(''), [fund, setFund] = useState('')
  if (!r) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>
  const ps = slipOf(s, r.d.id, m), b = ps ?? r.live, bank = payBank(s, r.d.id), f = fund || s.funds.find((x) => x.kind === 'bank')?.id || s.funds[0]?.id || ''
  return (
    <Sheet open onClose={onClose} title={`Phiếu lương ${r.d.name} · T${m.slice(5)}/${m.slice(0, 4)}`}>
      <div className="space-y-3 text-[13.5px]">
        <div className="flex flex-wrap gap-2 items-center">{ps ? <span className={`pill ${PS_ST[ps.status].cls}`}>{PS_ST[ps.status].label}</span> : <span className="pill pill-mute">Chưa gửi – số liệu tạm tính</span>}{ps && <span className="text-muted">Gửi {fmtT(ps.sentAt)} (lần {ps.version}){ps.confirmedAt ? ` · xác nhận ${fmtT(ps.confirmedAt)}` : ''}{ps.lockedAt ? ` · khoá ${fmtT(ps.lockedAt)} bởi ${ps.lockedBy}` : ''}</span>}</div>
        <SlipBody p={b} />
        {ps?.complaint && <div className="card p-3 border-l-4" style={{ borderLeftColor: '#dc2626' }}><b className="block text-[var(--bad)]">Khiếu nại của lái xe ({fmtT(ps.complainedAt)})</b>{ps.complaint}{ps.reply && <p className="mt-1 text-muted">Đã trả lời: {ps.reply}</p>}</div>}
        {canPay && ps?.status === 'khieu-nai' && <div className="space-y-2"><Field label="Trả lời lái xe"><textarea className="input min-h-[70px]" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="VD: Đã bổ sung 1 chuyến còn thiếu, gửi lại phiếu." /></Field>
          <div className="flex gap-2"><button type="button" className="btn-primary btn-md flex-1" onClick={() => { if (reply.trim().length < 3) return toast('Nhập nội dung trả lời', 'err'); replySlip(s, ps, reply, user.name, true); setReply(''); toast('Đã trả lời & gửi lại phiếu') }}>Trả lời & gửi lại phiếu</button><button type="button" className="btn-ghost btn-md" onClick={() => { if (reply.trim().length < 3) return toast('Nhập nội dung trả lời', 'err'); replySlip(s, ps, reply, user.name, false); setReply(''); toast('Đã trả lời') }}>Chỉ trả lời</button></div></div>}
        {canPay && (!ps || ps.status === 'gui' || ps.status === 'xac-nhan') && <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost btn-md" onClick={() => { const n = sendSlips(s, m, user.name, [r.d.id]); toast(n ? 'Đã gửi phiếu lương' : 'Chưa có số liệu để gửi') }}><Send className="w-4 h-4" />{ps ? 'Gửi lại (cập nhật số liệu)' : 'Gửi phiếu cho lái xe'}</button>
          {ps && <HoldButton label="Giữ để duyệt & khoá" className="btn-primary btn-md" onConfirm={() => { lockSlips(s, [ps], user.name); toast('Đã duyệt & khoá phiếu lương') }}><Lock className="w-4 h-4" />Duyệt & khoá{ps.status === 'gui' ? ' (lái xe chưa xác nhận)' : ''}</HoldButton>}</div>}
        {ps?.status === 'khoa' && <div className="space-y-2">
          {bank ? <VietQR bin={bank.bin} account={bank.account} holder={bank.holder} amount={ps.net} note={`Luong T${+m.slice(5)} ${r.d.name}`} /> : <p className="pill pill-warn">Chưa có tài khoản ngân hàng đã xác minh – vào Lái xe › {r.d.name} › Tài khoản ngân hàng để xác minh.</p>}
          {canPay && <div className="flex flex-wrap gap-2 items-end"><Field label="Ghi phiếu chi vào quỹ (tuỳ chọn)"><select className="input" value={f} onChange={(e) => setFund(e.target.value)}><option value="">Không lập phiếu chi</option>{s.funds.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
            <HoldButton label="Giữ để xác nhận đã chuyển" className="btn-primary btn-md" onConfirm={() => { paySlip(s, ps, user.name, bank ? 'vietqr' : 'cash', fund === '' && !s.funds.length ? undefined : f || undefined); toast('Đã ghi nhận trả lương, đã báo lái xe') }}>Đã chuyển {num(ps.net)}đ</HoldButton></div>}
        </div>}
        <div className="text-[12.5px] text-muted">Tài khoản: {banksOf(s, r.d.id).map((x) => `${bankName(x.bin)} ${maskAcc(x.account)} (${BANK_ST[x.status].label})`).join(' · ') || 'chưa khai báo'}</div>
        <PrintBtn kind="phieu-luong" id={r.d.id} q={`m=${m}`} label="In phiếu lương" />
      </div>
    </Sheet>
  )
}

/** Nội dung phiếu lương: các khoản + KPI (dùng chung cho CMS và app lái xe). */
export function SlipBody({ p }: { p: { lines: Payslip['lines']; kpi: Payslip['kpi']; gross: number; deduct: number; net: number } }) {
  const tone = (t?: string) => t === 'ok' ? 'var(--ok)' : t === 'warn' ? '#d97706' : t === 'bad' ? 'var(--bad)' : undefined
  return <div className="space-y-2">
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{p.kpi.map((k) => <div key={k.label} className="card p-2.5"><div className="text-[11.5px] text-muted">{k.label}</div><div className="text-[18px] font-bold" style={{ color: tone(k.tone) }}>{k.value}</div>{k.note && <div className="text-[11.5px] text-muted">{k.note}</div>}</div>)}</div>
    <table className="tbl"><tbody>{p.lines.map((l) => <tr key={l.label}><td>{l.label}</td><td className="num">{l.sign < 0 && l.amount ? '−' : ''}{num(l.amount)}</td></tr>)}
      <tr><td>Tổng thu nhập</td><td className="num">{num(p.gross)}</td></tr><tr><td>Tổng khấu trừ</td><td className="num">−{num(p.deduct)}</td></tr><tr className="hl"><td><b>THỰC LĨNH</b></td><td className="num"><b>{num(p.net)}</b></td></tr></tbody></table>
  </div>
}
