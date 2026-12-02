// TẦNG CHUNG — Nhân sự toàn công ty (mọi bộ phận/mảng): hồ sơ, giao việc, chấm công, lương, ứng tiền.
import { CalendarCheck, ClipboardCheck, Settings2, UserRound } from 'lucide-react'
import type { AreaModule } from './types'

export const NS_MODULES: AreaModule[] = [
  { to: '/owner/nhan-vien', label: 'Hồ sơ nhân viên', title: 'Hồ sơ nhân viên toàn công ty', desc: 'Bộ phận, mảng phụ trách, kiểu lương, tài khoản app', icon: UserRound, perm: ['m:nhan-su'], group: 'Nhân sự' },
  { to: '/owner/giao-viec', label: 'Giao việc', title: 'Giao việc hằng ngày', desc: 'Việc theo lệnh/công đoạn hoặc việc chung, theo dõi xong', icon: ClipboardCheck, perm: ['m:nhan-su', 'm:lenh-sx'], group: 'Nhân sự' },
  { to: '/owner/cham-cong', label: 'Chấm công', title: 'Chấm công (GPS + ca)', desc: 'Bảng công tháng, cờ muộn/sớm/xa xưởng, sửa công', icon: CalendarCheck, perm: ['m:nhan-su'], group: 'Nhân sự' },
  // ĐỢT 3: { to: '/owner/luong', label: 'Lương', title: 'Lương tháng & chốt lương', desc: 'Công + sản lượng / cố định / lương cứng + hoa hồng', icon: Wallet, perm: ['m:luong'], group: 'Lương' },
  // ĐỢT 3: { to: '/owner/ung-tien', label: 'Ứng tiền', title: 'Duyệt ứng tiền', desc: 'Duyệt / từ chối, chi tiền, trừ vào lương tháng', icon: HandCoins, perm: ['m:luong'], group: 'Lương' },
  { to: '/owner/cai-dat-ns', label: 'Ca, xưởng & đơn giá', title: 'Cài đặt nhân sự: ca, vị trí xưởng, đơn giá, BHXH', desc: 'Giờ ca, đặt vị trí xưởng, đơn giá sản lượng, cấu hình lương', icon: Settings2, perm: ['m:nhan-su'], group: 'Cài đặt' },
]
