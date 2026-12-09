// Đăng ký công ty: tạo doanh nghiệp + tài khoản chủ đầu tiên (lưu trên máy chủ, dùng chung mọi máy).
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react'
import { phoneOk, registerCompany } from '../core/store'
import { pwRule } from '../core/auth'
import AuthShell from './AuthShell'
import { useDirtyForm } from '../core/forms'
import { sk } from '../project'

export default function Register() {
  const nav = useNavigate()
  const [f, setF] = useState({ company: '', owner: '', phone: '', password: '', confirm: '' }), [show, setShow] = useState(false)
  const [err, setErr] = useState<Partial<Record<keyof typeof f, string>>>({}), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [xong, setXong] = useState('')
  useDirtyForm('dang-ky', !busy && !!(f.company || f.owner || f.phone || f.password))
  const set = (k: keyof typeof f, v: string) => { setF({ ...f, [k]: v }); setErr({ ...err, [k]: undefined }); setMsg('') }
  const submit = async () => {
    const e: typeof err = {}
    if (f.company.trim().length < 3) e.company = 'Nhập tên công ty'
    if (f.owner.trim().length < 2) e.owner = 'Nhập họ tên chủ / người quản trị'
    if (!phoneOk(f.phone)) e.phone = 'Nhập đủ 10 số, ví dụ 0912 345 678'
    const pr = pwRule(f.password); if (pr) e.password = pr
    if (f.confirm !== f.password) e.confirm = 'Mật khẩu nhập lại không khớp'
    setErr(e); if (Object.keys(e).length) return
    setBusy(true)
    try { const r = await registerCompany(f); if ('choDuyet' in r) { setXong(r.thongBao); setBusy(false); return } nav('/owner', { replace: true, viewTransition: true }) }
    catch (x) { setMsg(String((x as Error).message || x)); setBusy(false) }
  }
  const F = ({ k, label, type = 'text', mode, ac, ph }: { k: keyof typeof f; label: string; type?: string; mode?: 'tel' | 'text'; ac: string; ph?: string }) => (
    <label className="field mt-3">{label}
      <span className="relative block"><input className={`input ${type === 'password' ? '!pr-12' : ''}`} type={type === 'password' && show ? 'text' : type} inputMode={mode} autoComplete={ac} placeholder={ph} value={f[k]} aria-invalid={!!err[k]} onChange={(e) => set(k, e.target.value)} />
        {type === 'password' && k === 'password' && <button type="button" className="icon-btn absolute right-0 top-0" aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setShow(!show)}>{show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button>}</span>
      {err[k] && <span className="text-[12.5px] text-[var(--bad)] font-normal">{err[k]}</span>}
    </label>)
  return (
    <AuthShell kind="register">
      <div>
        <form className="auth-panel rise" style={{ '--i': 0 } as React.CSSProperties} autoComplete="on" noValidate onSubmit={(e) => { e.preventDefault(); void submit() }}>
          <Link to="/login" viewTransition className="hit inline-flex items-center gap-1 text-[13.5px] text-primary font-semibold"><ArrowLeft className="w-4 h-4" />Đăng nhập</Link>
          {xong && <div role="status" className="rounded-xl bg-[color-mix(in_srgb,var(--ok)_12%,transparent)] text-ink px-3 py-3 mb-3 text-[14px]">{xong} <Link to="/login" className="text-primary font-semibold">Về trang đăng nhập</Link></div>}
          <h1 className="auth-title">Đăng ký công ty</h1>
          <p className="text-muted text-[13.5px] mt-0.5">Tạo tài khoản chủ doanh nghiệp. Sau đó bạn thêm nhân viên, công nhân trong Cài đặt › Người dùng & phân quyền.</p>
          <p className="text-[12.5px] mt-2 rounded-lg bg-[color-mix(in_srgb,var(--warn)_12%,transparent)] text-ink px-3 py-2">Chỉ dành cho chủ doanh nghiệp. Nhân viên, công nhân không tự đăng ký: dùng tài khoản công ty cấp và <Link to="/login" onClick={() => localStorage.setItem(sk('login-kind'), 'lai-xe')} className="text-primary font-semibold">đăng nhập tại đây</Link>.</p>
          <div className="auth-sec"><span className="eyebrow">Công ty</span></div>
          {F({ k: 'company', label: 'Tên công ty', ac: 'organization', ph: 'Tên công ty của bạn' })}
          {F({ k: 'owner', label: 'Họ tên chủ / người quản trị', ac: 'name' })}
          <div className="auth-sec"><span className="eyebrow">Tài khoản đăng nhập</span></div>
          {F({ k: 'phone', label: 'Số điện thoại (dùng để đăng nhập)', mode: 'tel', ac: 'tel', ph: '0912 345 678' })}
          {F({ k: 'password', label: 'Mật khẩu (tối thiểu 6 ký tự)', type: 'password', ac: 'new-password' })}
          {F({ k: 'confirm', label: 'Nhập lại mật khẩu', type: 'password', ac: 'new-password' })}
          <div className="min-h-[22px] text-[13px] text-[var(--bad)] mt-1.5" role="alert">{msg}</div>
          <button type="submit" disabled={busy} className="btn-primary btn-md w-full !min-h-12 text-[16px] auth-submit">{busy ? 'Đang tạo…' : <>Đăng ký & bắt đầu<ArrowRight className="w-[18px] h-[18px] auth-arrow" /></>}</button>
          <p className="text-[12.5px] text-muted mt-3">Mật khẩu được mã hoá một chiều trước khi lưu. Dữ liệu được lưu trên máy chủ và đồng bộ cho mọi thiết bị của công ty, vẫn dùng được khi mất mạng.</p>
        </form>
      </div>
    </AuthShell>
  )
}
