// Mọi thứ liên quan rọ đá nằm trong mục lớn này — dễ kiểm soát, không rải ra menu chính.
import { CalendarRange, ClipboardList, Cog, FileText, Handshake, Package, Recycle, ShieldCheck, UsersRound, Warehouse, Workflow } from 'lucide-react'
import type { AreaModule } from './types'

export const SX_MODULES: AreaModule[] = [
  { to: '/owner/don-hang', label: 'Đơn hàng & khách', title: 'Đơn hàng, khách hàng & sale phụ trách', desc: 'Đơn bán / gia công, sale cố định lúc lập đơn', icon: Handshake, perm: ['m:lenh-sx', 'm:thanh-pham'], group: 'Kinh doanh & sản xuất' },
  { to: '/owner/lenh-sx', label: 'Lệnh sản xuất', title: 'Lệnh sản xuất & báo sản lượng ca', desc: 'Tạo lệnh, tiến độ, trưởng ca báo sản lượng', icon: ClipboardList, perm: ['m:lenh-sx'], group: 'Kinh doanh & sản xuất' },
  { to: '/owner/ke-hoach', label: 'Kế hoạch sản xuất', title: 'Kế hoạch sản xuất', desc: 'Kế hoạch tuần theo lệnh', icon: CalendarRange, perm: ['m:ke-hoach'], group: 'Kinh doanh & sản xuất' },
  { to: '/owner/cong-doan', label: 'Quy cách & định mức', title: 'Công đoạn, quy cách sản phẩm & định mức', desc: 'Công đoạn, quy cách rọ đá / lưới hàn, định mức dây', icon: Workflow, perm: ['m:cong-doan'], group: 'Kinh doanh & sản xuất' },
  { to: '/owner/kho-day', label: 'Kho dây & NVL', title: 'Kho dây theo mã dây (giá bình quân)', desc: 'Nhập – xuất – tồn, giá BQ từng mã, gộp theo loại mạ', icon: Warehouse, perm: ['m:kho-nvl'], group: 'Kho' },
  { to: '/owner/gia-cong', label: 'Dây gia công', title: 'Sổ dây gia công theo từng khách', desc: 'Nhận, đã dùng, còn lại — không tính vào kho công ty', icon: Recycle, perm: ['m:kho-nvl'], group: 'Kho' },
  { to: '/owner/thanh-pham', label: 'Thành phẩm', title: 'Kho thành phẩm & giao hàng', desc: 'Tồn thành phẩm, phiếu xuất kho kiêm biên bản giao hàng', icon: Package, perm: ['m:thanh-pham'], group: 'Kho' },
  { to: '/owner/may-moc', label: 'Máy móc & bảo trì', title: 'Máy móc & bảo trì', desc: 'Danh sách máy, trạng thái, lịch bảo trì', icon: Cog, perm: ['m:may-moc'], group: 'Nguồn lực & chất lượng' },
  { to: '/owner/nhan-cong', label: 'Nhân công & ca', title: 'Nhân công & ca làm', desc: 'Tổ, ca, trưởng ca, sản lượng ca', icon: UsersRound, perm: ['m:nhan-cong'], group: 'Nguồn lực & chất lượng' },
  { to: '/owner/chat-luong', label: 'Chất lượng (QC)', title: 'Kiểm tra chất lượng (QC)', desc: 'Phiếu kiểm, đạt / không đạt theo quy cách', icon: ShieldCheck, perm: ['m:chat-luong'], group: 'Nguồn lực & chất lượng' },
  { to: '/owner/bao-cao', label: 'Giá vốn & báo cáo', title: 'Giá vốn, chênh lệch cuối tháng & báo cáo', desc: 'Giá vốn định mức, lương + điện cuối tháng', icon: FileText, perm: ['m:bao-cao'], group: 'Báo cáo' },
]
