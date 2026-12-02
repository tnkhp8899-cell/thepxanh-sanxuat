// TẦNG CHUNG — đối tác, tiền và danh mục mã hàng dùng chung cho mọi mảng (Rọ đá, Nhập khẩu, Sale…).
import { BookMarked, Landmark, SlidersHorizontal, Truck, Users } from 'lucide-react'
import type { AreaModule } from './types'

export const TC_MODULES: AreaModule[] = [
  { to: '/owner/khach-hang', label: 'Khách hàng', title: 'Khách hàng & công nợ phải thu', desc: 'Một danh sách khách cho mọi mảng, sale phụ trách', icon: Users, perm: ['m:lenh-sx', 'm:thanh-pham', 'm:thu-chi'], group: 'Đối tác' },
  { to: '/owner/ncc', label: 'Nhà cung cấp', title: 'Nhà cung cấp & công nợ phải trả', desc: 'NCC dây/vật tư/hàng nhập, phải trả = nhập − đã trả', icon: Truck, perm: ['m:kho-nvl'], group: 'Đối tác' },
  { to: '/owner/thu-chi', label: 'Thu chi & sổ quỹ', title: 'Thu chi, sổ quỹ', desc: 'Phiếu thu khách, chi NCC/vật tư/lương/ứng, nhiều quỹ', icon: Landmark, perm: ['m:thu-chi'], group: 'Tiền' },
  { to: '/owner/danh-muc-hang', label: 'Danh mục mã hàng', title: 'Danh mục mã hàng chung (theo nhóm/mảng)', desc: 'Rọ đá: dây, lưới hàn…; hàng nhập khẩu', icon: BookMarked, perm: ['m:cong-doan', 'm:kho-nvl'], group: 'Danh mục' },
  { to: '/owner/tham-so', label: 'Tham số & hoá đơn', title: 'Tham số chung, định mức chi phí, loại mạ, hoá đơn', desc: 'Giá trị mặc định theo Excel xưởng; sửa khi chính sách đổi', icon: SlidersHorizontal, perm: ['m:cai-dat', 'm:thu-chi'], group: 'Danh mục' },
]
