import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router'
import { logout, syncNow } from '../../core/store'
import { Box, FileBarChart, ClipboardList, Wallet, UserRound, Sparkles } from 'lucide-react'
import TripsScreen from './TripsScreen'
import { usePrefs } from '../../core/prefs'
import { BUILD_ID } from '../../ui/settings'
import { useDriverCtx } from './ctx'
import { startGps, stopGps, retryGps, useGps, onArrive } from '../../modules/gps/tracker'
import { saveTripProgress } from '../../modules/trips/service'
import { autoRegisterPush, chime, installAudioUnlock, LEVEL, notify, vibrate } from '../../core/notify'
import { getDB } from '../../core/store'
import { toast } from '../../ui/kit'
import { useDriveWatch } from '../../modules/drive/watch'

const DeliveryScreen = lazy(() => import('./DeliveryScreen'))
const AssistantPanel = lazy(() => import('../../modules/ai/AssistantPanel'))
const CostScreen = lazy(() => import('./CostScreen'))
const IncidentScreen = lazy(() => import('./IncidentScreen'))
const MeScreen = lazy(() => import('./MeScreen'))
const ChatScreen = lazy(() => import('./ChatScreen'))
const TripHub = lazy(() => import('./TripHub'))
const ops = () => import('./OpsScreens')
const OrdersScreen = lazy(() => ops().then((m) => ({ default: m.OrdersScreen })))
const AdvanceScreen = lazy(() => ops().then((m) => ({ default: m.AdvanceScreen })))
const AssetScreen = lazy(() => ops().then((m) => ({ default: m.AssetScreen })))
const PayScreen = lazy(() => ops().then((m) => ({ default: m.PayScreen })))
const BankScreen = lazy(() => ops().then((m) => ({ default: m.BankScreen })))
const LeaveScreen = lazy(() => ops().then((m) => ({ default: m.LeaveScreen })))
const EtcScreen = lazy(() => ops().then((m) => ({ default: m.EtcScreen })))
const MyReportScreen = lazy(() => ops().then((m) => ({ default: m.MyReportScreen })))
const InspectScreen = lazy(() => import('./InspectScreen'))
const DriveScreen = lazy(() => import('./DriveScreen'))
const ScoreScreen = lazy(() => import('./DriveScreen').then((m) => ({ default: m.ScoreScreen })))
const DocsScreen = lazy(() => import('./DocsScreen'))
const NoticeScreen = lazy(() => ops().then((m) => ({ default: m.NoticeScreen })))
const TaskScreen = lazy(() => ops().then((m) => ({ default: m.TaskScreen })))

const TABS = [
  { to: '/driver', label: 'Chuyến', icon: Box, end: true },
  { to: '/driver/bao-cao', label: 'Báo cáo', icon: FileBarChart },
  { to: '/driver/chi-phi', label: 'Chi phí', icon: ClipboardList },
  { to: '/driver/tam-ung', label: 'Yêu cầu', icon: Wallet },
  { to: '/driver/toi', label: 'Tôi', icon: UserRound },
]
const Spin = () => <div className="py-16 flex justify-center" role="status" aria-label="Đang tải"><span className="w-7 h-7 rounded-full border-2 border-primary border-t-transparent animate-spin" /></div>

export default function DriverApp() {
  const { driver } = useDriverCtx()
  return driver ? <DriverShell /> : <NoProfile />
}
/** Tài khoản lái xe chưa có hồ sơ trên máy (đang tải lần đầu, hoặc chủ chưa gửi hồ sơ lên máy chủ). */
function NoProfile() {
  const nav = useNavigate()
  useEffect(() => { const t = setInterval(() => { void syncNow() }, 5000); return () => clearInterval(t) }, [])
  return <div className="min-h-full flex items-center justify-center p-6 bg-[#e9edf3]"><div className="card p-6 max-w-[380px] text-center">
    <span className="inline-block w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" role="status" aria-label="Đang tải" />
    <h1 className="text-[18px] font-bold text-ink mt-3">Đang tải hồ sơ lái xe…</h1>
    <p className="text-muted text-[13.5px] mt-1">Nếu chờ lâu: nhờ chủ / điều xe mở app quản trị (có mạng) để gửi hồ sơ của bạn lên, app sẽ tự cập nhật.</p>
    <button type="button" className="btn-ghost btn-md mt-4" onClick={async () => { await logout(); nav('/login', { replace: true }) }}>Đăng xuất</button>
  </div></div>
}
/** Số mục cần lái xe xử lý (chấm dỏ trên tab). */
export function useDriverBadges() {
  const { s, driver, user } = useDriverCtx()
  const sign = s.handovers.filter((h) => h.driverId === driver.id && !h.confirmedAt).length
  const settle = s.advances.filter((a) => a.driverId === driver.id && a.status === 'da_ung').length
  const unread = s.notices.filter((n) => !n.read && n.tenantId === s.tenant.id && (n.driverId === driver.id || n.userId === user.id)).length
  const chat = s.chats.filter((c) => c.driverId === driver.id && c.from === 'staff' && !c.readAt).length
  return { sign, settle, unread, chat }
}
function DriverShell() {
  const loc = useLocation(), { s, driver, vehicle } = useDriverCtx()
  useDriveWatch(s, driver, vehicle)
  // Tải sẵn ảnh giấy tờ xe về máy khi có mạng → xuất trình được cả khi mất sóng
  const docIds = vehicle ? s.vehicleDocs.filter((d) => d.vehicleId === vehicle.id).flatMap((d) => d.photoIds).join(',') : ''
  useEffect(() => { if (!docIds) return; const t = setTimeout(() => { void import('../../core/photos').then((m) => m.prefetchPhotos(docIds.split(','))) }, 4000); return () => clearTimeout(t) }, [docIds])
  const news = usePrefs().seenVersion !== BUILD_ID, b = useDriverBadges()
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  useEffect(() => { installAudioUnlock(); autoRegisterPush() }, [])
  // Trợ lý AI: nút nổi trên mọi màn hình + ô "Trợ lý AI" ở màn hình chính
  const [ai, setAi] = useState(false)
  useEffect(() => { const o = () => setAi(true); addEventListener('fp-open-ai', o); return () => removeEventListener('fp-open-ai', o) }, [])
  // Thông báo mới gửi tới tôi → âm báo + rung theo mức độ
  const seen = useRef(Date.now())
  useEffect(() => {
    const fresh = s.notices.filter((n) => n.at > seen.current && n.driverId === driver.id)
    if (fresh.length) { seen.current = Math.max(...fresh.map((n) => n.at)); const top = fresh.sort((a, c) => ['khan', 'cao', 'thuong'].indexOf(a.level) - ['khan', 'cao', 'thuong'].indexOf(c.level))[0]; chime(top.level); vibrate(top.level); toast(`${LEVEL[top.level].label}: ${top.title}`, top.level === 'thuong' ? 'ok' : 'err') }
  }, [s.notices.length]) // eslint-disable-line react-hooks/exhaustive-deps
  // Bản đồ không cài sẵn (giảm dung lượng cài đặt): khi có chuyến đang chạy và có mạng thì tải nền để dùng được lúc mất sóng
  const running = s.trips.some((t) => t.driverId === driver.id && t.status === 'running')
  useEffect(() => { if (!running || !navigator.onLine || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return; const t = setTimeout(() => { void import('../../ui/RouteMap').catch(() => {}) }, 6000); return () => clearTimeout(t) }, [running])
  // GPS điện thoại: bật khi đang chạy chuyến hoặc đang lái, tắt khi giao xong / tạm nghỉ
  const rt = s.trips.find((t) => t.driverId === driver.id && t.status === 'running'), dl = s.driveLogs.find((l) => l.driverId === driver.id && !l.end)
  const gpsV = rt?.vehicleId || dl?.vehicleId || (dl ? driver.vehicleId : undefined), gpsT = rt?.id || dl?.tripId
  const gd = rt && !rt.arrivedAt && rt.destLat != null && rt.destLng != null ? `${rt.destLat},${rt.destLng},${rt.geoRadiusM || 300}` : ''
  useEffect(() => { if (gpsV) { const [la, ln, r] = gd ? gd.split(',').map(Number) : []; startGps({ vehicleId: gpsV, tripId: gpsT, dest: gd ? { lat: la, lng: ln, r } : undefined }) } else stopGps() }, [gpsV, gpsT, gd])
  useEffect(() => { onArrive((tripId, dist) => {
    const t = getDB().trips.find((x) => x.id === tripId); if (!t || t.arrivedAt || t.status !== 'running') return
    saveTripProgress(tripId, { arrivedAt: Date.now(), arrivedBy: 'geofence' })
    for (const role of ['dispatcher', 'owner'] as const) notify({ tenantId: t.tenantId, role, level: 'thuong', title: `${driver.name} đã đến điểm giao (tự động)`, body: `${t.orderNo ?? t.code} · ${t.deliveryAddress || t.to} · cách điểm giao ${dist} m`, to: '/owner/dieu-khien' }, { local: false })
    chime('cao'); toast('Đã tới điểm giao – app tự báo cho điều xe')
  }); return () => onArrive(null) }, [driver.name])
  useEffect(() => () => stopGps(), [])
  const dot = (to: string) => (to === '/driver' ? b.chat > 0 : to === '/driver/toi' ? news || b.sign > 0 || b.unread > 0 : to === '/driver/tam-ung' ? b.settle > 0 : false)
  return (
    <div className="min-h-full bg-[#e9edf3] flex justify-center">
      <div className="w-full max-w-[440px] min-h-full bg-white relative flex flex-col shadow-[0_0_30px_rgba(0,0,0,.06)]">
        {gpsV && <GpsBar />}
        <main key={loc.pathname} className="flex-1 pb-[76px] fade-in">
          <Suspense fallback={<Spin />}>
            <Routes>
              <Route index element={<TripsScreen />} />
              <Route path="giao-hang" element={<DeliveryScreen />} />
              <Route path="giao-hang/:id" element={<DeliveryScreen />} />
              <Route path="chi-phi" element={<CostScreen />} />
              <Route path="su-co" element={<IncidentScreen />} />
              <Route path="toi" element={<MeScreen />} />
              <Route path="lenh" element={<OrdersScreen />} />
              <Route path="lenh/:id" element={<OrdersScreen />} />
              <Route path="cham-cong" element={<Navigate to="/driver/bao-cao" replace />} />
              <Route path="tam-ung" element={<AdvanceScreen />} />
              <Route path="tai-san" element={<AssetScreen />} />
              <Route path="luong" element={<PayScreen />} />
              <Route path="ngan-hang" element={<BankScreen />} />
              <Route path="nghi-phep" element={<LeaveScreen />} />
              <Route path="etc" element={<EtcScreen />} />
              <Route path="bao-cao" element={<MyReportScreen />} />
              <Route path="thong-bao" element={<NoticeScreen />} />
              <Route path="viec" element={<TaskScreen />} />
              <Route path="kiem-tra" element={<InspectScreen />} />
              <Route path="gio-lai" element={<DriveScreen />} />
              <Route path="diem" element={<ScoreScreen />} />
              <Route path="giay-to" element={<DocsScreen />} />
              <Route path="chat" element={<ChatScreen />} />
              <Route path="chay-xe" element={<TripHub />} />
            </Routes>
          </Suspense>
        </main>
        {!ai && !/\/(chat$|giao-hang)/.test(loc.pathname) && <button type="button" data-testid="driver-ai-fab" onClick={() => setAi(true)} aria-label="Mở trợ lý AI" title="Trợ lý AI" style={{ background: 'linear-gradient(135deg,#8b5cf6,#1d6ff2)', boxShadow: '0 8px 22px rgba(29,111,242,.35)' }} className="fixed z-40 w-12 h-12 rounded-full grid place-items-center text-white bottom-[calc(env(safe-area-inset-bottom)+70px)] right-[max(14px,calc(50vw-206px))]"><Sparkles className="w-6 h-6" /></button>}
        {ai && <Suspense fallback={null}><AssistantPanel open={ai} onClose={() => setAi(false)} from="fab" /></Suspense>}
        <nav className="fixed bottom-0 w-full max-w-[440px] bg-white border-t border-line grid grid-cols-5 z-40 pb-[env(safe-area-inset-bottom)]" aria-label="Điều hướng chính">
          {TABS.map((t) => (
            <NavLink viewTransition key={t.to} to={t.to} end={t.end} className={({ isActive }) => `flex flex-col items-center gap-1 pt-2.5 pb-2 min-h-[58px] text-[12px] ${isActive ? 'text-primary font-semibold tab-on' : 'text-[#2b3445]'}`}>
              {({ isActive }) => <><span className="relative"><t.icon className="w-[22px] h-[22px] tab-ic" strokeWidth={isActive ? 2.2 : 1.7} fill={isActive ? 'rgba(29,95,224,.15)' : 'none'} />{dot(t.to) && <i className="new-dot" aria-label="Có việc cần làm" />}</span>{t.label}</>}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}

/** Dải nhỏ trên cùng: đang chia sẻ vị trí với chủ xe (hoặc nhắc bật vị trí). */
function GpsBar() {
  const g = useGps(), t = g.lastSent ? new Date(g.lastSent).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''
  if (g.denied || (g.err && !g.lastFix)) return <div data-testid="gps-bar" className="flex items-center gap-2 px-3.5 py-1.5 text-[12.5px] bg-[#fdecec] text-[#b42318]"><span className="flex-1">{g.denied ? 'Chưa cho phép vị trí – chủ xe không thấy xe trên bản đồ.' : g.err}</span><button type="button" className="underline font-semibold min-h-8" onClick={retryGps}>Bật vị trí</button></div>
  return <div data-testid="gps-bar" className="flex items-center gap-1.5 px-3.5 py-1 text-[12px] bg-[#e8f6ec] text-[#15803d]"><span className="w-2 h-2 rounded-full bg-[#22a447] animate-pulse" />Đang chia sẻ vị trí với chủ xe{t ? ` · gửi lúc ${t}` : ''}{g.queued > 0 && !navigator.onLine ? ` · ${g.queued} điểm chờ có sóng` : ''}</div>
}
