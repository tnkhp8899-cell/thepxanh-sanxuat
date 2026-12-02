// Mọi thứ của ngành sản xuất (rọ đá ở dự án này) nằm trong mục lớn này — sắp theo luồng: Đầu vào → Sản xuất → Đầu ra → Tài chính → Nguồn lực → Báo cáo.
import { CalendarRange, ClipboardList, Cog, FileText, Handshake, Landmark, Package, Recycle, ShieldCheck, Truck, UsersRound, Warehouse, Workflow } from 'lucide-react'
import type { AreaModule } from './types'

export const SX_MODULES: AreaModule[] = [
  { to: '/owner/ncc', label: 'Nhà cung cấp', title: 'Nhà cung cấp & công nợ phải trả', desc: 'NCC dây/vật tư, phải trả = nhập − đã trả', icon: Truck, perm: ['m:kho-nvl'], group: '1. Đầu vào' },
  { to: '/owner/kho-day', label: 'Kho dây & NVL', title: 'Kho dây theo mã dây (giá bình quân)', desc: 'Phiếu nhập theo NCC, xuất, tồn, giá BQ, gộp loại mạ', icon: Warehouse, perm: ['m:kho-nvl'], group: '1. Đầu vào' },
  { to: '/owner/gia-cong', label: 'Dây gia công', title: 'Sổ dây gia công theo từng khách', desc: 'Nhận, đã dùng, còn lại — không tính vào kho công ty', icon: Recycle, perm: ['m:kho-nvl'], group: '1. Đầu vào' },
  { to: '/owner/cong-doan', label: 'Quy cách & định mức', title: 'Quy cách, định mức dây, công đoạn & sản phẩm', desc: 'BOM dây theo vai trò, công đoạn trừ kho', icon: Workflow, perm: ['m:cong-doan'], group: '2. Sản xuất' },
  { to: '/owner/lenh-sx', label: 'Lệnh sản xuất', title: 'Lệnh sản xuất & báo sản lượng', desc: 'Tạo lệnh, báo sản lượng → tự trừ dây + nhập TP', icon: ClipboardList, perm: ['m:lenh-sx'], group: '2. Sản xuất' },
  { to: '/owner/ke-hoach', label: 'Kế hoạch sản xuất', title: 'Kế hoạch sản xuất', desc: 'Kế hoạch tuần theo lệnh', icon: CalendarRange, perm: ['m:ke-hoach'], group: '2. Sản xuất' },
  { to: '/owner/chat-luong', label: 'Chất lượng (QC)', title: 'Kiểm tra chất lượng (QC)', desc: 'Phiếu kiểm, đạt / không đạt theo lệnh', icon: ShieldCheck, perm: ['m:chat-luong'], group: '2. Sản xuất' },
  { to: '/owner/thanh-pham', label: 'Thành phẩm & giao hàng', title: 'Kho thành phẩm & giao hàng', desc: 'Tồn TP, phiếu xuất giao khách theo đơn, in biên bản', icon: Package, perm: ['m:thanh-pham'], group: '3. Đầu ra' },
  { to: '/owner/don-hang', label: 'Đơn hàng & khách', title: 'Đơn hàng, khách hàng & công nợ phải thu', desc: 'Đơn bán / gia công, sale cố định, công nợ khách', icon: Handshake, perm: ['m:lenh-sx', 'm:thanh-pham'], group: '3. Đầu ra' },
  { to: '/owner/thu-chi', label: 'Thu chi & sổ quỹ', title: 'Thu chi, sổ quỹ', desc: 'Phiếu thu khách, chi NCC/vật tư/lương, nhiều quỹ', icon: Landmark, perm: ['m:thu-chi'], group: '4. Tài chính' },
  { to: '/owner/bao-cao', label: 'Giá vốn & báo cáo', title: 'Giá vốn, chênh lệch cuối tháng & báo cáo', desc: 'Giá vốn định mức, lương + điện cuối tháng', icon: FileText, perm: ['m:bao-cao'], group: '4. Tài chính' },
  { to: '/owner/nhan-cong', label: 'Nhân công & ca', title: 'Nhân công & ca làm', desc: 'Tổ, ca, trưởng ca, sản lượng ca', icon: UsersRound, perm: ['m:nhan-cong'], group: '5. Nhân sự & nguồn lực' },
  { to: '/owner/may-moc', label: 'Máy móc & bảo trì', title: 'Máy móc & bảo trì', desc: 'Danh sách máy, trạng thái, lịch bảo trì', icon: Cog, perm: ['m:may-moc'], group: '5. Nhân sự & nguồn lực' },
]
