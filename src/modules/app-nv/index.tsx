// App nhân viên /nv (đăng nhập bằng SĐT): Hôm nay (vào ca/tan ca GPS + việc), Báo sản lượng (+ ảnh), Lương tạm tính, Ứng tiền, Hồ sơ (báo cáo tháng PDF, ảnh).
// Chỉ gọi /api/sx/toi/* — máy chủ chỉ trả dữ liệu của chính người đăng nhập.
import { useCallback, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router'
import { CalendarCheck, FolderOpen, HandCoins, LogOut, PackageCheck, Wallet } from 'lucide-react'
import { currentUser, logout } from '../../core/store'
import { BRAND } from '../../config'
import { sx } from '../../core/sx-api'
import { explainError } from '../../ui/kit'
import { LogoMark } from '../../ui/Logo'
import { BaoSl, HomNay, Luong, Ung, type HomNayData } from './parts'
import { HoSo } from './HoSo'

export default function AppNhanVien() {
  const nav = useNavigate(), u = currentUser(), [d, setD] = useState<HomNayData | null>(null), [err, setErr] = useState('')
  const load = useCallback(() => { sx.getPath<HomNayData>('toi/hom-nay').then((x) => { setD(x); setErr('') }).catch((e) => setErr(explainError(e))) }, [])
  useEffect(() => { load(); const t = setInterval(load, 60_000); return () => clearInterval(t) }, [load])
  const tabs = [{ to: '', l: 'Hôm nay', i: CalendarCheck }, { to: 'bao-sl', l: 'Báo SL', i: PackageCheck }, { to: 'luong', l: 'Lương', i: Wallet }, { to: 'ung', l: 'Ứng tiền', i: HandCoins }, { to: 'ho-so', l: 'Hồ sơ', i: FolderOpen }]
  return <div className="h-full flex flex-col bg-bg">
    <header className="flex items-center gap-2.5 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3 bg-navy text-white">
      <LogoMark size={32} /><div className="min-w-0 flex-1"><div className="font-extrabold text-[14px] leading-tight">{BRAND.upper}</div><div className="text-[12.5px] text-white/80 truncate">{d?.nv ? `${d.nv.ma} · ${d.nv.ten}` : u?.name}</div></div>
      <button type="button" aria-label="Đăng xuất" className="p-2 rounded-lg hover:bg-white/10" onClick={async () => { await logout(); nav('/login', { replace: true }) }}><LogOut className="w-5 h-5" /></button>
    </header>
    <main className="flex-1 overflow-auto p-3 pb-24 max-w-[640px] w-full mx-auto">
      {err ? <div className="card p-4 text-[14px]">{err}<div className="mt-3"><button type="button" className="btn-primary btn-md" onClick={load}>Thử lại</button></div></div>
        : !d ? <div className="card p-4 text-muted">Đang tải…</div>
        : <Routes>
            <Route index element={<HomNay d={d} reload={load} />} />
            <Route path="bao-sl" element={<BaoSl d={d} reload={load} />} />
            <Route path="luong" element={<Luong />} />
            <Route path="ung" element={<Ung />} />
            <Route path="ho-so" element={<HoSo />} />
            <Route path="*" element={<Navigate to="." replace />} />
          </Routes>}
    </main>
    <nav className="fixed bottom-0 inset-x-0 z-20 bg-[var(--surface)] border-t border-line pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-[640px] mx-auto grid grid-cols-5">{tabs.map((t) => <NavLink key={t.to} to={t.to} end className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11.5px] ${isActive ? 'text-primary font-semibold' : 'text-muted'}`}><t.i className="w-5 h-5" />{t.l}</NavLink>)}</div>
    </nav>
  </div>
}
