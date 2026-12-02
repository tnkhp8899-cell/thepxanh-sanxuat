// TẦNG CHUNG — Nhân sự toàn công ty (mọi hạng mục): hồ sơ, giao việc, chấm công, lương, ứng tiền. Cài đặt ca/lương ở Cài đặt chung.
import { CalendarCheck, ClipboardCheck, HandCoins, HardHat, UserRound, Wallet } from 'lucide-react'
import type { AreaModule } from './types'

export const NS_MODULES: AreaModule[] = [
  { to: '/owner/nhan-vien', label: 'Hồ sơ nhân viên', title: 'Hồ sơ nhân viên toàn công ty', desc: 'Bộ phận, hạng mục + tỷ lệ chia công, kiểu lương', icon: UserRound, perm: ['m:nhan-su'], group: 'Nhân sự' },
  { to: '/owner/an-toan', label: 'An toàn lao động', title: 'An toàn lao động: HĐLĐ, BHXH, khám SK, huấn luyện, BHLĐ, tai nạn', desc: 'Hạn HĐLĐ, BHXH báo tăng/giảm, BHLĐ, sổ tai nạn', icon: HardHat, perm: ['m:nhan-su'], group: 'Nhân sự', muc: 'nhan-vien' },
  { to: '/owner/giao-viec', label: 'Giao việc', title: 'Giao việc hằng ngày', desc: 'Việc theo lệnh/công đoạn hoặc việc chung', icon: ClipboardCheck, perm: ['m:nhan-su', 'm:lenh-sx'], group: 'Nhân sự' },
  { to: '/owner/cham-cong', label: 'Chấm công', title: 'Chấm công (GPS + ca)', desc: 'Bảng công tháng, cờ muộn/sớm/xa xưởng', icon: CalendarCheck, perm: ['m:nhan-su'], group: 'Nhân sự' },
  { to: '/owner/luong', label: 'Lương tháng', title: 'Lương tháng & chốt lương', desc: 'Tạm tính, thưởng/phạt, chốt → phiếu chi lương', icon: Wallet, perm: ['m:nhan-su'], group: 'Lương' },
  { to: '/owner/ung-tien', label: 'Ứng tiền', title: 'Ứng tiền: duyệt, chi, trừ lương', desc: 'Duyệt / từ chối, chi tiền, trừ vào lương', icon: HandCoins, perm: ['m:nhan-su'], group: 'Lương' },
]
