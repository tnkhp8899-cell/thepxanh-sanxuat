// Kho chung + Cài đặt chung (cuối menu). Trang /owner/cai-dat/<tab> dùng lại bộ Cài đặt sẵn có.
import { Bell, BookMarked, Building2, DatabaseBackup, KeyRound, Layers, Settings2, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import type { AreaModule } from './types'

export const KHO_MODULES: AreaModule[] = [
  { to: '/owner/danh-muc-hang', label: 'Danh mục mã hàng', title: 'Danh mục mã hàng chung (theo nhóm/mảng)', desc: 'Dây, lưới hàn…; hàng nhập khẩu', icon: BookMarked, perm: ['m:cong-doan', 'm:kho-nvl'], group: 'Kho chung' },
]
export const CD_MODULES: AreaModule[] = [
  { to: '/owner/cai-dat/cong-ty', label: 'Thông tin công ty', title: 'Thông tin công ty', desc: 'Tên, MST, địa chỉ, logo trên phiếu in', icon: Building2, perm: ['m:cai-dat'], group: 'Công ty', muc: 'chu' },
  { to: '/owner/mang', label: 'Mảng & chia lãi', title: 'Mảng kinh doanh, phân bổ chi phí chung, tỷ lệ góp vốn', desc: 'Rọ đá (góp vốn), Nhập khẩu, Sale', icon: Layers, perm: ['m:cai-dat'], group: 'Công ty', muc: 'chu' },
  { to: '/owner/phan-quyen', label: 'Phân quyền', title: 'Phân quyền: vai trò, ma trận quyền, mảng được xem', desc: 'Vai trò mẫu + tự tạo, gán cho nhân viên', icon: ShieldCheck, perm: ['m:cai-dat'], group: 'Người dùng', muc: 'chu' },
  { to: '/owner/cai-dat/nguoi-dung', label: 'Tài khoản đăng nhập', title: 'Tài khoản đăng nhập', desc: 'Thêm, khoá, đặt lại mật khẩu', icon: KeyRound, perm: ['m:cai-dat'], group: 'Người dùng', muc: 'chu' },
  { to: '/owner/cai-dat/thong-bao', label: 'Thông báo', title: 'Thông báo', desc: 'Sự kiện, người nhận, kênh', icon: Bell, perm: ['m:tong-quan'], group: 'Người dùng', muc: 'tong-quan' },
  { to: '/owner/cai-dat-ns', label: 'Ca, xưởng & lương', title: 'Cài đặt nhân sự: ca, vị trí xưởng, đơn giá, BHXH, lương', desc: 'Giờ ca, vị trí xưởng, ngày công chuẩn, hoa hồng', icon: Settings2, perm: ['m:nhan-su'], group: 'Tham số' },
  { to: '/owner/tham-so', label: 'Tham số & hoá đơn', title: 'Tham số chung, định mức chi phí, loại mạ, hoá đơn', desc: 'Giá trị mặc định theo Excel xưởng', icon: SlidersHorizontal, perm: ['m:cai-dat', 'm:thu-chi'], group: 'Tham số' },
  { to: '/owner/cai-dat/sao-luu', label: 'Sao lưu', title: 'Sao lưu dữ liệu', desc: 'Máy chủ tự sao lưu 02:00 hằng ngày', icon: DatabaseBackup, perm: ['m:cai-dat'], group: 'Hệ thống', muc: 'chu' },
]
