// HẠNG MỤC Nhập khẩu (riêng của chủ, tách lãi lỗ với Rọ đá): lô hàng, chi phí lô, giá vốn lô, nhập kho thành phẩm.
import { Ship } from 'lucide-react'
import type { AreaModule } from './types'
export const NK_MODULES: AreaModule[] = [
  { to: '/owner/nk-lo', label: 'Lô hàng nhập', title: 'Lô hàng nhập khẩu: hàng, chi phí, giá vốn', desc: 'Tiền hàng × tỷ giá + chi phí phân bổ → giá vốn lô', icon: Ship, perm: ['m:tong-quan'], group: 'Nhập khẩu', muc: 'nhap-khau' },
]
