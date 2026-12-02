// TẦNG CHUNG — Tài chính: khách, NCC, thu chi & quỹ (gắn hạng mục), kết quả kinh doanh từng hạng mục, đầu tư.
import { Landmark, PiggyBank, TrendingUp, Truck, Users } from 'lucide-react'
import type { AreaModule } from './types'

export const TC_MODULES: AreaModule[] = [
  { to: '/owner/ket-qua', label: 'Lãi lỗ theo hạng mục', title: 'Kết quả kinh doanh từng hạng mục, phân bổ chi phí chung', desc: 'Toàn công ty + từng hạng mục, khoá sổ tháng', icon: TrendingUp, perm: ['m:tong-quan'], group: 'Báo cáo', muc: 'tong-quan' },
  { to: '/owner/dau-tu', label: 'Quản lý đầu tư', title: 'Quản lý đầu tư: vốn, khấu hao, ROI, hoàn vốn', desc: 'Máy, nhà xưởng, xe, lô hàng – xanh/vàng/đỏ', icon: PiggyBank, perm: ['m:tong-quan'], group: 'Báo cáo' },
  { to: '/owner/thu-chi', label: 'Thu chi & sổ quỹ', title: 'Thu chi, sổ quỹ', desc: 'Phiếu thu/chi theo hạng mục hoặc chi phí chung', icon: Landmark, perm: ['m:thu-chi'], group: 'Tiền' },
  { to: '/owner/khach-hang', label: 'Khách hàng', title: 'Khách hàng & công nợ phải thu', desc: 'Một danh sách khách cho mọi hạng mục', icon: Users, perm: ['m:lenh-sx', 'm:thanh-pham', 'm:thu-chi'], group: 'Khách & NCC' },
  { to: '/owner/ncc', label: 'Nhà cung cấp', title: 'Nhà cung cấp & công nợ phải trả', desc: 'Phải trả = nhập − đã trả', icon: Truck, perm: ['m:kho-nvl'], group: 'Khách & NCC' },
]
