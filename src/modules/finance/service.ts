// Nghiệp vụ quỹ & tạm ứng: lập phiếu thu/chi, chuyển quỹ, vòng đời tạm ứng (khớp mô hình app chấm công), kiểm kê quỹ.
import type { Scoped } from '../../core/store'
import { update } from '../../core/store'
import type { Advance, Role, Voucher } from '../../core/types'
import { addDays, todayISO, uid, vnd } from '../../core/format'
import { notify } from '../../core/notify'
import { fundBalance } from './calc'

export const CAT_THU = ['Thu tiền cước', 'Thu nợ đầu kỳ', 'Hoàn ứng', 'Thu nhập khác', 'Rút tiền mặt', 'Vay ngân hàng', 'Khác']
export const CAT_CHI = ['Chi nhiên liệu', 'Tạm ứng lái xe', 'Ứng lương', 'Lương lái xe', 'Chi sửa chữa – bảo dưỡng', 'Mua lốp', 'Nạp tiền ETC', 'Cước khoán bốc xếp', 'Bảo hiểm – đăng kiểm', 'Trả lãi vay', 'Trả nợ gốc vay', 'Chi phí quản lý', 'Khác']
export const ADV_STATUS: Record<Advance['status'], { label: string; cls: string }> = {
  cho: { label: 'Chờ duyệt', cls: 'pill-warn' }, da_ung: { label: 'Đã ứng – chờ hoá đơn', cls: 'pill-info' }, cho_qt: { label: 'Chờ quyết toán', cls: 'pill-warn' },
  da_qt: { label: 'Đã quyết toán', cls: 'pill-ok' }, duyet: { label: 'Đã duyệt – chờ chi', cls: 'pill-info' }, da_chi: { label: 'Đã chi', cls: 'pill-ok' }, tu_choi: { label: 'Từ chối', cls: 'pill-bad' }, huy: { label: 'Đã huỷ', cls: 'pill-mute' },
}
export function voucherCode(s: Scoped, kind: 'thu' | 'chi', date: string) {
  const head = `${kind === 'thu' ? 'PT' : 'PC'}${date.slice(2, 4)}${date.slice(5, 7)}-`
  const n = s.vouchers.filter((v) => v.code.startsWith(head)).map((v) => +v.code.slice(head.length) || 0)
  return head + String((n.length ? Math.max(...n) : 0) + 1).padStart(4, '0')
}
export function createVoucher(s: Scoped, p: Omit<Voucher, 'id' | 'tenantId' | 'updatedAt' | 'code'> & { code?: string }) {
  const v: Voucher = { ...p, code: p.code ?? voucherCode(s, p.kind, p.date), id: uid('vc'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false }
  update((d) => { d.vouchers.push(v) })
  if (p.kind === 'chi' && p.fundId) { const f = s.funds.find((x) => x.id === p.fundId); const b = fundBalance({ ...s, vouchers: [...s.vouchers, v] }, p.fundId); if (f?.kind === 'cash' && b < 0) notify({ tenantId: s.tenant.id, role: 'owner', level: 'khan', title: `${f.name} âm quỹ`, body: `Sau phiếu ${v.code} tồn quỹ ${vnd(b)}. Kiểm tra lại hoặc chuyển quỹ.`, to: '/owner/bao-cao/so-quy' }) }
  return v
}
export function transferFunds(s: Scoped, from: string, to: string, amount: number, date: string, note: string) {
  const tid = uid('tf'), F = s.funds.find((f) => f.id === from)!, T = s.funds.find((f) => f.id === to)!
  const chi = createVoucher(s, { kind: 'chi', date, fundId: from, amount, category: 'Chuyển quỹ', partyType: 'other', partyName: T.name, reason: note || `Chuyển sang ${T.name}`, transferId: tid })
  const thu = createVoucher({ ...s, vouchers: [...s.vouchers, chi] }, { kind: 'thu', date, fundId: to, amount, category: 'Chuyển quỹ', partyType: 'other', partyName: F.name, reason: note || `Nhận từ ${F.name}`, transferId: tid })
  return [chi, thu]
}
const toStaff = (s: Scoped, title: string, body: string, level: 'khan' | 'cao' | 'thuong', to: string, roles: Role[] = ['owner', 'accountant']) =>
  roles.forEach((role, i) => notify({ tenantId: s.tenant.id, role, level, title, body, to }, { local: i === 0 }))
const drvName = (s: Scoped, id: string) => s.drivers.find((d) => d.id === id)?.name ?? ''
const patchAdv = (id: string, p: Partial<Advance>) => update((d) => { const a = d.advances.find((x) => x.id === id); if (a) Object.assign(a, p, { updatedAt: Date.now(), synced: false }) })

export const ADV_KIND: Record<Advance['kind'], string> = { 'chi-phi': 'Tạm ứng chi phí chuyến', 'ung-luong': 'Ứng tiền (trừ lương)', 'hoan-chi': 'Mua đồ / hoàn chi', luong: 'Thanh toán lương' }
const PRE: Record<Advance['kind'], string> = { 'chi-phi': 'TU', 'ung-luong': 'UL', 'hoan-chi': 'HC', luong: 'TL' }
/** Nhân viên / lái xe gửi yêu cầu: tạm ứng chi phí (quyết toán), ứng tiền (trừ lương), mua đồ / hoàn chi (ảnh hoá đơn), thanh toán lương. Chủ nhận thông báo đầy đủ. */
export function requestAdvance(s: Scoped, driverId: string, p: Pick<Advance, 'kind' | 'amount' | 'purpose' | 'target'> & { vehicleId?: string; tripId?: string; receiptPhotoIds?: string[]; month?: string }) {
  const t = todayISO(), head = `${PRE[p.kind]}${t.slice(2, 4)}${t.slice(5, 7)}-`, { month, ...rest } = p
  const n = s.advances.filter((a) => a.code.startsWith(head)).map((a) => +a.code.slice(head.length) || 0)
  const a: Advance = { ...rest, id: uid('ad'), tenantId: s.tenant.id, updatedAt: Date.now(), synced: false, createdAt: Date.now(), code: head + String((n.length ? Math.max(...n) : 0) + 1).padStart(3, '0'), driverId, date: t, status: 'cho', deductMonth: p.kind === 'ung-luong' ? t.slice(0, 7) : p.kind === 'luong' ? month ?? t.slice(0, 7) : undefined, settleDue: p.kind === 'chi-phi' ? addDays(t, 7) : undefined }
  update((d) => { d.advances.push(a) })
  const who = drvName(s, driverId), photo = p.receiptPhotoIds?.[0]
  const roles: Role[] = p.kind === 'chi-phi' ? ['owner', 'accountant', 'dispatcher'] : ['owner', 'accountant', 'manager']
  roles.forEach((role) => notify({ tenantId: s.tenant.id, role, level: 'cao', title: `${who} gửi yêu cầu ${ADV_KIND[p.kind].toLowerCase()} ${vnd(p.amount)}`, body: `${a.code} · Lý do: ${p.purpose}${p.receiptPhotoIds?.length ? ` · ${p.receiptPhotoIds.length} ảnh hoá đơn` : ''}`, to: p.kind === 'chi-phi' ? '/owner/dieu-khien/duyet' : `/owner/lai-xe/luong?tab=ung-luong&id=${a.id}`, photoId: photo }, { local: false }))
  return a
}
export function approveAdvance(s: Scoped, a: Advance, by: string, fundId: string, amount = a.amount) {
  const t = todayISO(), d = s.drivers.find((x) => x.id === a.driverId)
  const v = createVoucher(s, { kind: 'chi', date: t, fundId, amount, category: a.kind === 'chi-phi' ? 'Tạm ứng lái xe' : 'Ứng lương', partyType: 'driver', partyId: a.driverId, partyName: d?.name ?? '', reason: a.kind === 'chi-phi' ? `Tạm ứng ${a.code}: ${a.purpose}` : `Ứng lương ${a.code} (trừ lương T${+(a.deductMonth ?? t).slice(5, 7)})`, advanceId: a.id })
  if (a.kind === 'chi-phi') patchAdv(a.id, { status: 'da_ung', amount, decidedAt: Date.now(), decidedBy: by, paidDate: t, voucherId: v.id, settleDue: addDays(t, 7) })
  else {
    patchAdv(a.id, { status: 'duyet', amount, decidedAt: Date.now(), decidedBy: by, paidDate: t, voucherId: v.id })
    update((db) => { db.payItems.push({ id: uid('pi'), tenantId: s.tenant.id, updatedAt: Date.now(), driverId: a.driverId, month: a.deductMonth ?? t.slice(0, 7), date: t, type: 'tam_ung', amount, note: `Ứng lương (đơn ${a.code})`, ref: 'adv:' + a.id, createdBy: by }) })
  }
  notify({ tenantId: s.tenant.id, driverId: a.driverId, level: 'cao', title: `Đã duyệt ${a.kind === 'chi-phi' ? 'tạm ứng' : 'ứng lương'} ${vnd(amount)}`, body: a.kind === 'chi-phi' ? `Phiếu chi ${v.code}. Nộp hoá đơn quyết toán trước ${addDays(t, 7).split('-').reverse().join('/')}.` : `Sẽ trừ vào lương tháng ${+(a.deductMonth ?? t).slice(5, 7)}.`, to: '/driver/tam-ung' }, { local: false })
  return v
}
export function rejectAdvance(s: Scoped, a: Advance, by: string, note: string) {
  patchAdv(a.id, { status: 'tu_choi', decidedAt: Date.now(), decidedBy: by, decideNote: note })
  update((d) => { d.payItems = d.payItems.filter((i) => i.ref !== 'adv:' + a.id) }) // bỏ khoản trừ lương nếu đã duyệt trước đó
  notify({ tenantId: s.tenant.id, driverId: a.driverId, level: 'thuong', title: `Yêu cầu ${a.code} (${ADV_KIND[a.kind].toLowerCase()} ${vnd(a.amount)}) bị từ chối`, body: note || 'Liên hệ điều độ để biết thêm.', to: '/driver/tam-ung' }, { local: false })
}
export const cancelAdvance = (id: string) => patchAdv(id, { status: 'huy' })
/** Lái xe nộp quyết toán: thực chi + ảnh hoá đơn. */
export function submitSettle(s: Scoped, a: Advance, spent: number, photos: string[], note: string) {
  patchAdv(a.id, { status: 'cho_qt', spent, receiptPhotoIds: [...(a.receiptPhotoIds ?? []), ...photos], settleNote: note, submittedAt: Date.now() })
  toStaff(s, `${drvName(s, a.driverId)} nộp quyết toán ${a.code}`, `Ứng ${vnd(a.amount)} · thực chi ${vnd(spent)} · chênh ${vnd(a.amount - spent)}`, 'thuong', '/owner/dieu-khien/duyet', ['accountant', 'owner'])
}
/** Kế toán quyết toán: thừa → lái xe hoàn (phiếu thu); vượt → công ty bù (phiếu chi). */
export function settleAdvance(s: Scoped, a: Advance, fundId: string, by: string) {
  const t = todayISO(), spent = a.spent ?? a.amount, diff = a.amount - spent, name = drvName(s, a.driverId)
  const v = diff > 0 ? createVoucher(s, { kind: 'thu', date: t, fundId, amount: diff, category: 'Hoàn ứng', partyType: 'driver', partyId: a.driverId, partyName: name, reason: `Hoàn ứng thừa ${a.code}`, advanceId: a.id })
    : diff < 0 ? createVoucher(s, { kind: 'chi', date: t, fundId, amount: -diff, category: 'Tạm ứng lái xe', partyType: 'driver', partyId: a.driverId, partyName: name, reason: `Bù chi vượt ${a.code}`, advanceId: a.id }) : null
  patchAdv(a.id, { status: 'da_qt', settledDate: t, settleVoucherId: v?.id, decidedBy: a.decidedBy ?? by })
  notify({ tenantId: s.tenant.id, driverId: a.driverId, level: 'thuong', title: `Đã quyết toán ${a.code}`, body: diff > 0 ? `Bạn hoàn lại ${vnd(diff)}` : diff < 0 ? `Công ty bù cho bạn ${vnd(-diff)}` : 'Khớp số tạm ứng', to: '/driver/tam-ung' }, { local: false })
  return v
}
export const DENOMS = [500000, 200000, 100000, 50000, 20000, 10000, 5000, 2000, 1000]
