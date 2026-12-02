// Bắt đổi mật khẩu ở lần đăng nhập đầu / sau khi chủ đặt lại (cờ mustChange từ máy chủ). Không vào được app trước khi đổi.
import { useState } from 'react'
import { KeyRound, LogOut } from 'lucide-react'
import { call } from '../../core/api'
import { clientKey, pwRule } from '../../core/auth'
import { logout, normPhone } from '../../core/store'
import { toast, explainError } from '../../ui/kit'
import { useOwnerCtx } from '../../apps/owner/ctx'

export default function DoiMatKhau() {
  const { user } = useOwnerCtx(), [cu, setCu] = useState(''), [moi, setMoi] = useState(''), [lai, setLai] = useState(''), [busy, setBusy] = useState(false)
  const go = async () => {
    const e = !cu ? 'Nhập mật khẩu hiện tại' : pwRule(moi) || (moi !== lai ? 'Nhập lại mật khẩu mới chưa khớp' : moi === cu ? 'Mật khẩu mới phải khác mật khẩu cũ' : null); if (e) return toast(e, 'err')
    const ph = normPhone(user.phone ?? '') || String(user.phone ?? '')
    setBusy(true); try { await call('POST', '/tai-khoan/doi-mat-khau', { key_cu: await clientKey(ph, cu), key_moi: await clientKey(ph, moi) }); toast('Đã đổi mật khẩu – đăng nhập lại bằng mật khẩu mới'); await logout(); location.assign(import.meta.env.BASE_URL + 'login') } catch (x) { toast(explainError(x), 'err') } finally { setBusy(false) }
  }
  return <div className="min-h-full grid place-items-center p-4"><div className="card p-5 w-full max-w-sm space-y-3">
    <h1 className="text-[19px] font-bold flex items-center gap-2"><KeyRound className="w-5 h-5" />Đổi mật khẩu</h1>
    <p className="text-[13.5px] text-muted">Xin chào {user.name}. Đây là lần đăng nhập đầu (hoặc mật khẩu vừa được đặt lại) – hãy đặt mật khẩu riêng của bạn.</p>
    <label className="field">Mật khẩu hiện tại<input className="input" type="password" autoComplete="current-password" value={cu} onChange={(e) => setCu(e.target.value)} /></label>
    <label className="field">Mật khẩu mới (tối thiểu 6 ký tự)<input className="input" type="password" autoComplete="new-password" value={moi} onChange={(e) => setMoi(e.target.value)} /></label>
    <label className="field">Nhập lại mật khẩu mới<input className="input" type="password" autoComplete="new-password" value={lai} onChange={(e) => setLai(e.target.value)} /></label>
    <button type="button" disabled={busy} className="btn-primary btn-md w-full" onClick={go}>{busy ? 'Đang lưu…' : 'Đổi mật khẩu'}</button>
    <button type="button" className="btn-ghost btn-md w-full" onClick={async () => { await logout(); location.assign(import.meta.env.BASE_URL + 'login') }}><LogOut className="w-4 h-4" />Đăng xuất</button>
  </div></div>
}
