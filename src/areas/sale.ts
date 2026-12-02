// HẠNG MỤC Sale bán hàng: bán MỌI loại hàng (tự sản xuất, nhập khẩu, mua về bán lại) — dùng lại trang có sẵn (page), dữ liệu gắn hạng mục Sale.
// Danh mục hàng chung ở Kho chung; lãi gộp theo mặt hàng / nhóm / hạng mục ở Tài chính › Lãi lỗ › Lãi gộp.
import { BookMarked, Handshake, Package } from 'lucide-react'
import type { AreaModule } from './types'
export const SALE_MODULES: AreaModule[] = [
  { to: '/owner/sale-don', page: 'don-hang', muc: 'don-hang', label: 'Đơn bán hàng', title: 'Đơn bán hàng (mọi loại hàng)', desc: 'Một đơn gồm hàng tự SX, hàng nhập, hàng mua về', icon: Handshake, perm: ['m:lenh-sx', 'm:thanh-pham'], group: 'Bán hàng' },
  { to: '/owner/sale-kho', page: 'thanh-pham', muc: 'thanh-pham', label: 'Nhập hàng mua & xuất giao', title: 'Kho hàng bán: nhập hàng mua, xuất giao khách', desc: 'Nhập hàng mua (NCC + giá mua), xuất giao theo đơn', icon: Package, perm: ['m:thanh-pham'], group: 'Bán hàng' },
  { to: '/owner/sale-danh-muc', page: 'danh-muc-hang', muc: 'danh-muc-hang', label: 'Danh mục hàng bán', title: 'Danh mục hàng bán: nhóm, ĐVT, giá bán, giá vốn', desc: 'Nhóm hàng & thuộc tính tự thêm, giá bán / giá vốn riêng', icon: BookMarked, perm: ['m:cong-doan', 'm:kho-nvl'], group: 'Danh mục' },
]
