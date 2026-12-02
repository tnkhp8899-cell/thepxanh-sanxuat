// TẦNG HẠNG MỤC — sản xuất (rọ đá ở dự án này). Khách, NCC, thu chi, nhân sự ở tầng chung (nhan-su.ts, tai-chinh.ts). Sắp theo luồng.
import { CalendarRange, ClipboardList, Cog, FileText, Handshake, Package, Recycle, ShieldCheck, Warehouse, Workflow } from 'lucide-react'
import type { AreaModule } from './types'

export const SX_MODULES: AreaModule[] = [
  { to: '/owner/kho-day', label: 'Kho dây & NVL', title: 'Kho dây theo mã dây (giá bình quân)', desc: 'Phiếu nhập theo NCC, xuất, tồn, giá BQ, gộp loại mạ', icon: Warehouse, perm: ['m:kho-nvl'], group: '1. Đầu vào' },
  { to: '/owner/gia-cong', label: 'Dây gia công', title: 'Sổ dây gia công theo từng khách', desc: 'Nhận, đã dùng, còn lại — không tính vào kho công ty', icon: Recycle, perm: ['m:kho-nvl'], group: '1. Đầu vào' },
  { to: '/owner/cong-doan', label: 'Quy cách & định mức', title: 'Quy cách, định mức dây, công đoạn & sản phẩm', desc: 'BOM dây theo vai trò, công đoạn trừ kho', icon: Workflow, perm: ['m:cong-doan'], group: '2. Sản xuất' },
  { to: '/owner/lenh-sx', label: 'Lệnh sản xuất', title: 'Lệnh sản xuất & báo sản lượng', desc: 'Tạo lệnh, báo sản lượng → tự trừ dây + nhập TP', icon: ClipboardList, perm: ['m:lenh-sx'], group: '2. Sản xuất' },
  { to: '/owner/ke-hoach', label: 'Kế hoạch sản xuất', title: 'Kế hoạch sản xuất', desc: 'Kế hoạch tuần theo lệnh', icon: CalendarRange, perm: ['m:ke-hoach'], group: '2. Sản xuất' },
  { to: '/owner/chat-luong', label: 'Chất lượng (QC)', title: 'Kiểm tra chất lượng (QC)', desc: 'Phiếu kiểm, đạt / không đạt theo lệnh', icon: ShieldCheck, perm: ['m:chat-luong'], group: '2. Sản xuất' },
  { to: '/owner/thanh-pham', label: 'Thành phẩm & giao hàng', title: 'Kho thành phẩm & giao hàng', desc: 'Tồn TP, phiếu xuất giao khách theo đơn, in biên bản', icon: Package, perm: ['m:thanh-pham'], group: '3. Đầu ra' },
  { to: '/owner/don-hang', label: 'Đơn hàng', title: 'Đơn hàng sản xuất', desc: 'Đơn bán / gia công rọ đá, sale cố định theo khách', icon: Handshake, perm: ['m:lenh-sx', 'm:thanh-pham'], group: '3. Đầu ra' },
  { to: '/owner/bao-cao', label: 'Giá vốn & báo cáo', title: 'Giá vốn, chênh lệch cuối tháng & báo cáo', desc: 'Giá vốn định mức, lương + điện cuối tháng', icon: FileText, perm: ['m:bao-cao'], group: '4. Giá vốn' },
  { to: '/owner/may-moc', label: 'Máy móc & bảo trì', title: 'Máy móc & bảo trì', desc: 'Danh sách máy, trạng thái, lịch bảo trì', icon: Cog, perm: ['m:may-moc'], group: '5. Nguồn lực' },
]
