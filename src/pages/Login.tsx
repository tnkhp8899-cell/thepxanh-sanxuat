// Đăng nhập: chọn vai trò (Chủ / Quản trị · Nhân viên / Công nhân) → số điện thoại hoặc tên đăng nhập + mật khẩu (máy chủ kiểm tra).
// Không đăng nhập mạng xã hội. Chỉ tab Chủ / Công ty có nút "Đăng ký công ty"; nhân viên/công nhân không tự đăng ký (tài khoản do công ty tạo).
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowRight, Building2, Eye, EyeOff, HardHat, MonitorPlay, UserPlus } from 'lucide-react'
import InstallGuide from '../pwa/InstallGuide'
import { demoEnabled, enterDemo, hasAccounts, login, loginOk } from '../core/store'
import { BRAND } from '../config'
import AuthShell from './AuthShell'
import { sk } from '../project'

type Kind = 'cong-ty' | 'lai-xe'
const KIND_KEY = sk('login-kind')

export default function Login() {
  const nav = useNavigate()
  const [kind, setKind] = useState<Kind>(() => (localStorage.getItem(KIND_KEY) as Kind) || 'cong-ty')
  const [phone, setPhone] = useState(''), [pass, setPass] = useState(''), [show, setShow] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const pick = (k: Kind) => { setKind(k); setErr(''); localStorage.setItem(KIND_KEY, k) }
  const fresh = !hasAccounts()
  const go = async () => {
    if (!loginOk(phone)) return setErr('Nhập số điện thoại (10 số) hoặc tên đăng nhập')
    if (!pass) return setErr('Nhập mật khẩu')
    setBusy(true)
    let u
    try { u = await login(phone, pass, kind === 'cong-ty' ? 'owner' : 'staff') } catch (x) { setBusy(false); return setErr(String((x as Error).message || x)) }
    setBusy(false)
    localStorage.setItem(KIND_KEY, u.role === 'driver' ? 'lai-xe' : 'cong-ty')
    nav(u.role !== 'driver' ? '/owner' : '/driver', { replace: true, viewTransition: true })
  }
  return (
    <AuthShell kind="login">
      <div>
        {fresh && kind === 'cong-ty' && <section className="auth-cta rise" style={{ '--i': 0 } as React.CSSProperties} aria-labelledby="new-h">
          <div className="min-w-0"><div className="eyebrow">Lần đầu dùng</div><h1 id="new-h" className="text-[17px] font-bold text-ink mt-1">Bắt đầu sử dụng</h1>
            <p className="text-muted text-[13px] mt-0.5">Chủ doanh nghiệp đăng ký trước, sau đó thêm quản lý, thủ kho, tổ trưởng và công nhân.</p></div>
          <Link to="/dang-ky" viewTransition className="btn-primary btn-md shrink-0"><UserPlus className="w-[18px] h-[18px]" />Đăng ký công ty</Link>
        </section>}
        <form className="auth-panel rise" style={{ '--i': 1 } as React.CSSProperties} autoComplete="on" onSubmit={(e) => { e.preventDefault(); void go() }}>
          <div className="eyebrow mb-2">Bạn là</div>
          <div className="seg" role="tablist" aria-label="Bạn là">
            <button type="button" role="tab" aria-selected={kind === 'cong-ty'} onClick={() => pick('cong-ty')}><Building2 className="w-[18px] h-[18px]" />Chủ / Quản trị</button>
            <button type="button" role="tab" aria-selected={kind === 'lai-xe'} onClick={() => pick('lai-xe')}><HardHat className="w-[18px] h-[18px]" />Nhân viên / Công nhân</button>
          </div>
          {fresh ? <h2 className="auth-title">Đăng nhập</h2> : <h1 className="auth-title">Đăng nhập</h1>}
          <p className="text-muted text-[13.5px] mt-0.5">{kind === 'cong-ty' ? 'Chủ doanh nghiệp, quản trị hệ thống, quản lý, kế toán, quản đốc.' : 'Công nhân, tổ trưởng, thủ kho… đăng nhập bằng số điện thoại và mật khẩu do công ty cấp.'}</p>
          <label className="field mt-4">Số điện thoại / tên đăng nhập<input className="input" name="username" autoComplete="username" autoCapitalize="none" placeholder="0912 345 678 hoặc tên đăng nhập" value={phone} onChange={(e) => { setPhone(e.target.value); setErr('') }} /></label>
          <label className="field mt-3">Mật khẩu<span className="relative block"><input className="input !pr-12" type={show ? 'text' : 'password'} name="password" autoComplete="current-password" value={pass} onChange={(e) => { setPass(e.target.value); setErr('') }} />
            <button type="button" className="icon-btn absolute right-0 top-0" aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setShow(!show)}>{show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button></span></label>
          <div className="min-h-[22px] text-[13px] text-[var(--bad)] mt-1.5" role="alert">{err}</div>
          <button type="submit" disabled={busy} className="btn-primary btn-md w-full !min-h-12 text-[16px] auth-submit">{busy ? 'Đang kiểm tra…' : <>Đăng nhập<ArrowRight className="w-[18px] h-[18px] auth-arrow" /></>}</button>
          <p className="text-[12.5px] text-muted mt-3 text-center">{kind === 'cong-ty' ? 'Quên mật khẩu? Chủ công ty đặt lại trong Cài đặt › Người dùng.' : 'Tài khoản do công ty cấp. Quên mật khẩu? Liên hệ quản lý công ty.'}</p>
        </form>
        {!fresh && kind === 'cong-ty' && <div className="auth-row rise" style={{ '--i': 2 } as React.CSSProperties}><span className="text-muted text-[13.5px]">Công ty mới?</span><Link to="/dang-ky" viewTransition className="link-arrow">Đăng ký công ty<ArrowRight className="w-4 h-4" /></Link></div>}
        {demoEnabled && <div className="auth-row rise" style={{ '--i': 2 } as React.CSSProperties}><span className="text-muted text-[13.5px]">Chưa có máy chủ? Xem giao diện với dữ liệu mẫu (chỉ trên máy này).</span><button type="button" className="link-arrow" onClick={async () => { await enterDemo(); nav('/owner', { replace: true, viewTransition: true }) }}><MonitorPlay className="w-4 h-4" />Xem bản demo</button></div>}
        <div className="auth-install rise" style={{ '--i': 3 } as React.CSSProperties}><InstallGuide variant="compact" /></div>
        <p className="text-center text-[11.5px] text-muted mt-2 lg:hidden">Phiên bản {BRAND.version}</p>
      </div>
    </AuthShell>
  )
}
