// Phân quyền nhiều cấp: chủ/quản trị, quản lý, kế toán–thủ kho, quản đốc, công nhân. Ma trận mặc định, chủ có thể chỉnh (lưu theo doanh nghiệp).
// Giữ mã vai trò của khung gốc (owner/manager/accountant/dispatcher/driver) để máy chủ dùng lại được; chỉ đổi tên hiển thị.
import type { Role, Tenant, User } from './types'

export const ROLE_LABEL: Record<Role, string> = { owner: 'Chủ / Quản trị', manager: 'Quản lý', accountant: 'Kế toán / Thủ kho', dispatcher: 'Quản đốc / Tổ trưởng', driver: 'Công nhân' }
export const ROLE_COLOR: Record<Role, string> = { owner: '#7c3aed', manager: '#0f766e', accountant: '#b45309', dispatcher: '#1d5fe0', driver: '#475569' }
/** Quyền: mở màn hình (m:…) hoặc thao tác (a:…). */
export const PERMS: { key: string; label: string; group: string }[] = [
  { key: 'm:tong-quan', label: 'Tổng quan', group: 'Điều hành' }, { key: 'm:canh-bao', label: 'Cảnh báo & nhắc việc', group: 'Điều hành' },
  { key: 'm:lenh-sx', label: 'Lệnh sản xuất', group: 'Sản xuất' }, { key: 'm:ke-hoach', label: 'Kế hoạch sản xuất', group: 'Sản xuất' }, { key: 'm:cong-doan', label: 'Công đoạn, quy cách & định mức', group: 'Sản xuất' },
  { key: 'm:kho-nvl', label: 'Kho nguyên vật liệu', group: 'Kho' }, { key: 'm:thanh-pham', label: 'Kho thành phẩm', group: 'Kho' },
  { key: 'm:may-moc', label: 'Máy móc & bảo trì', group: 'Nguồn lực' },
  { key: 'm:chat-luong', label: 'Chất lượng (QC)', group: 'Chất lượng' },
  { key: 'm:thu-chi', label: 'Thu chi, sổ quỹ & công nợ', group: 'Tài chính' },
  { key: 'm:nhan-su', label: 'Nhân sự, chấm công, giao việc', group: 'Nhân sự' }, { key: 'm:luong', label: 'Lương & ứng tiền', group: 'Nhân sự' },
  { key: 'm:bao-cao', label: 'Báo cáo', group: 'Báo cáo' },
  { key: 'm:danh-muc', label: 'Danh mục', group: 'Cài đặt' }, { key: 'm:nhap-du-lieu', label: 'Nhập dữ liệu Excel/CSV', group: 'Cài đặt' }, { key: 'm:cai-dat', label: 'Tham số & cài đặt', group: 'Cài đặt' },
  { key: 'a:lenh-sx', label: 'Tạo / duyệt / huỷ lệnh sản xuất', group: 'Thao tác' }, { key: 'a:kho', label: 'Lập phiếu nhập / xuất kho', group: 'Thao tác' },
  { key: 'a:qc', label: 'Ghi kết quả kiểm tra chất lượng', group: 'Thao tác' }, { key: 'a:cong-doan', label: 'Sửa công đoạn, quy cách, định mức', group: 'Thao tác' },
  { key: 'a:catalog', label: 'Sửa / xoá danh mục', group: 'Thao tác' }, { key: 'a:users', label: 'Quản lý người dùng & phân quyền', group: 'Thao tác' }, { key: 'a:export', label: 'Xuất Excel / in chứng từ', group: 'Thao tác' },
]
const ALL = PERMS.map((p) => p.key)
export const DEFAULT_PERMS: Record<Role, string[]> = {
  owner: ALL,
  manager: ALL.filter((k) => !['a:users', 'm:cai-dat', 'm:nhap-du-lieu'].includes(k)),
  accountant: ['m:tong-quan', 'm:canh-bao', 'm:lenh-sx', 'm:kho-nvl', 'm:thanh-pham', 'm:thu-chi', 'm:nhan-su', 'm:luong', 'm:bao-cao', 'm:danh-muc', 'm:nhap-du-lieu', 'a:kho', 'a:catalog', 'a:export'],
  dispatcher: ['m:tong-quan', 'm:canh-bao', 'm:nhan-su', 'm:lenh-sx', 'm:ke-hoach', 'm:cong-doan', 'm:kho-nvl', 'm:thanh-pham', 'm:may-moc', 'm:chat-luong', 'm:bao-cao', 'a:lenh-sx', 'a:qc', 'a:export'],
  driver: [],
}
export const permsOf = (t: Tenant | undefined, role: Role) => role === 'owner' ? ALL : t?.perms?.[role] ?? DEFAULT_PERMS[role]
export const can = (t: Tenant | undefined, u: User | null | undefined, key: string) => !!u && permsOf(t, u.role).includes(key)
export const isStaff = (role?: Role) => !!role && role !== 'driver'
