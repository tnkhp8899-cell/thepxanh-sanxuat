// Menu 7 nhóm theo file Excel nghiệp vụ v2 (docs/excel-goc, không đưa vào git). Dùng lại trang có sẵn (đường dẫn tới đúng tab), chỉ thêm trang cho phần file có mà app chưa có.
// Thứ tự trong nhóm = thứ tự sheet. «muc» = mục phân quyền của trang gốc (đường dẫn trỏ vào tab nên phải ghi rõ).
import {
  BarChart3, BookMarked, BookOpen, Boxes, CalendarDays, CalendarRange, ClipboardCheck, ClipboardList, Cog, FileSearch, Gauge, Handshake, HandCoins, Landmark, Layers, ListTree, Package, PackagePlus,
  PiggyBank, Receipt, Recycle, Ruler, Scale, ShieldCheck, ShoppingCart, SlidersHorizontal, Sigma, Tags, Target, TrendingDown, TrendingUp, Truck, Users, Wallet, Warehouse, Waves, Workflow,
} from 'lucide-react'
import type { AreaModule } from './types'

const m = (group: string, to: string, label: string, desc: string, icon: AreaModule['icon'], muc: string, perm: string[], title = label): AreaModule => ({ to, label, title, desc, icon, perm, group, muc })
const G1 = 'Điều hướng & tham số', G2 = 'Danh mục', G3 = 'Nhập liệu hằng ngày', G4 = 'Kinh doanh & sản xuất', G5 = 'Kho', G6 = 'Công nợ', G7 = 'Báo cáo & phân tích'
export const MAU_NHOM: Record<string, string> = { 'dieu-huong': '#1D4ED8', 'danh-muc': '#7C3AED', 'nhap-lieu': '#15803D', 'kd-sx': '#0E7490', kho: '#C2410C', 'cong-no': '#B91C1C', 'bao-cao': '#BE185D' }

export const DH_MODULES: AreaModule[] = [
  m(G1, '/owner/dieu-huong/bao-cao-ngay', 'Báo cáo ngày', 'Sản xuất, bán, nhập dây, thu chi trong ngày', CalendarDays, 'tong-quan', ['m:tong-quan']),
  m(G1, '/owner/dieu-huong/huong-dan', 'Hướng dẫn luồng', 'Danh mục → nhập liệu → kho, công nợ → báo cáo', BookOpen, 'tong-quan', ['m:tong-quan']),
  m(G1, '/owner/tham-so', 'Tham số', 'Hạn thanh toán, định mức chi phí, loại mạ, mã số', SlidersHorizontal, 'tham-so', ['m:cai-dat', 'm:thu-chi']),
  m(G1, '/owner/dieu-huong/khoan-muc', 'Khoản mục thu chi', 'Khoản mục → nhóm lãi lỗ', ListTree, 'tong-quan', ['m:tong-quan']),
]
export const DM_MODULES: AreaModule[] = [
  m(G2, '/owner/cong-doan/san-pham', 'Sản phẩm', 'Mã SP, kg/SP, loại mạ, hao hụt, giá bán', Package, 'cong-doan', ['m:cong-doan']),
  m(G2, '/owner/cong-doan/quy-cach', 'Quy cách & định mức', 'Quy cách rọ, định mức dây, công đoạn', Ruler, 'cong-doan', ['m:cong-doan']),
  m(G2, '/owner/kho-day/ma-day', 'Mã dây', 'Mã dây, đường kính, loại mạ, tồn tối thiểu', Workflow, 'kho-day', ['m:kho-nvl']),
  m(G2, '/owner/khach-hang/ds', 'Khách hàng', 'Hạn thanh toán, nợ đầu kỳ, hạn mức nợ', Users, 'khach-hang', ['m:lenh-sx', 'm:thanh-pham', 'm:thu-chi']),
  m(G2, '/owner/ncc/danh-sach', 'Nhà cung cấp', 'Hạn thanh toán, nợ đầu kỳ', Truck, 'ncc', ['m:kho-nvl']),
  m(G2, '/owner/danh-muc-hang', 'Danh mục mã hàng chung', 'Dây, lưới hàn, hàng nhập khẩu', BookMarked, 'danh-muc-hang', ['m:cong-doan', 'm:kho-nvl']),
]
export const NL_MODULES: AreaModule[] = [
  m(G3, '/owner/kho-day/nhap', 'Nhập dây', 'Phiếu nhập theo NCC → kho dây, công nợ NCC', PackagePlus, 'kho-day', ['m:kho-nvl']),
  m(G3, '/owner/lenh-sx/bao-san-luong', 'Sản xuất (báo sản lượng)', 'Trừ dây theo định mức, nhập thành phẩm', ClipboardList, 'lenh-sx', ['m:lenh-sx']),
  m(G3, '/owner/thanh-pham/lich-su', 'Mua / nhập thành phẩm', 'Phiếu nhập – xuất kho thành phẩm', ShoppingCart, 'thanh-pham', ['m:thanh-pham']),
  m(G3, '/owner/gia-cong/phieu', 'Gia công', 'Dây khách gửi, trả hàng gia công', Recycle, 'gia-cong', ['m:kho-nvl']),
  m(G3, '/owner/thanh-pham/giao-hang', 'Bán hàng (xuất giao)', 'Phiếu xuất → tồn TP, công nợ khách, doanh thu', Handshake, 'thanh-pham', ['m:thanh-pham']),
  m(G3, '/owner/thu-chi/phieu', 'Thu chi', 'Phiếu thu / chi → quỹ, công nợ, lãi lỗ', Wallet, 'thu-chi', ['m:thu-chi']),
  m(G3, '/owner/kho-sx/hao-hut', 'Xuất hao hụt', 'Hụt / thừa dây, thành phẩm', TrendingDown, 'kho-day', ['m:kho-nvl']),
  m(G3, '/owner/kho-sx/phe-lieu', 'Phế liệu & hàng lỗi', 'Phế SX, hàng lỗi, khách trả lỗi, bán phế', Recycle, 'kho-day', ['m:kho-nvl']),
  m(G3, '/owner/kho-sx/kiem-ke', 'Kiểm kê', 'Cân thực tế → điều chỉnh kho', ClipboardCheck, 'kho-day', ['m:kho-nvl']),
]
export const KD_MODULES: AreaModule[] = [
  m(G4, '/owner/kd-sx/ke-hoach', 'Kế hoạch SX & mua dây', 'Cần sản xuất theo mã SP, cần mua dây theo loại mạ', CalendarRange, 'ke-hoach', ['m:ke-hoach']),
  m(G4, '/owner/thanh-pham/chuyen', 'Vận chuyển', 'Chuyến giao, xe, chi phí giao', Truck, 'thanh-pham', ['m:thanh-pham']),
  m(G4, '/owner/don-hang', 'Đơn hàng & báo giá', 'Báo giá → đơn, theo dõi giao', Handshake, 'don-hang', ['m:lenh-sx', 'm:thanh-pham']),
  m(G4, '/owner/lenh-sx', 'Lệnh sản xuất', 'Lệnh, kanban, tiến độ', ClipboardList, 'lenh-sx', ['m:lenh-sx']),
  m(G4, '/owner/cai-dat-ns/don-gia', 'Lương sản phẩm', 'Đơn giá công đoạn, lương theo sản lượng', HandCoins, 'cai-dat-ns', ['m:nhan-su']),
  m(G4, '/owner/may-moc/oee', 'Năng suất', 'Năng suất máy, OEE', Gauge, 'may-moc', ['m:may-moc']),
  m(G4, '/owner/kd-sx/bang-gia', 'Bảng giá & giá sàn', 'Giá vốn, giá sàn, bán dưới sàn', Tags, 'don-hang', ['m:lenh-sx', 'm:thanh-pham']),
  m(G4, '/owner/kd-sx/phan-bo-cp', 'Phân bổ chi phí', 'Chi phí trả trước chia nhiều tháng', PiggyBank, 'dau-tu', ['m:tong-quan']),
  m(G4, '/owner/may-moc', 'Máy móc & bảo trì', 'Danh sách máy, andon, bảo trì', Cog, 'may-moc', ['m:may-moc']),
  m(G4, '/owner/chat-luong', 'Chất lượng (QC)', 'Phiếu kiểm theo lệnh', ShieldCheck, 'chat-luong', ['m:chat-luong']),
]
export const KHO_MODULES_X: AreaModule[] = [
  m(G5, '/owner/kho-day', 'Kho dây', 'Tồn theo mã dây, giá bình quân, sổ chi tiết', Warehouse, 'kho-day', ['m:kho-nvl']),
  m(G5, '/owner/thanh-pham', 'Kho thành phẩm', 'Tồn TP, lịch sử nhập xuất', Boxes, 'thanh-pham', ['m:thanh-pham']),
  m(G5, '/owner/kho-sx/tong-hop', 'Tổng hợp kho', 'Dây + TP tự SX + TP mua ngoài theo loại mạ', Layers, 'kho-day', ['m:kho-nvl']),
]
export const CN_MODULES: AreaModule[] = [
  m(G6, '/owner/cong-no-sx/tong-hop', 'Công nợ tổng hợp', 'Phải thu, phải trả, quá hạn', Sigma, 'thu-chi', ['m:thu-chi']),
  m(G6, '/owner/cong-no-sx/can-tru', 'Cấn trừ công nợ', 'Chiết khấu, xoá nợ lẻ, cấn trừ KH–NCC', Scale, 'thu-chi', ['m:thu-chi']),
  m(G6, '/owner/cong-no-sx/tuoi-khach', 'Chi tiết nợ khách', 'Tuổi nợ theo hạn thanh toán', Users, 'khach-hang', ['m:thu-chi']),
  m(G6, '/owner/cong-no-sx/tuoi-ncc', 'Chi tiết nợ NCC', 'Tuổi nợ phải trả', Truck, 'ncc', ['m:thu-chi']),
  m(G6, '/owner/cong-no-sx/doi-chieu', 'Đối chiếu công nợ', 'Sổ chi tiết từng đối tác theo kỳ', FileSearch, 'thu-chi', ['m:thu-chi']),
]
export const BC_MODULES: AreaModule[] = [
  m(G7, '/owner/thu-chi/so-quy', 'Báo cáo thu chi', 'Sổ quỹ, tồn quỹ đầu / cuối kỳ', Landmark, 'thu-chi', ['m:thu-chi']),
  m(G7, '/owner/ket-qua', 'Lãi lỗ (KQKD)', 'Toàn công ty + từng hạng mục, khoá sổ', TrendingUp, 'tong-quan', ['m:tong-quan']),
  m(G7, '/owner/bao-cao-tc/so-sanh', 'KQKD so sánh', 'Tháng chọn, tháng trước, luỹ kế năm', BarChart3, 'tong-quan', ['m:tong-quan']),
  m(G7, '/owner/bao-cao-tc/cdkt', 'Cân đối kế toán', 'Bản khung quản trị', Scale, 'tong-quan', ['m:tong-quan']),
  m(G7, '/owner/bao-cao-tc/lctt', 'Lưu chuyển tiền tệ', 'Theo khoản mục thu chi, 12 tháng', Waves, 'tong-quan', ['m:tong-quan']),
  m(G7, '/owner/bao-cao-tc/phan-tich-tc', 'Phân tích tài chính', 'Thanh toán, nợ / vốn, biên lãi', BarChart3, 'tong-quan', ['m:tong-quan']),
  m(G7, '/owner/bao-cao', 'Phân tích KD & giá vốn', 'Giá thành, chênh lệch, chi phí', Receipt, 'bao-cao', ['m:bao-cao']),
  m(G7, '/owner/hoa-don/vat', 'Thuế GTGT', 'VAT tạm tính từ hoá đơn vào / ra', Receipt, 'thue', ['m:thu-chi']),
  m(G7, '/owner/bao-cao-tc/vay', 'Vay ngân hàng', 'Dư nợ, kỳ trả tới, gốc + lãi', Landmark, 'thu-chi', ['m:thu-chi']),
  m(G7, '/owner/bao-cao-tc/du-bao', 'Dự báo dòng tiền', '8 tuần theo hạn thu / trả', Waves, 'tong-quan', ['m:tong-quan']),
  m(G7, '/owner/dau-tu', 'Quản lý đầu tư', 'Sổ tài sản, khấu hao, thanh lý', PiggyBank, 'dau-tu', ['m:tong-quan']),
  m(G7, '/owner/chi-tieu', 'Ngân sách & chỉ tiêu', 'Kế hoạch tháng so thực tế', Target, 'chi-tieu', ['m:tong-quan']),
]
