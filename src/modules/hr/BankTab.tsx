// Tài khoản nhận lương (dùng chung CMS + app lái xe): chọn ngân hàng theo danh sách VietQR, số TK, chủ TK. Lái xe tự khai; chủ/kế toán xác minh. Số TK luôn che.
import { useState } from 'react'
import { BadgeCheck, Eye, EyeOff, Landmark, Plus, Star, Trash2, XCircle } from 'lucide-react'
import type { Scoped } from '../../core/store'
import { bankName } from '../../core/vietqr'
import BankPicker, { BankLogo } from '../../ui/BankPicker'
/** Tên chủ TK: IN HOA, không dấu (như trên app ngân hàng). */
export const holderFmt = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z ]/g, '').replace(/\s+/g, ' ').replace(/^ /, '').toUpperCase()
import { HoldButton, Sheet, toast } from '../../ui/kit'
import { BANK_ST, banksOf, maskAcc, removeBank, saveBank, verifyBank } from './payroll'
import type { BankAccount } from '../../core/types'

export default function BankTab({ s, driverId, by, canVerify, fromDriver }: { s: Scoped; driverId: string; by: string; canVerify: boolean; fromDriver?: boolean }) {
  const list = banksOf(s, driverId), d = s.drivers.find((x) => x.id === driverId)
  const [ed, setEd] = useState<Partial<BankAccount> | null>(null), [show, setShow] = useState<string | null>(null), [note, setNote] = useState('')
  const legacy = d?.bankAccount && !list.some((b) => b.account === d.bankAccount) ? d : null
  return (
    <div className="space-y-2.5">
      <p className="text-[12.5px] text-muted">Lương và tiền rút/ứng chỉ chuyển vào tài khoản <b>đã xác minh</b>. {fromDriver ? 'Sau khi bạn thêm hoặc sửa, chủ/kế toán sẽ kiểm tra và xác minh.' : 'Lái xe tự khai trong app; bạn kiểm tra tên chủ tài khoản rồi bấm Xác minh.'}</p>
      {!list.length && !legacy && <div className="card p-5 text-center text-muted text-[13.5px]"><Landmark className="w-8 h-8 mx-auto mb-1 opacity-60" />Chưa có tài khoản ngân hàng</div>}
      {list.map((b) => <div key={b.id} className="card p-3">
        <div className="flex items-center gap-2 flex-wrap"><BankLogo bin={b.bin} /><b className="text-ink">{bankName(b.bin)}</b>{b.primary && <span className="pill pill-info"><Star className="w-3 h-3" />Tài khoản chính</span>}<span className={`pill ${BANK_ST[b.status].cls}`}>{BANK_ST[b.status].label}</span></div>
        <div className="mt-1 text-[14px] tabular-nums flex items-center gap-2">Số TK: <b aria-label="Số tài khoản">{show === b.id ? b.account : maskAcc(b.account)}</b>{(canVerify || fromDriver) && <button type="button" className="btn-ghost btn-sm !min-h-8" aria-label={show === b.id ? 'Ẩn số tài khoản' : 'Hiện số tài khoản'} onClick={() => setShow(show === b.id ? null : b.id)}>{show === b.id ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>}</div>
        <div className="text-[13px]">Chủ TK: <b>{b.holder}</b></div>
        <div className="text-[12px] text-muted">Thêm bởi {b.addedBy}{b.verifiedBy ? ` · ${b.status === 'xac-minh' ? 'xác minh' : 'từ chối'} bởi ${b.verifiedBy}` : ''}{b.note ? ` · ${b.note}` : ''}</div>
        <div className="flex flex-wrap gap-2 mt-2">
          {canVerify && b.status !== 'xac-minh' && <button type="button" className="btn-primary btn-sm" onClick={() => { verifyBank(s, b, true, by); toast('Đã xác minh tài khoản') }}><BadgeCheck className="w-4 h-4" />Xác minh</button>}
          {canVerify && b.status === 'cho' && <HoldButton label="Giữ để từ chối" className="btn-ghost btn-sm text-[var(--bad)]" onConfirm={() => { verifyBank(s, b, false, by, note || 'Tên chủ TK không khớp'); toast('Đã từ chối') }}><XCircle className="w-4 h-4" />Từ chối</HoldButton>}
          {!b.primary && <button type="button" className="btn-ghost btn-sm" onClick={() => { saveBank(s, driverId, { ...b, primary: true }, by, { id: b.id }); toast('Đã đặt làm tài khoản chính') }}><Star className="w-4 h-4" />Đặt làm chính</button>}
          <button type="button" className="btn-ghost btn-sm" onClick={() => setEd(b)}>Sửa</button>
          {(canVerify || b.status !== 'xac-minh') && <HoldButton label="Giữ để xoá" className="btn-ghost btn-sm text-[var(--bad)]" onConfirm={() => { removeBank(b.id); toast('Đã xoá') }}><Trash2 className="w-4 h-4" /></HoldButton>}
        </div>
      </div>)}
      {legacy && !fromDriver && <div className="card p-3 text-[13px]"><b>Từ hồ sơ cũ:</b> {bankName(legacy.bankBin)} · {maskAcc(legacy.bankAccount)} · {legacy.bankHolder}<button type="button" className="btn-ghost btn-sm ml-2" onClick={() => { try { saveBank(s, driverId, { bin: legacy.bankBin ?? '', account: legacy.bankAccount ?? '', holder: legacy.bankHolder ?? legacy.name }, by, { verify: canVerify }); toast('Đã chuyển sang danh sách tài khoản') } catch (e) { toast((e as Error).message, 'err') } }}>Chuyển vào danh sách{canVerify ? ' & xác minh' : ''}</button></div>}
      {canVerify && list.some((b) => b.status === 'cho') && <label className="field">Lý do nếu từ chối<input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: Tên chủ TK không khớp CCCD" /></label>}
      <button type="button" className="btn-primary btn-md w-full sm:w-auto" onClick={() => setEd({ holder: d?.name ? holderFmt(d.name) : '' })}><Plus className="w-4 h-4" />Thêm tài khoản ngân hàng</button>
      {ed && <BankForm init={ed} onClose={() => setEd(null)} onSave={(p) => { try { saveBank(s, driverId, p, by, { id: ed.id, fromDriver, verify: canVerify && !fromDriver }); toast(fromDriver ? 'Đã lưu – chờ công ty xác minh' : 'Đã lưu'); setEd(null) } catch (e) { toast((e as Error).message, 'err') } }} />}
    </div>
  )
}
function BankForm({ init, onClose, onSave }: { init: Partial<BankAccount>; onClose: () => void; onSave: (p: { bin: string; account: string; holder: string; primary?: boolean }) => void }) {
  const [f, setF] = useState({ bin: init.bin ?? '', account: init.account ?? '', holder: init.holder ?? '', primary: !!init.primary })
  return <Sheet open onClose={onClose} title={init.id ? 'Sửa tài khoản ngân hàng' : 'Thêm tài khoản ngân hàng'}>
    <form className="space-y-2.5" onSubmit={(e) => { e.preventDefault(); if (!f.bin) return toast('Chọn ngân hàng', 'err'); onSave({ ...f, holder: f.holder.trim() }) }}>
      <div className="field">Ngân hàng (danh sách NAPAS / VietQR)<BankPicker value={f.bin} onChange={(bin) => setF({ ...f, bin })} /></div>
      <label className="field">Số tài khoản<input className="input tabular-nums" inputMode="numeric" autoComplete="off" value={f.account} onChange={(e) => setF({ ...f, account: e.target.value.replace(/[^0-9A-Za-z]/g, '') })} required minLength={4} maxLength={19} /></label>
      <label className="field">Tên chủ tài khoản (không dấu, như trên app ngân hàng)<input className="input uppercase" value={f.holder} onChange={(e) => setF({ ...f, holder: holderFmt(e.target.value) })} required autoComplete="off" /></label>
      <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" checked={f.primary} onChange={(e) => setF({ ...f, primary: e.target.checked })} />Dùng làm tài khoản chính nhận lương</label>
      <p className="text-[12px] text-muted">Đổi ngân hàng / số TK / tên chủ TK sẽ cần xác minh lại.</p>
      <button className="btn-primary btn-md w-full">Lưu tài khoản</button>
    </form>
  </Sheet>
}
