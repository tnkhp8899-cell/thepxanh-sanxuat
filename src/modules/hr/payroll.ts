// PMQL-3: tài khoản ngân hàng, rút tiền / ứng lương, phiếu lương gửi lái xe (KPI), bảng lương duyệt + khoá + VietQR + Excel.
// Quyền thật được kiểm tra ở máy chủ (server/api.js); ở đây chỉ là nghiệp vụ phía máy.
import type { Scoped } from '../../core/store'
import { update } from '../../core/store'
import type { Advance, BankAccount, Payslip, PayslipKpi, PayslipLine, Role } from '../../core/types'
import { num, todayISO, uid, vnd } from '../../core/format'
import { notify } from '../../core/notify'
import { payslip } from '../finance/calc'
import { createVoucher } from '../finance/service'
import { ascii, bankName, vietqr } from '../../core/vietqr'
import { scoreDriver } from '../drive/score'
import { driveMs, onTimePct } from '../hubs/lib'

export const maskAcc = (a?: string) => { const x = String(a ?? '').replace(/\s/g, ''); return x.length > 4 ? `•••${x.slice(-4)}` : x || '—' }
export const BANK_ST: Record<BankAccount['status'], { label: string; cls: string }> = { cho: { label: 'Chờ xác minh', cls: 'pill-warn' }, 'xac-minh': { label: 'Đã xác minh', cls: 'pill-ok' }, 'tu-choi': { label: 'Bị từ chối', cls: 'pill-bad' } }
export const PS_ST: Record<Payslip['status'], { label: string; cls: string }> = { gui: { label: 'Đã gửi – chờ xác nhận', cls: 'pill-info' }, 'xac-nhan': { label: 'Lái xe đã xác nhận', cls: 'pill-ok' }, 'khieu-nai': { label: 'Có khiếu nại', cls: 'pill-bad' }, khoa: { label: 'Đã duyệt & khoá', cls: 'pill-ok' }, 'da-tra': { label: 'Đã trả', cls: 'pill-ok' } }
const toStaff = (s: Scoped, title: string, body: string, level: 'khan' | 'cao' | 'thuong', to: string, roles: Role[] = ['owner', 'accountant']) =>
  roles.forEach((role, i) => notify({ tenantId: s.tenant.id, role, level, title, body, to }, { local: i === 0 }))
const drvName = (s: Scoped, id: string) => s.drivers.find((d) => d.id === id)?.name ?? ''
const touch = { updatedAt: 0, synced: false }

/* ---------------- Tài khoản ngân hàng ---------------- */
export const banksOf = (s: Scoped, driverId: string) => s.bankAccounts.filter((b) => b.driverId === driverId).sort((a, b) => Number(!!b.primary) - Number(!!a.primary) || b.addedAt - a.addedAt)
/** Tài khoản dùng để trả lương: đã xác minh, ưu tiên tài khoản chính. */
export const payBank = (s: Scoped, driverId: string) => banksOf(s, driverId).find((b) => b.status === 'xac-minh')
export function saveBank(s: Scoped, driverId: string, p: { bin: string; account: string; holder: string; primary?: boolean }, by: string, opts: { id?: string; verify?: boolean; fromDriver?: boolean } = {}) {
  const account = p.account.replace(/\s/g, ''), holder = p.holder.trim().toUpperCase()
  if (!/^[0-9A-Za-z]{4,19}$/.test(account)) throw new Error('Số tài khoản phải 4–19 ký tự chữ/số')
  if (!p.bin) throw new Error('Chọn ngân hàng'); if (holder.length < 3) throw new Error('Nhập tên chủ tài khoản')
  const now = Date.now(), id = opts.id ?? uid('bk')
  update((d) => {
    const mine = d.bankAccounts.filter((b) => b.driverId === driverId)
    const primary = p.primary || !mine.some((b) => b.id !== id && b.primary)
    if (primary) for (const b of mine) if (b.id !== id && b.primary) Object.assign(b, { primary: false, updatedAt: now, synced: false })
    const cur = d.bankAccounts.find((b) => b.id === id)
    const same = cur && cur.bin === p.bin && cur.account === account && cur.holder === holder
    const base = { bin: p.bin, account, holder, primary, updatedAt: now, synced: false }
    const st = opts.verify ? { status: 'xac-minh' as const, verifiedBy: by, verifiedAt: now } : same ? {} : { status: 'cho' as const, verifiedBy: undefined, verifiedAt: undefined }
    if (cur) Object.assign(cur, base, st)
    else d.bankAccounts.push({ id, tenantId: s.tenant.id, driverId, addedBy: by, addedAt: now, status: 'cho', ...base, ...st } as BankAccount)
  })
  if (opts.fromDriver) toStaff(s, `${drvName(s, driverId)} khai tài khoản nhận lương`, `${bankName(p.bin)} · ${maskAcc(account)} · cần xác minh`, 'thuong', `/owner/lai-xe/chi-tiet/${driverId}?tab=ngan-hang`)
  return id
}
export function verifyBank(s: Scoped, b: BankAccount, ok: boolean, by: string, note = '') {
  update((d) => { const x = d.bankAccounts.find((y) => y.id === b.id); if (x) Object.assign(x, { status: ok ? 'xac-minh' : 'tu-choi', verifiedBy: by, verifiedAt: Date.now(), note: note || undefined, updatedAt: Date.now(), synced: false }) })
  notify({ tenantId: s.tenant.id, driverId: b.driverId, level: 'thuong', title: ok ? 'Tài khoản nhận lương đã được xác minh' : 'Tài khoản nhận lương bị từ chối', body: `${bankName(b.bin)} · ${maskAcc(b.account)}${note ? ' · ' + note : ''}`, to: '/driver/ngan-hang' }, { local: false })
}
export const removeBank = (id: string) => update((d) => { d.bankAccounts = d.bankAccounts.filter((b) => b.id !== id) })

/* ---------------- Rút tiền / ứng lương (kind 'ung-luong') ---------------- */
export const WD_LABEL = 'Rút tiền / ứng lương'
/** Duyệt: Chờ duyệt → Đã duyệt (ghi khoản trừ vào phiếu lương tháng). Chưa chi tiền. */
export function approveWithdraw(s: Scoped, a: Advance, by: string, amount = a.amount) {
  const t = todayISO(), month = a.deductMonth ?? t.slice(0, 7)
  update((db) => {
    const x = db.advances.find((y) => y.id === a.id); if (x) Object.assign(x, { status: 'duyet', amount, decidedAt: Date.now(), decidedBy: by, deductMonth: month, updatedAt: Date.now(), synced: false })
    if (!db.payItems.some((i) => i.ref === 'adv:' + a.id)) db.payItems.push({ id: uid('pi'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, driverId: a.driverId, month, date: t, type: 'tam_ung', amount, note: `${WD_LABEL} ${a.code}`, ref: 'adv:' + a.id, createdBy: by })
  })
  notify({ tenantId: s.tenant.id, driverId: a.driverId, level: 'cao', title: `Đã duyệt ${WD_LABEL.toLowerCase()} ${vnd(amount)}`, body: `Sẽ trừ vào lương tháng ${+month.slice(5)}. Kế toán sẽ chi trong ngày.`, to: '/driver/tam-ung' }, { local: false })
}
const CAT: Record<Advance['kind'], string> = { 'chi-phi': 'Tạm ứng lái xe', 'ung-luong': 'Ứng lương', 'hoan-chi': 'Khác', luong: 'Lương lái xe' }
/** Đã chi (từ Chờ duyệt hoặc Đã duyệt): lập phiếu chi sổ quỹ, tiền mặt hoặc chuyển khoản VietQR. Ứng tiền → trừ lương; Thanh toán lương → đánh dấu phiếu lương đã trả. */
export function payWithdraw(s: Scoped, a: Advance, by: string, fundId: string, method: 'vietqr' | 'cash') {
  if (a.kind === 'ung-luong' && a.status === 'cho') approveWithdraw(s, a, by)
  const t = todayISO(), bank = payBank(s, a.driverId), now = Date.now()
  const v = createVoucher(s, { kind: 'chi', date: t, fundId, amount: a.amount, category: CAT[a.kind], partyType: 'driver', partyId: a.driverId, partyName: drvName(s, a.driverId), reason: `${a.code} ${a.kind === 'hoan-chi' ? 'Hoàn chi mua đồ' : a.kind === 'luong' ? `Lương T${+(a.deductMonth ?? t).slice(5, 7)}` : `${WD_LABEL} (trừ lương T${+(a.deductMonth ?? t).slice(5, 7)})`}: ${a.purpose}${method === 'vietqr' && bank ? ` · CK ${bankName(bank.bin)} ${maskAcc(bank.account)}` : ''}`, advanceId: a.id })
  update((db) => {
    const x = db.advances.find((y) => y.id === a.id); if (x) Object.assign(x, { status: 'da_chi', decidedBy: x.decidedBy ?? by, decidedAt: x.decidedAt ?? now, paidDate: t, paidAt: now, paidBy: by, voucherId: v.id, payMethod: method, bankId: bank?.id, updatedAt: now, synced: false })
    if (a.kind === 'luong') {
      const m = a.deductMonth ?? t.slice(0, 7), ps = db.payslips.find((p) => p.driverId === a.driverId && p.month === m)
      if (ps && (ps.status === 'khoa')) Object.assign(ps, { status: 'da-tra', paidAt: now, updatedAt: now, synced: false })
      if (!db.payPaid.some((p) => p.driverId === a.driverId && p.month === m)) db.payPaid.push({ id: uid('pp'), tenantId: s.tenant.id, updatedAt: now, synced: false, driverId: a.driverId, month: m, amount: a.amount, method: method === 'vietqr' ? 'vietqr' : 'cash', paidAt: new Date(now).toISOString(), paidBy: by })
    }
  })
  notify({ tenantId: s.tenant.id, driverId: a.driverId, level: 'cao', title: `Đã chi ${vnd(a.amount)} – ${a.code}`, body: method === 'vietqr' ? `Đã chuyển khoản${bank ? ` vào ${bankName(bank.bin)} ${maskAcc(bank.account)}` : ''} – kiểm tra tài khoản.` : 'Nhận tiền mặt tại quỹ.', to: '/driver/tam-ung' }, { local: false })
  return v
}
/** Ảnh VietQR từ img.vietqr.io (ngân hàng + số TK + số tiền + nội dung) để chủ quét chuyển nhanh. */
export function vietqrImg(bin: string, account: string, amount: number, memo: string, holder?: string) {
  const q = new URLSearchParams({ amount: String(Math.round(amount)), addInfo: ascii(memo).slice(0, 50) }); if (holder) q.set('accountName', holder)
  return `https://img.vietqr.io/image/${bin}-${account}-compact2.png?${q}`
}

/* ---------------- Phiếu lương gửi lái xe (KPI) ---------------- */
export function buildSlip(s: Scoped, driverId: string, month: string) {
  const p = payslip(s, driverId, month), [y, m] = month.split('-').map(Number), sp = { from: `${month}-01`, to: `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}` }
  const sc = scoreDriver(s, driverId, month), ot = onTimePct(s, sp, { driverId }), hrs = driveMs(s, sp, driverId) / 3.6e6
  const lines: PayslipLine[] = [
    { label: `Lương chuyến (${p.trips.length} chuyến)`, amount: p.tripPay, sign: 1 }, { label: 'Lương / phụ cấp cố định (cài đặt lái xe)', amount: p.fixed, sign: 1 }, { label: 'Phụ cấp / tăng ca', amount: p.allowance, sign: 1 }, { label: 'Thưởng (gồm thưởng lái an toàn)', amount: p.bonus, sign: 1 },
    { label: 'Phạt', amount: p.penalty, sign: -1 }, { label: 'Rút tiền / ứng lương trong tháng', amount: p.advance, sign: -1 }, { label: 'BHXH, BHYT, BHTN (10,5%)', amount: p.ins, sign: -1 },
  ]
  const kpi: PayslipKpi[] = [
    { label: 'Chuyến hoàn thành', value: num(p.trips.length), note: `${num(p.km)} km · ${num(p.tons)} tấn` },
    { label: 'Ngày chạy xe', value: `${p.days} ngày`, note: 'Tự ghi khi nhận chuyến / bắt đầu lái' },
    { label: 'Đúng giờ giao hàng', value: p.trips.length ? `${Math.round(ot)}%` : '—', tone: !p.trips.length ? undefined : ot >= 90 ? 'ok' : ot >= 75 ? 'warn' : 'bad' },
    { label: 'Điểm lái an toàn', value: sc.score == null ? '—' : `${sc.score}/100`, note: sc.bonus ? `Bậc thưởng ${vnd(sc.bonus)}` : undefined, tone: sc.score == null ? undefined : sc.score >= 80 ? 'ok' : sc.score >= 65 ? 'warn' : 'bad' },
    { label: 'Giờ lái', value: `${Math.round(hrs)} giờ` },
  ]
  const gross = lines.filter((l) => l.sign > 0).reduce((a, l) => a + l.amount, 0), deduct = lines.filter((l) => l.sign < 0).reduce((a, l) => a + l.amount, 0)
  return { lines, kpi, gross, deduct, net: gross - deduct }
}
export const slipOf = (s: Scoped, driverId: string, month: string) => s.payslips.find((x) => x.driverId === driverId && x.month === month)
/** Gửi (hoặc gửi lại khi chưa khoá) phiếu lương cho lái xe. Trả về số phiếu đã gửi. */
export function sendSlips(s: Scoped, month: string, by: string, driverIds = s.drivers.map((d) => d.id)) {
  let n = 0; const now = Date.now(), sent: string[] = []
  update((d) => {
    for (const id of driverIds) {
      const cur = d.payslips.find((x) => x.driverId === id && x.month === month)
      if (cur && (cur.status === 'khoa' || cur.status === 'da-tra')) continue
      const b = buildSlip(s, id, month)
      if (!cur && b.gross === 0 && b.deduct === 0) continue
      if (cur) Object.assign(cur, b, { status: 'gui', version: (cur.version ?? 1) + 1, sentAt: now, sentBy: by, confirmedAt: undefined, updatedAt: now, synced: false })
      else d.payslips.push({ id: uid('ps'), tenantId: s.tenant.id, driverId: id, month, ...b, status: 'gui', version: 1, sentAt: now, sentBy: by, ...touch, updatedAt: now })
      n++; sent.push(id)
    }
  })
  for (const id of sent) { const b = buildSlip(s, id, month); notify({ tenantId: s.tenant.id, driverId: id, level: 'cao', title: `Phiếu lương tháng ${+month.slice(5)}: thực lĩnh ${vnd(b.net)}`, body: 'Xem chi tiết KPI và bấm Xác nhận, hoặc gửi khiếu nại nếu chưa đúng.', to: `/driver/luong?m=${month}` }, { local: false }) }
  return n
}
const patchSlip = (id: string, p: Partial<Payslip>) => update((d) => { const x = d.payslips.find((y) => y.id === id); if (x) Object.assign(x, p, { updatedAt: Date.now(), synced: false }) })
export function confirmSlip(s: Scoped, ps: Payslip) {
  patchSlip(ps.id, { status: 'xac-nhan', confirmedAt: Date.now() })
  toStaff(s, `${drvName(s, ps.driverId)} đã xác nhận phiếu lương T${+ps.month.slice(5)}`, `Thực lĩnh ${vnd(ps.net)}`, 'thuong', `/owner/lai-xe/luong?m=${ps.month}`)
}
export function complainSlip(s: Scoped, ps: Payslip, text: string) {
  patchSlip(ps.id, { status: 'khieu-nai', complaint: text.trim(), complainedAt: Date.now() })
  toStaff(s, `${drvName(s, ps.driverId)} khiếu nại phiếu lương T${+ps.month.slice(5)}`, text.trim(), 'cao', `/owner/lai-xe/luong?m=${ps.month}`)
}
export function replySlip(s: Scoped, ps: Payslip, text: string, by: string, resend: boolean) {
  patchSlip(ps.id, { reply: text.trim(), repliedAt: Date.now() })
  if (resend) sendSlips(s, ps.month, by, [ps.driverId])
  notify({ tenantId: s.tenant.id, driverId: ps.driverId, level: 'cao', title: `Trả lời khiếu nại lương T${+ps.month.slice(5)}`, body: text.trim(), to: `/driver/luong?m=${ps.month}` }, { local: false })
}
export function lockSlips(s: Scoped, list: Payslip[], by: string) {
  const now = Date.now()
  update((d) => { for (const p of list) { const x = d.payslips.find((y) => y.id === p.id); if (x && (x.status === 'xac-nhan' || x.status === 'gui')) Object.assign(x, { status: 'khoa', lockedAt: now, lockedBy: by, updatedAt: now, synced: false }) } })
  for (const p of list) notify({ tenantId: s.tenant.id, driverId: p.driverId, level: 'thuong', title: `Lương tháng ${+p.month.slice(5)} đã được duyệt`, body: `Thực lĩnh ${vnd(p.net)} – chờ chuyển khoản.`, to: `/driver/luong?m=${p.month}` }, { local: false })
}
export function paySlip(s: Scoped, ps: Payslip, by: string, method: 'vietqr' | 'cash' | 'bank', fundId?: string) {
  const now = Date.now()
  if (fundId) createVoucher(s, { kind: 'chi', date: todayISO(), fundId, amount: ps.net, category: 'Lương lái xe', partyType: 'driver', partyId: ps.driverId, partyName: drvName(s, ps.driverId), reason: `Lương tháng ${+ps.month.slice(5)}/${ps.month.slice(0, 4)}` })
  update((d) => {
    const x = d.payslips.find((y) => y.id === ps.id); if (x) Object.assign(x, { status: 'da-tra', paidAt: now, updatedAt: now, synced: false })
    if (!d.payPaid.some((p) => p.driverId === ps.driverId && p.month === ps.month)) d.payPaid.push({ id: uid('pp'), tenantId: s.tenant.id, updatedAt: now, synced: false, driverId: ps.driverId, month: ps.month, amount: ps.net, method, paidAt: new Date(now).toISOString(), paidBy: by })
  })
  notify({ tenantId: s.tenant.id, driverId: ps.driverId, level: 'cao', title: `Đã chuyển lương tháng ${+ps.month.slice(5)}`, body: `${vnd(ps.net)} – kiểm tra tài khoản ngân hàng`, to: `/driver/luong?m=${ps.month}` }, { local: false })
}
/** Chuỗi mã VietQR (EMVCo) để dán vào Excel / app ngân hàng hỗ trợ; null nếu chưa có tài khoản đã xác minh. */
export function qrPayload(s: Scoped, driverId: string, amount: number, note: string) {
  const b = payBank(s, driverId); if (!b || amount <= 0) return null
  try { return vietqr({ bin: b.bin, account: b.account, amount, note }) } catch { return null }
}
