// Yêu cầu chi tiền của nhân viên (ứng tiền, mua đồ / hoàn chi, thanh toán lương): dòng thời gian trạng thái (cả 2 phía), ảnh VietQR để chủ quét trả nhanh, nút Đã chi / Từ chối.
import { useState } from 'react'
import { CheckCircle2, Circle, Clock, XCircle } from 'lucide-react'
import type { Scoped } from '../../core/store'
import type { Advance } from '../../core/types'
import { num, viDate } from '../../core/format'
import { bankName } from '../../core/vietqr'
import { HoldButton, Photo, toast } from '../../ui/kit'
import { ADV_KIND, rejectAdvance } from '../finance/service'
import { approveWithdraw, maskAcc, payBank, payWithdraw, vietqrImg } from './payroll'
import { VietQR } from './Payslip'

const hm = (ms?: number) => ms ? new Date(ms).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : ''
/** Dòng thời gian: Gửi → (Duyệt) → Đã chi | Từ chối | Huỷ. */
export function ReqTimeline({ a }: { a: Advance }) {
  const steps: { t: string; at?: string; who?: string; st: 'done' | 'now' | 'todo' | 'bad' }[] = [{ t: 'Gửi yêu cầu', at: a.createdAt ? hm(a.createdAt) : viDate(a.date), st: 'done' }]
  if (a.status === 'huy') steps.push({ t: 'Nhân viên đã huỷ', st: 'bad' })
  else if (a.status === 'tu_choi') steps.push({ t: `Từ chối${a.decideNote ? ': ' + a.decideNote : ''}`, at: hm(a.decidedAt), who: a.decidedBy, st: 'bad' })
  else {
    const approved = ['duyet', 'da_chi', 'da_ung', 'cho_qt', 'da_qt'].includes(a.status)
    steps.push({ t: approved ? 'Đã duyệt' : 'Chờ chủ / kế toán duyệt', at: approved ? hm(a.decidedAt) : undefined, who: approved ? a.decidedBy : undefined, st: approved ? 'done' : 'now' })
    const paid = a.status === 'da_chi' || a.status === 'da_ung' || a.status === 'cho_qt' || a.status === 'da_qt'
    steps.push({ t: paid ? `Đã chi ${num(a.amount)}đ${a.payMethod === 'vietqr' ? ' (chuyển khoản)' : a.payMethod === 'cash' ? ' (tiền mặt)' : ''}` : 'Chi tiền', at: paid ? (a.paidAt ? hm(a.paidAt) : a.paidDate ? viDate(a.paidDate) : '') : undefined, who: paid ? a.paidBy : undefined, st: paid ? 'done' : approved ? 'now' : 'todo' })
    if (a.kind === 'ung-luong' && paid) steps.push({ t: `Trừ vào lương tháng ${+(a.deductMonth ?? '').slice(5)}`, st: 'done' })
  }
  const ic = { done: <CheckCircle2 className="w-4 h-4 text-[var(--ok)]" />, now: <Clock className="w-4 h-4 text-[#d97706]" />, todo: <Circle className="w-4 h-4 text-muted" />, bad: <XCircle className="w-4 h-4 text-[var(--bad)]" /> }
  return <ol className="relative border-l-2 border-line ml-2 pl-3 space-y-1.5 text-[12.5px]" aria-label="Tiến trình yêu cầu">{steps.map((x, i) => <li key={i} className="relative"><span className="absolute -left-[22px] top-0 bg-[var(--color-card,#fff)] rounded-full">{ic[x.st]}</span><b className={x.st === 'todo' ? 'text-muted font-medium' : ''}>{x.t}</b>{(x.at || x.who) && <span className="text-muted"> · {[x.at, x.who].filter(Boolean).join(' · ')}</span>}</li>)}</ol>
}
/** Ảnh VietQR (img.vietqr.io) – lỗi mạng thì tự vẽ mã trên máy. */
export function ReqQR({ s, a }: { s: Scoped; a: Advance }) {
  const b = payBank(s, a.driverId), [bad, setBad] = useState(false), memo = `${a.code} ${ADV_KIND[a.kind]}`
  if (!b) return <p className="pill pill-warn whitespace-normal">Nhân viên chưa có tài khoản ngân hàng đã xác minh – xác minh ở Lái xe › hồ sơ › Tài khoản ngân hàng, hoặc chi tiền mặt.</p>
  if (bad) return <VietQR bin={b.bin} account={b.account} holder={b.holder} amount={a.amount} note={memo} />
  return <div className="card p-3 flex flex-col sm:flex-row gap-3 items-center"><img src={vietqrImg(b.bin, b.account, a.amount, memo, b.holder)} alt={`Mã VietQR chuyển ${num(a.amount)}đ tới ${bankName(b.bin)} ${maskAcc(b.account)}`} className="w-[220px] h-auto rounded-xl bg-white" onError={() => setBad(true)} />
    <div className="text-[13px] space-y-0.5"><b className="block text-[14px]">Quét bằng app ngân hàng để chuyển</b><span className="block">{bankName(b.bin)} · {maskAcc(b.account)}</span><span className="block">Chủ TK: <b>{b.holder}</b></span><span className="block">Số tiền: <b className="text-primary">{num(a.amount)}đ</b></span><span className="block">Nội dung: <b>{memo}</b></span><span className="block text-muted text-[11.5px]">Ảnh mã từ img.vietqr.io</span></div></div>
}
/** Bảng xử lý cho chủ / kế toán. */
export function OwnerReqPanel({ s, a, by, canAct, onDone }: { s: Scoped; a: Advance; by: string; canAct: boolean; onDone: () => void }) {
  const bank = payBank(s, a.driverId), [m, setM] = useState<'vietqr' | 'cash'>(bank ? 'vietqr' : 'cash'), [fund, setFund] = useState(''), [note, setNote] = useState('')
  const f = fund || (m === 'vietqr' ? s.funds.find((x) => x.kind === 'bank')?.id : s.funds.find((x) => x.kind === 'cash')?.id) || s.funds[0]?.id || ''
  const open = a.status === 'cho' || a.status === 'duyet'
  return <div className="space-y-3">
    <div className="card p-3 text-[13.5px]"><div className="flex flex-wrap gap-x-4 gap-y-1"><span>Loại: <b>{ADV_KIND[a.kind]}</b></span><span>Số tiền: <b className="text-primary text-[16px]">{num(a.amount)}đ</b></span>{a.kind === 'luong' && a.deductMonth && <span>Lương tháng <b>{+a.deductMonth.slice(5)}/{a.deductMonth.slice(0, 4)}</b></span>}</div><p className="mt-1">Lý do: {a.purpose}</p></div>
    {!!a.receiptPhotoIds?.length && <div><b className="text-[13px]">Ảnh hoá đơn ({a.receiptPhotoIds.length})</b><div className="grid grid-cols-3 gap-2 mt-1">{a.receiptPhotoIds.map((p) => <Photo key={p} id={p} className="w-full aspect-[4/3] rounded-lg" alt="Hoá đơn" />)}</div></div>}
    <ReqTimeline a={a} />
    {open && m === 'vietqr' && <ReqQR s={s} a={a} />}
    {canAct && open && <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2"><label className="field">Hình thức<select className="input" value={m} onChange={(e) => setM(e.target.value as 'vietqr' | 'cash')}><option value="vietqr">Chuyển khoản VietQR</option><option value="cash">Tiền mặt</option></select></label>
        <label className="field">Chi từ quỹ<select className="input" value={f} onChange={(e) => setFund(e.target.value)}>{s.funds.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div>
      <div className="flex flex-wrap gap-2">
        <HoldButton label="Giữ để xác nhận đã chi" className="btn-primary btn-md flex-1" onConfirm={() => { if (!f) { toast('Chưa có quỹ để ghi phiếu chi', 'err'); return } const v = payWithdraw(s, a, by, f, m === 'vietqr' && bank ? 'vietqr' : 'cash'); toast(`Đã chi, lập ${v.code} – đã báo nhân viên`); onDone() }}>Đã chi {num(a.amount)}đ</HoldButton>
        {a.kind === 'ung-luong' && a.status === 'cho' && <button type="button" className="btn-ghost btn-md" onClick={() => { approveWithdraw(s, a, by); toast('Đã duyệt – chờ chi'); onDone() }}>Chỉ duyệt (chi sau)</button>}
        <HoldButton label="Giữ để từ chối" className="btn-ghost btn-md text-[var(--bad)]" onConfirm={() => { rejectAdvance(s, a, by, note); toast('Đã từ chối – đã báo nhân viên'); onDone() }}>Từ chối</HoldButton>
      </div>
      <label className="field">Lý do (nếu từ chối)<input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></label>
    </div>}
  </div>
}
