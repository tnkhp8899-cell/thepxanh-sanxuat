import { LogoMark } from '../../ui/Logo'
import { systemNotify } from '../../core/notify'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router'
import { Menu, House, FileText, Settings, ChevronLeft, ChevronRight, Bell, BellRing, ChevronDown, LogOut, ClipboardList, CalendarRange, Workflow, Warehouse, Package, Cog, UsersRound, ShieldCheck, Handshake, Recycle, type LucideIcon } from 'lucide-react'
import { BRAND } from '../../config'
import { useOwnerCtx } from './ctx'
import { logout } from '../../core/store'
import Notifications, { alertNotes, buildNotes, noticeNotes } from '../../ui/Notifications'
import { ErrorBoundary, ThemeButton, toast } from '../../ui/kit'
import { SyncPill } from '../driver/parts'
import { can, ROLE_LABEL } from '../../core/perm'
import { alertCounts } from '../../modules/alerts/rules'
import { isDemo } from '../../core/store'
import { autoRegisterPush, chime, installAudioUnlock, LEVEL, vibrate } from '../../core/notify'
import type { Scoped } from '../../core/store'

const SxHome = lazy(() => import('../../modules/sx/SxHome'))
const DonHangPage = lazy(() => import('../../modules/sx/DonHangPage'))
const LenhPage = lazy(() => import('../../modules/sx/LenhPage'))
const KeHoachPage = lazy(() => import('../../modules/sx/KeHoachPage'))
const CongDoanPage = lazy(() => import('../../modules/sx/CongDoanPage'))
const KhoDayPage = lazy(() => import('../../modules/sx/KhoDayPage'))
const GiaCongPage = lazy(() => import('../../modules/sx/GiaCongPage'))
const ThanhPhamPage = lazy(() => import('../../modules/sx/ThanhPhamPage'))
const MayMocPage = lazy(() => import('../../modules/sx/MayMocPage'))
const NhanCongPage = lazy(() => import('../../modules/sx/NhanCongPage'))
const QcPage = lazy(() => import('../../modules/sx/QcPage'))
const BaoCaoPage = lazy(() => import('../../modules/sx/BaoCaoPage'))
const SettingsHub = lazy(() => import('../../modules/hubs/SettingsHub'))

interface NavItem { to: string; label: string; title: string; icon: LucideIcon; end?: boolean; perm: string[]; badge?: (s: Scoped) => number }
/** Menu sản xuất (khung giữ nguyên từ app gốc: mỗi mục là một "trung tâm" có tab con). Module riêng của xe đã gỡ khỏi menu. */
export const NAV_GROUPS: { h: string; items: NavItem[] }[] = [
  { h: '', items: [
    { to: '/owner', label: 'Tổng quan', title: 'Tổng quan sản xuất', icon: House, end: true, perm: ['m:tong-quan'] },
  ] },
  { h: 'Kinh doanh & sản xuất', items: [
    { to: '/owner/don-hang', label: 'Đơn hàng & khách', title: 'Đơn hàng, khách hàng & sale phụ trách', icon: Handshake, perm: ['m:lenh-sx', 'm:thanh-pham'] },
    { to: '/owner/lenh-sx', label: 'Lệnh sản xuất', title: 'Lệnh sản xuất & báo sản lượng ca', icon: ClipboardList, perm: ['m:lenh-sx'] },
    { to: '/owner/ke-hoach', label: 'Kế hoạch sản xuất', title: 'Kế hoạch sản xuất', icon: CalendarRange, perm: ['m:ke-hoach'] },
    { to: '/owner/cong-doan', label: 'Quy cách & định mức', title: 'Công đoạn, quy cách sản phẩm & định mức', icon: Workflow, perm: ['m:cong-doan'] },
  ] },
  { h: 'Kho', items: [
    { to: '/owner/kho-day', label: 'Kho dây & NVL', title: 'Kho dây theo mã dây (giá bình quân) & nguyên vật liệu', icon: Warehouse, perm: ['m:kho-nvl'] },
    { to: '/owner/gia-cong', label: 'Dây gia công', title: 'Sổ dây gia công theo từng khách', icon: Recycle, perm: ['m:kho-nvl'] },
    { to: '/owner/thanh-pham', label: 'Thành phẩm', title: 'Kho thành phẩm & giao hàng', icon: Package, perm: ['m:thanh-pham'] },
  ] },
  { h: 'Nguồn lực & chất lượng', items: [
    { to: '/owner/may-moc', label: 'Máy móc & bảo trì', title: 'Máy móc & bảo trì', icon: Cog, perm: ['m:may-moc'] },
    { to: '/owner/nhan-cong', label: 'Nhân công & ca', title: 'Nhân công & ca làm', icon: UsersRound, perm: ['m:nhan-cong'] },
    { to: '/owner/chat-luong', label: 'Chất lượng (QC)', title: 'Kiểm tra chất lượng (QC)', icon: ShieldCheck, perm: ['m:chat-luong'] },
  ] },
  { h: 'Quản trị', items: [
    { to: '/owner/bao-cao', label: 'Giá vốn & báo cáo', title: 'Giá vốn, chênh lệch cuối tháng & báo cáo', icon: FileText, perm: ['m:bao-cao'] },
    { to: '/owner/cai-dat', label: 'Cài đặt (quản trị)', title: 'Cài đặt: công ty, người dùng & phân quyền', icon: Settings, perm: ['m:cai-dat', 'm:nhap-du-lieu', 'm:tong-quan'] },
  ] },
]
const FILLED = new Set<LucideIcon>([House])
const PageLoading = () => <div className="py-16 text-center text-muted text-sm" role="status">Đang tải…</div>

export default function OwnerApp() {
  return <OwnerShell />
}

function OwnerShell() {
  const { s, user } = useOwnerCtx()
  const loc = useLocation(), nav = useNavigate()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('txsx-collapsed') === '1')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  useEffect(() => { setMobileOpen(false); setMenu(false) }, [loc.pathname])
  useEffect(() => { localStorage.setItem('txsx-collapsed', collapsed ? '1' : '0') }, [collapsed])
  useEffect(() => { installAudioUnlock(); autoRegisterPush() }, [])
  const groups = useMemo(() => NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((n) => n.perm.some((p) => can(s.tenant, user, p))) })).filter((g) => g.items.length), [s.tenant, user])
  const flat = groups.flatMap((g) => g.items)
  const cur = [...flat].reverse().find((n) => (n.end ? loc.pathname === n.to || loc.pathname === n.to + '/' : loc.pathname.startsWith(n.to))) ?? flat[0]
  // Thông báo mới gửi tới tôi → chuông + rung theo mức độ
  const mine = noticeNotes(s, user)
  const seen = useRef(Date.now())
  useEffect(() => {
    const fresh = s.notices.filter((n) => n.at > seen.current && (n.userId === user.id || n.role === user.role || (!n.userId && !n.role && !n.driverId)))
    if (fresh.length) { seen.current = Math.max(...fresh.map((n) => n.at)); const top = fresh.sort((a, b) => ['khan', 'cao', 'thuong'].indexOf(a.level) - ['khan', 'cao', 'thuong'].indexOf(b.level))[0]; chime(top.level); vibrate(top.level); toast(`${LEVEL[top.level].label}: ${top.title}${top.body ? ' – ' + top.body : ''}`, top.level === 'thuong' ? 'ok' : 'err'); void systemNotify(top) }
  }, [s.notices.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const ac = alertCounts(s), alertCount = ac.urgent + ac.high + mine.filter((n) => !n.read).length
  const home = flat[0]?.to ?? '/owner/cai-dat'
  const allowed = (perm: string[], el: React.ReactNode) => (perm.some((p) => can(s.tenant, user, p)) ? el : <Navigate to={home} replace />)
  const P = (to: string) => NAV_GROUPS.flatMap((g) => g.items).find((n) => n.to === to)!.perm

  const side = (
    <aside className={`bg-navy text-white flex flex-col h-full transition-[width] duration-200 ${collapsed ? 'w-[60px]' : 'w-[212px] xl:w-[228px]'}`}>
      <div className={`flex items-center gap-3 min-h-[64px] py-1.5 mt-1 ${collapsed ? 'justify-center' : 'pl-3 pr-2 gap-2.5'}`}>
        {!collapsed && <LogoMark size={44} plate />}
        {!collapsed && <div className="leading-tight min-w-0 flex-1"><div className="font-extrabold tracking-wide text-[14px] xl:text-[15.5px] whitespace-nowrap">{BRAND.upper}</div><div className="text-[11px] xl:text-[12px] text-white/85 whitespace-nowrap">{BRAND.tagline}</div><div className="text-[10px] xl:text-[10.5px] text-white/60">{BRAND.site}</div></div>}
        {collapsed && <button onClick={() => setCollapsed(false)} aria-label="Mở rộng menu" className="w-10 h-10 flex items-center justify-center rounded-full shrink-0"><Menu className="w-6 h-6" /></button>}
      </div>
      <nav className="flex-1 min-h-0 overflow-y-auto scroll-thin px-[5px] pb-2" aria-label="Menu chính">
        {groups.map((g) => (
          <div key={g.h} className="mb-1">
            {g.h && (collapsed ? <div className="mx-3 my-2 border-t border-white/15" aria-hidden /> : <div className="nav-h">{g.h}</div>)}
            <div className="space-y-[3px]">
              {g.items.map((n) => { const b = n.badge?.(s) ?? 0; return (
                <NavLink viewTransition key={n.to} to={n.to} end={n.end} title={n.label} className={({ isActive }) => `flex items-center gap-2.5 min-h-11 lg:min-h-[34px] xl:min-h-[38px] rounded-lg text-[13.5px] xl:text-[14px] leading-tight ${collapsed ? 'justify-center' : 'px-3 py-1'} ${isActive ? 'nav-on font-semibold' : 'text-white/90 hover:bg-white/8'}`}>
                  <span className="relative shrink-0"><n.icon className="w-[18px] h-[18px]" fill={FILLED.has(n.icon) ? 'currentColor' : 'none'} fillOpacity={0.95} strokeWidth={FILLED.has(n.icon) ? 1.5 : 2} />{collapsed && b > 0 && <span className="absolute -top-1.5 -right-1.5 w-2.5 h-2.5 rounded-full bg-[#e0262d]" />}</span>
                  {!collapsed && <span className="min-w-0 flex-1">{n.label}</span>}{!collapsed && b > 0 && <span className="nav-badge">{b > 99 ? '99+' : b}</span>}
                </NavLink>) })}
            </div>
          </div>
        ))}
      </nav>
      <button onClick={() => setCollapsed(!collapsed)} className={`hidden lg:flex items-center gap-3 h-12 mb-2 text-[14px] text-white/90 ${collapsed ? 'justify-center' : 'px-4'}`}>{collapsed ? <ChevronRight className="w-5 h-5" /> : <><ChevronLeft className="w-5 h-5" />Thu gọn</>}</button>
    </aside>
  )

  return (
    <div className="h-full flex ambient">
      <div className="hidden lg:block h-full shrink-0">{side}</div>
      {mobileOpen && <div className="lg:hidden fixed inset-0 z-50 flex"><div className="h-full max-w-[82vw]">{side}</div><div className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} /></div>}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        <header className="safe-top glass-bar shrink-0 relative z-30"><div className="h-[52px] xl:h-[58px] flex items-center gap-2 px-3 lg:px-[17px]">
          <button className="lg:hidden -ml-1 icon-btn" onClick={() => setMobileOpen(true)} aria-label="Mở menu"><Menu className="w-6 h-6" /></button>
          <h1 className="min-w-0 text-[17px] min-[400px]:text-[19px] xl:text-[22px] font-semibold text-ink truncate" title={cur?.title}><span className="lg:hidden">{cur?.label ?? BRAND.name}</span><span className="hidden lg:inline">{cur?.title ?? BRAND.name}</span></h1>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-2 lg:gap-3 shrink-0">
            <SyncPill compact />
            <ThemeButton />
            <button onClick={() => setNotesOpen(true)} className="icon-btn" aria-label={alertCount > 0 ? `${alertCount} thông báo` : 'Thông báo'}>{alertCount > 0 ? <BellRing className="w-[22px] h-[22px] text-ink bell-ring" /> : <Bell className="w-[22px] h-[22px] text-ink" />}{alertCount > 0 && <span className="absolute top-0.5 right-0 bg-[#e0262d] text-white text-[10px] font-bold min-w-[18px] px-1 h-[18px] rounded-full flex items-center justify-center border-2 border-bg">{alertCount > 99 ? '99+' : alertCount}</span>}</button>
            <div className="relative">
              <button onClick={() => setMenu(!menu)} aria-expanded={menu} className="flex items-center gap-2.5 min-h-11 pl-1"><span className="sr-only">Tài khoản</span>
                <span className="w-8 h-8 rounded-full bg-[#1d6ff2] text-white text-[14px] font-bold flex items-center justify-center shrink-0">{(user.name || '?').trim().charAt(0).toUpperCase()}</span>
                <span className="hidden sm:block text-left leading-tight"><span className="block text-[12.5px] font-semibold">{user.name}</span><span className="block text-[11px] text-muted">{ROLE_LABEL[user.role]}</span></span>
                <ChevronDown className="w-4 h-4 hidden sm:block" />
              </button>
              {menu && <div className="glass pop absolute right-0 mt-2 w-60 rounded-2xl p-1.5 z-50 text-sm">
                <div className="px-3 py-2 text-muted border-b border-line">{s.tenant.name}</div>
                {can(s.tenant, user, 'm:cai-dat') && <button onClick={() => nav('/owner/cai-dat', { viewTransition: true })} className="w-full text-left px-3 min-h-11 rounded-xl hover:bg-bg">Cài đặt</button>}
                <button onClick={async () => { await logout(); nav('/login', { replace: true, viewTransition: true }) }} className="w-full text-left px-3 min-h-11 rounded-xl hover:bg-bg text-[#d9262c] flex items-center gap-2"><LogOut className="w-4 h-4" />Đăng xuất</button>
              </div>}
            </div>
          </div>
        </div></header>
        {isDemo() && <div className="shrink-0 px-3 lg:px-[17px] py-1.5 text-[12.5px] bg-[color-mix(in_srgb,var(--warn)_14%,transparent)] text-ink" role="status">Bản demo: toàn bộ số liệu là <b>DỮ LIỆU MẪU</b>, chỉ nằm trên máy này, không gửi lên máy chủ.</div>}
        <main className="flex-1 min-h-0 overflow-auto scroll-thin px-3 lg:px-[17px] pb-24">
          <ErrorBoundary resetKey={loc.pathname}><Suspense fallback={<PageLoading />}><Routes>
            <Route index element={allowed(P('/owner'), <SxHome />)} />
            <Route path="don-hang/*" element={allowed(P('/owner/don-hang'), <DonHangPage />)} />
            <Route path="lenh-sx/*" element={allowed(P('/owner/lenh-sx'), <LenhPage />)} />
            <Route path="ke-hoach/*" element={allowed(P('/owner/ke-hoach'), <KeHoachPage />)} />
            <Route path="cong-doan/*" element={allowed(P('/owner/cong-doan'), <CongDoanPage />)} />
            <Route path="kho-day/*" element={allowed(P('/owner/kho-day'), <KhoDayPage />)} />
            <Route path="gia-cong/*" element={allowed(P('/owner/gia-cong'), <GiaCongPage />)} />
            <Route path="thanh-pham/*" element={allowed(P('/owner/thanh-pham'), <ThanhPhamPage />)} />
            <Route path="may-moc/*" element={allowed(P('/owner/may-moc'), <MayMocPage />)} />
            <Route path="nhan-cong/*" element={allowed(P('/owner/nhan-cong'), <NhanCongPage />)} />
            <Route path="chat-luong/*" element={allowed(P('/owner/chat-luong'), <QcPage />)} />
            <Route path="bao-cao/*" element={allowed(P('/owner/bao-cao'), <BaoCaoPage />)} />
            <Route path="cai-dat/*" element={allowed(P('/owner/cai-dat'), <SettingsHub />)} />
            <Route path="*" element={<Navigate to={home} replace />} />
          </Routes></Suspense></ErrorBoundary>
        </main>
      </div>
      <Notifications build={() => [...mine, ...alertNotes(s), ...buildNotes(s, false)]} open={notesOpen} onClose={() => setNotesOpen(false)} />
    </div>
  )
}
