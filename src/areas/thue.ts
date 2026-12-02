// THUẾ & HOÁ ĐƠN (tầng chung). Trang mục lớn = 4 thẻ (chi-so nhom=thue). Hoá đơn ra / vào gắn phiếu sẵn có, XML, QR, VAT tạm tính, xuất MISA / Fast.
// KHÔNG nộp thuế, KHÔNG OCR. Cấu hình (thuế suất thường dùng, kỳ kê khai, phần mềm kế toán) ở Tham số › Hoá đơn điện tử.
import { Calculator, FileDown, ReceiptText, ShoppingCart } from 'lucide-react'
import type { AreaModule } from './types'

export const THUE_MODULES: AreaModule[] = [
  { to: '/owner/hoa-don/ra', label: 'Hoá đơn bán ra', title: 'Hoá đơn bán ra', desc: 'Nhập tay / XML / QR, gắn phiếu xuất', icon: ReceiptText, perm: ['m:tong-quan'], group: 'Hoá đơn', muc: 'thue' },
  { to: '/owner/hoa-don/vao', label: 'Hoá đơn mua vào', title: 'Hoá đơn mua vào', desc: 'Nhập XML / QR, gắn phiếu nhập, phiếu chi', icon: ShoppingCart, perm: ['m:tong-quan'], group: 'Hoá đơn', muc: 'thue' },
  { to: '/owner/hoa-don/vat', label: 'VAT tạm tính', title: 'VAT tạm tính (tháng / quý)', desc: 'Đầu ra − đầu vào theo thuế suất', icon: Calculator, perm: ['m:tong-quan'], group: 'Thuế', muc: 'thue' },
  { to: '/owner/hoa-don/xuat', label: 'Xuất kế toán', title: 'Xuất file cho MISA / Fast', desc: 'CSV mở bằng Excel theo mẫu cột', icon: FileDown, perm: ['m:tong-quan'], group: 'Thuế', muc: 'thue' },
]
