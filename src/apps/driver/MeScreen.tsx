import { useNavigate } from 'react-router'
import { Bell, ListChecks, BarChart3, CalendarDays, ClipboardSignature, CloudUpload, FileText, IdCard, LogOut, Phone, Siren, Ticket, Truck, Volume2, Wallet, ClipboardCheck, Gauge, Award, FileBadge2, Landmark, HandCoins } from 'lucide-react'
import { useDriverBadges } from './DriverApp'
import { setPrefs, usePrefs } from '../../core/prefs'
import { Toggle } from '../../ui/kit'
import InstallGuide from '../../pwa/InstallGuide'
import { useDriverCtx } from './ctx'
import { maskAcc, payBank } from '../../modules/hr/payroll'
import { bankName } from '../../core/vietqr'
import { Header, SyncPill } from './parts'
import { logout, pendingCount, useDB } from '../../core/store'
import { driverStats } from '../../modules/drivers/service'
import { num, trieu, viDate, daysBetween, todayISO } from '../../core/format'
import { Group, Row } from '../../ui/kit'
import { AppGroup, AppearanceGroup } from '../../ui/settings'

export default function MeScreen() {
  const { s, driver, vehicle } = useDriverCtx()
  const slipWait = s.payslips.filter((p) => p.driverId === driver.id && p.status === 'gui').length, mb = payBank(s, driver.id), myBank = mb ? `${bankName(mb.bin)} ${maskAcc(mb.account)}` : ''
  const nav = useNavigate()
  const st = driverStats(s, driver)
  const pending = useDB(() => pendingCount())
  const b = useDriverBadges(), pr = usePrefs(), myTasks = s.tasks.filter((x) => x.driverId === driver?.id && x.status === 'open').length
  const licLeft = daysBetween(todayISO(), driver.licenseDue)
  return (
    <div>
      <Header title="Tôi" />
      <div className="px-3.5 space-y-4 pb-2">
        <div className="card rounded-2xl p-4 flex items-center gap-3.5 !shadow-[0_8px_30px_-12px_rgba(16,34,63,.25)]">
          <span className="w-14 h-14 rounded-full text-white text-xl font-bold flex items-center justify-center shrink-0" style={{ background: driver.avatarColor }}>{driver.name.split(' ').slice(-1)[0][0]}</span>
          <div className="flex-1 min-w-0"><div className="font-bold text-[17px] text-ink">{driver.name}</div><div className="text-[13px] text-muted flex items-center gap-1"><Phone className="w-3.5 h-3.5" />{driver.phone}</div><div className="text-[13px] text-muted flex items-center gap-1"><Truck className="w-3.5 h-3.5" />{vehicle?.plate} · {vehicle?.model}</div></div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[['Chuyến tháng', st.tripsMonth], ['Km đã chạy', num(st.km)], ['Đúng giờ', st.onTime == null ? '—' : st.onTime + '%']].map(([l, v]) => <div key={l as string} className="card py-3"><div className="text-[19px] font-bold text-primary">{v}</div><div className="text-[12px] text-muted">{l}</div></div>)}
        </div>
        <Group title="Việc của tôi">
          <Row icon={ListChecks} color="#7c3aed" title="Việc được giao" desc={myTasks ? `${myTasks} việc chưa xong` : 'Không có việc mới'} dot={myTasks > 0} onClick={() => nav('/driver/viec')} />
          <Row icon={ClipboardCheck} color="#16a34a" title="Kiểm tra xe trước chuyến" desc="11 mục an toàn, báo lỗi tạo lệnh sửa" onClick={() => nav('/driver/kiem-tra')} />
          <Row icon={Gauge} color="#1d5fe0" title="Giờ lái" desc="Liên tục, hôm nay, tuần · vi phạm" onClick={() => nav('/driver/gio-lai')} />
          <Row icon={Award} color="#ca8a04" title="Điểm lái an toàn" desc="Điểm tháng, bậc thưởng vào lương" onClick={() => nav('/driver/diem')} />
          <Row icon={FileBadge2} color="#0f766e" title="Giấy tờ xe" desc="Đăng ký, đăng kiểm, bảo hiểm – xem khi mất mạng" onClick={() => nav('/driver/giay-to')} />
          <Row icon={FileText} color="#1d5fe0" title="Lệnh điều xe" desc="7 ngày gần nhất, xem bản in" onClick={() => nav('/driver/lenh')} />
          <Row icon={ClipboardSignature} color="#c2410c" title="Tài sản trên xe" desc={b.sign ? `${b.sign} biên bản chờ ký` : 'Dụng cụ, phụ tùng, vật tư kê hàng'} dot={b.sign > 0} onClick={() => nav('/driver/tai-san')} />
          <Row icon={Wallet} color="#16a34a" title="Lương & phiếu lương" desc={slipWait ? `${slipWait} phiếu lương chờ bạn xác nhận` : 'Thu nhập, KPI, xác nhận / khiếu nại'} dot={slipWait > 0} onClick={() => nav('/driver/luong')} />
          <Row icon={Landmark} color="#0f766e" title="Tài khoản ngân hàng" desc={myBank ? `Nhận lương: ${myBank}` : 'Chưa có tài khoản đã xác minh'} dot={!myBank} onClick={() => nav('/driver/ngan-hang')} />
          <Row icon={HandCoins} color="#ea580c" title="Yêu cầu chi tiền" desc="Ứng tiền, mua đồ / hoàn chi, thanh toán lương" onClick={() => nav('/driver/tam-ung')} />
          <Row icon={CalendarDays} color="#0f766e" title="Nghỉ phép" desc="Xin nghỉ, xem đơn" onClick={() => nav('/driver/nghi-phep')} />
          <Row icon={BarChart3} color="#7b4ddb" title="Báo cáo của tôi" desc="Chuyến, km, dầu so định mức" onClick={() => nav('/driver/bao-cao')} />
          <Row icon={Ticket} color="#0891b2" title="Phí đường bộ ETC" onClick={() => nav('/driver/etc')} />
          <Row icon={Siren} color="#d9262c" title="Báo sự cố" onClick={() => nav('/driver/su-co')} />
          <Row icon={Bell} color="#ea580c" title="Thông báo" desc={b.unread ? `${b.unread} chưa đọc` : 'Đã đọc hết'} dot={b.unread > 0} onClick={() => nav('/driver/thong-bao')} />
        </Group>
        <Group title="Âm báo">
          <Row icon={Volume2} color="#1d5fe0" title="Âm báo & rung" desc="Khẩn: kêu to, rung dài · Thường: tiếng nhẹ" right={<Toggle on={pr.sound} onChange={(v) => setPrefs({ sound: v })} label="Âm báo" />} />
          <Row icon={Bell} color="#475569" title={`Giờ yên lặng ${pr.quietFrom}–${pr.quietTo}`} desc="Chỉ báo khẩn mới kêu" right={<Toggle on={pr.quiet} onChange={(v) => setPrefs({ quiet: v })} label="Giờ yên lặng" />} />
        </Group>
        <Group title="Công việc">
          <Row icon={CloudUpload} color={pending ? '#c2410c' : '#15803d'} title="Đồng bộ dữ liệu" dot={pending > 0} right={<SyncPill />} />
          <Row icon={IdCard} color={licLeft <= 30 ? '#d9262c' : '#1d5fe0'} title={`Bằng lái ${driver.licenseClass}`} desc={`Hạn ${viDate(driver.licenseDue)}${licLeft <= 30 ? ` · còn ${licLeft} ngày` : ''}`} dot={licLeft <= 30} />
          <Row icon={Wallet} color="#7b4ddb" title="Doanh thu chuyến tháng này" right={<b className="text-ink text-[14px]">{trieu(st.revenue)}</b>} />
        </Group>
        <AppearanceGroup />
        <AppGroup />
        <InstallGuide showApk />
        <p className="text-[12px] text-muted text-center">App tự cập nhật khi có bản mới, không cần cài lại. Nếu bạn đang nhập dở hoặc còn dữ liệu chờ gửi, app chờ xong mới cập nhật.</p>
        <Group>
          <Row icon={LogOut} color="#d9262c" danger title="Đăng xuất" onClick={async () => { await logout(); nav('/login', { replace: true, viewTransition: true }) }} />
        </Group>
      </div>
    </div>
  )
}
