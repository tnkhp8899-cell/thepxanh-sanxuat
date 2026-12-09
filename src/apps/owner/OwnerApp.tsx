import { LogoMark } from '../../ui/Logo'
import { systemNotify } from '../../core/notify'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import { Menu, ChevronLeft, ChevronRight, ArrowLeft, Bell, BellRing, ChevronDown, LogOut, Settings } from 'lucide-react'
import { BRAND } from '../../config'
import { useOwnerCtx } from './ctx'
import { logout } from '../../core/store'
import Notifications, { noticeNotes } from '../../ui/Notifications'
import { ErrorBoundary, ThemeButton, toast } from '../../ui/kit'
import { SyncPill } from '../../ui/SyncPill'
import { ROLE_LABEL } from '../../core/perm'
import { isDemo } from '../../core/store'
import { autoRegisterPush, chime, installAudioUnlock, LEVEL, vibrate } from '../../core/notify'
import { AREAS, NAV_AREAS, areaOfPath, moduleOfPath, type AreaModule } from '../../areas'
import { hienArea, hienModule } from '../../areas/hien'
import { napQuyen, useQuyen, xoaQuyen } from '../../core/quyen'
import { setNganh } from '../../core/sx-api'
import SideNav from './SideNav'
import AreaHub from '../../areas/Hub'
import { sk } from '../../project'

const SxHome = lazy(() => import('../../modules/tong-quan'))
import CongTyChon from '../../ui/CongTyChon'
import { MODULES_CAM } from '../../modules/registry'
/** Trang module: đường dẫn /owner/<k> → modules/<k>; quyền lấy từ khai báo vùng (src/areas). */
const PAGES: Record<string, React.LazyExoticComponent<() => React.JSX.Element>> = {
  'don-hang': lazy(() => import('../../modules/don-hang')),
  'lenh-sx': lazy(() => import('../../modules/lenh-sx')),
  'ke-hoach': lazy(() => import('../../modules/ke-hoach')),
  'cong-doan': lazy(() => import('../../modules/cong-doan')),
  'kho-day': lazy(() => import('../../modules/kho-day')),
  'gia-cong': lazy(() => import('../../modules/gia-cong')),
  'thanh-pham': lazy(() => import('../../modules/thanh-pham')),
  'may-moc': lazy(() => import('../../modules/may-moc')),
  'chat-luong': lazy(() => import('../../modules/chat-luong')),
  'bao-cao': lazy(() => import('../../modules/bao-cao')),
  'ncc': lazy(() => import('../../modules/ncc')),
  'thu-chi': lazy(() => import('../../modules/thu-chi')),
  'nhan-vien': lazy(() => import('../../modules/nhan-vien')),
  'giao-viec': lazy(() => import('../../modules/giao-viec')),
  'cham-cong': lazy(() => import('../../modules/cham-cong')),
  'cai-dat-ns': lazy(() => import('../../modules/cai-dat-ns')),
  'khach-hang': lazy(() => import('../../modules/khach-hang')),
  'danh-muc-hang': lazy(() => import('../../modules/danh-muc-hang')),
  'tham-so': lazy(() => import('../../modules/tham-so')),
  'luong': lazy(() => import('../../modules/luong')),
  'ung-tien': lazy(() => import('../../modules/ung-tien')),
  'ket-qua': lazy(() => import('../../modules/ket-qua')),
  'chi-tieu': lazy(() => import('../../modules/chi-tieu')),
  'kiem-soat': lazy(() => import('../../modules/kiem-soat')),
  'ho-so-pl': lazy(() => import('../../modules/ho-so-pl')),
  'hoa-don': lazy(() => import('../../modules/thue')),
  'an-toan': lazy(() => import('../../modules/an-toan')),
  'dau-tu': lazy(() => import('../../modules/dau-tu')),
  'nk-lo': lazy(() => import('../../modules/nk-lo')),
  'phan-quyen': lazy(() => import('../../modules/phan-quyen')),
  'mang': lazy(() => import('../../modules/mang')),
  'cong-ty': lazy(() => import('../../modules/cong-ty')),
  // Phần file Excel v2 có mà app chưa có (không trùng module cũ)
  'dieu-huong': lazy(() => import('../../modules/dieu-huong')),
  'kho-sx': lazy(() => import('../../modules/kho-sx')),
  'kd-sx': lazy(() => import('../../modules/kd-sx')),
  'cong-no-sx': lazy(() => import('../../modules/cong-no-sx')),
  'bao-cao-tc': lazy(() => import('../../modules/bao-cao-tc')),
}
for (const m of MODULES_CAM) PAGES[m.to.replace('/owner/', '')] = m.page   // module cắm thêm (src/modules/registry.ts)
const DoiMatKhau = lazy(() => import('../../modules/doi-mat-khau'))
const SettingsHub = lazy(() => import('../../modules/cai-dat'))

/** Menu chính lấy từ src/areas (mục lớn). Cài đặt ở menu tài khoản góc phải. */
const PageLoading = () => <div className="py-16 text-center text-muted text-sm" role="status">Đang tải…</div>

export default function OwnerApp() {
  return <OwnerShell />
}

function OwnerShell() {
  const { user } = useOwnerCtx()
  if (user.mustChange) return <Suspense fallback={<PageLoading />}><DoiMatKhau /></Suspense>
  return <OwnerMain />
}
function OwnerMain() {
  const { s, user } = useOwnerCtx()
  const loc = useLocation(), nav = useNavigate()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(sk('collapsed')) === '1')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  useEffect(() => { setMobileOpen(false); setMenu(false) }, [loc.pathname])
  useEffect(() => { localStorage.setItem(sk('collapsed'), collapsed ? '1' : '0') }, [collapsed])
  useEffect(() => { installAudioUnlock(); autoRegisterPush(); void napQuyen(true) }, [])
  const q = useQuyen(), hc = { tenant: s.tenant, user, q }
  const items = useMemo(() => NAV_AREAS.filter((a) => hienArea(a, hc)), [s.tenant, user, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const flat = items
  const hit = moduleOfPath(loc.pathname)
  const area = areaOfPath(loc.pathname)
  if (area?.nganh) setNganh(area.nganh)   // ngành của mục lớn đang mở → mọi lời gọi /sx gắn ?nganh=
  const cur = loc.pathname.startsWith('/owner/cai-dat') ? { label: 'Cài đặt', title: 'Cài đặt: công ty, người dùng & phân quyền' }
    : hit ? { label: hit.module.label, title: hit.module.title }
    : (area ?? flat[0])
  // Thông báo mới gửi tới tôi → chuông + rung theo mức độ
  const mine = noticeNotes(s, user)
  const seen = useRef(Date.now())
  useEffect(() => {
    const fresh = s.notices.filter((n) => n.at > seen.current && (n.userId === user.id || n.role === user.role || (!n.userId && !n.role && !n.driverId)))
    if (fresh.length) { seen.current = Math.max(...fresh.map((n) => n.at)); const top = fresh.sort((a, b) => ['khan', 'cao', 'thuong'].indexOf(a.level) - ['khan', 'cao', 'thuong'].indexOf(b.level))[0]; chime(top.level); vibrate(top.level); toast(`${LEVEL[top.level].label}: ${top.title}${top.body ? ' – ' + top.body : ''}`, top.level === 'thuong' ? 'ok' : 'err'); void systemNotify(top) }
  }, [s.notices.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const alertCount = mine.filter((n) => !n.read).length
  const home = flat[0]?.to ?? '/owner/cai-dat'
  const allowed = (ok: boolean, el: React.ReactNode) => (ok ? el : <Navigate to={home} replace />)
  const P = (to: string) => { const a = NAV_AREAS.find((n) => n.to === to); return !!a && hienArea(a, hc) }
  const Pm = (to: string) => { const m = AREAS.flatMap((a) => a.modules ?? []).find((x) => x.to === to) as AreaModule | undefined; return !m || hienModule(m, hc) }

  const side = (
    <aside className={`side-light flex flex-col h-full transition-[width] duration-200 ${collapsed ? 'w-[60px]' : 'w-[212px] xl:w-[228px]'}`}>
      <div className={`flex items-center gap-3 min-h-[64px] py-1.5 mt-1 ${collapsed ? 'justify-center' : 'pl-3 pr-2 gap-2.5'}`}>
        {!collapsed && <LogoMark size={44} plate />}
        {!collapsed && <div className="leading-tight min-w-0 flex-1"><div className="font-extrabold tracking-wide text-ink text-[14px] xl:text-[15.5px] whitespace-nowrap">{BRAND.upper}</div><div className="text-[11px] xl:text-[12px] text-muted whitespace-nowrap">{BRAND.tagline}</div><div className="text-[10px] xl:text-[10.5px] text-muted">{BRAND.site}</div></div>}
        {collapsed && <button onClick={() => setCollapsed(false)} aria-label="Mở rộng menu" className="w-10 h-10 flex items-center justify-center rounded-full shrink-0"><Menu className="w-6 h-6" /></button>}
      </div>
      <nav className="flex-1 min-h-0 overflow-y-auto scroll-thin px-[5px] pb-2" aria-label="Menu chính">
        <SideNav items={items} path={loc.pathname} collapsed={collapsed} canSee={(m) => hienModule(m, hc)} />
      </nav>
      <button onClick={() => setCollapsed(!collapsed)} className={`hidden lg:flex items-center gap-3 h-12 mb-2 text-[14px] text-ink ${collapsed ? 'justify-center' : 'px-4'}`}>{collapsed ? <ChevronRight className="w-5 h-5" /> : <><ChevronLeft className="w-5 h-5" />Thu gọn</>}</button>
    </aside>
  )

  return (
    <div className="h-full flex ambient">
      <div className="hidden lg:block h-full shrink-0">{side}</div>
      {mobileOpen && <div className="lg:hidden fixed inset-0 z-50 flex"><div className="h-full max-w-[82vw]">{side}</div><div className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} /></div>}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        <header className="safe-top glass-bar shrink-0 relative z-30"><div className="h-[50px] xl:h-[54px] flex items-center gap-2 px-3 lg:px-[17px]">
          <button className="lg:hidden -ml-1 icon-btn" onClick={() => setMobileOpen(true)} aria-label="Mở menu"><Menu className="w-6 h-6" /></button>
          <CongTyChon chu={!!q?.chu} tenHienTai={s.tenant.name} />
          <div className="min-w-0 leading-tight"><h1 className="text-[16px] min-[400px]:text-[17px] xl:text-[20px] font-bold text-ink truncate" title={cur?.title}>{cur?.label ?? BRAND.name}</h1>{cur?.title && cur.title !== cur.label && <p className="hidden sm:block text-[12px] font-normal text-muted truncate">{cur.title}</p>}</div>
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
                <button onClick={() => nav('/owner/cai-dat', { viewTransition: true })} className="w-full text-left px-3 min-h-11 rounded-xl hover:bg-bg flex items-center gap-2"><Settings className="w-4 h-4" />Giao diện & tài khoản</button>
                {q?.vai_tro && <div className="px-3 py-1.5 text-[12px] text-muted">Vai trò: {q.vai_tro.ten}{q.mang?.length && !q.chu ? ' · Hạng mục: ' + q.mang.join(', ') : ''}</div>}
                <button onClick={async () => { xoaQuyen(); await logout(); nav('/login', { replace: true, viewTransition: true }) }} className="w-full text-left px-3 min-h-11 rounded-xl hover:bg-bg text-[#d9262c] flex items-center gap-2"><LogOut className="w-4 h-4" />Đăng xuất</button>
              </div>}
            </div>
          </div>
        </div></header>
        {isDemo() && <div className="shrink-0 px-3 lg:px-[17px] py-1.5 text-[12.5px] bg-[color-mix(in_srgb,var(--warn)_14%,transparent)] text-ink" role="status">Bản demo: toàn bộ số liệu là <b>DỮ LIỆU MẪU</b>, chỉ nằm trên máy này, không gửi lên máy chủ.</div>}
        <main className="flex-1 min-h-0 overflow-auto scroll-thin px-3 lg:px-[17px] pb-24">
          {hit && <div className="pt-1"><button type="button" onClick={() => nav(hit.area.to, { viewTransition: true })} className="inline-flex items-center gap-1.5 min-h-8 text-[12.5px] text-primary font-semibold"><ArrowLeft className="w-4 h-4" />{hit.area.label}</button></div>}
          <ErrorBoundary resetKey={loc.pathname}><Suspense fallback={<PageLoading />}><Routes>
            <Route index element={allowed(P('/owner'), <SxHome />)} />
            {NAV_AREAS.filter((a) => a.modules).map((a) => <Route key={a.id} path={a.to.replace('/owner/', '')} element={allowed(P(a.to), <AreaHub id={a.id} />)} />)}
            {Object.entries(PAGES).map(([k, Pg]) => <Route key={k} path={k + '/*'} element={allowed(Pm('/owner/' + k), <Pg />)} />)}
            {AREAS.flatMap((a) => a.modules ?? []).filter((m) => m.page && PAGES[m.page]).map((m) => { const Pg = PAGES[m.page!]; return <Route key={m.to} path={m.to.replace('/owner/', '') + '/*'} element={allowed(Pm(m.to), <Pg />)} /> })}
            <Route path="nhan-cong/*" element={<Navigate to="/owner/nhan-vien" replace />} />
            <Route path="san-xuat" element={<Navigate to="/owner/nhom-nhap-lieu" replace />} />
            <Route path="tai-chinh" element={<Navigate to="/owner/nhom-bao-cao" replace />} />
            <Route path="kho-chung" element={<Navigate to="/owner/nhom-danh-muc" replace />} />
            <Route path="cai-dat/*" element={<SettingsHub />} />
            <Route path="*" element={<Navigate to={home} replace />} />
          </Routes></Suspense></ErrorBoundary>
        </main>
      </div>
      <Notifications build={() => mine} open={notesOpen} onClose={() => setNotesOpen(false)} />
    </div>
  )
}
