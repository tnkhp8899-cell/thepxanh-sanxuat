/** Đổi tên thương hiệu tại MỘT chỗ duy nhất này. */
export const BRAND = {
  name: 'Thép Xanh – Sản xuất',
  upper: 'THÉP XANH',
  logo: 'brand-mark.png',
  tagline: 'Quản lý sản xuất',
  site: 'vkwebapp.com/thepxanh',
  version: '0.1.0',
} as const

export const PLANS = [
  { id: 'free', name: 'Miễn phí', price: 0, unit: 'đến 3 xe', desc: 'Cho đội xe nhỏ bắt đầu số hoá', features: ['Tối đa 3 xe', 'App tài xế', 'Chuyến & chi phí cơ bản', 'Nhắc đăng kiểm, bảo hiểm'] },
  { id: 'basic', name: 'Cơ bản', price: 69000, unit: 'đ/xe/tháng', desc: 'Đủ dùng cho nhà xe vừa', features: ['Không giới hạn xe', 'Bản đồ xe trực tiếp', 'Lãi lỗ từng xe, từng chuyến', 'Đọc hoá đơn bằng AI', 'Xuất báo cáo'] },
  { id: 'pro', name: 'Chuyên nghiệp', price: 129000, unit: 'đ/xe/tháng', desc: 'Cho doanh nghiệp vận tải', features: ['Mọi tính năng Cơ bản', 'Cảnh báo chi phí bất thường bằng AI', 'Hỏi đáp báo cáo bằng tiếng Việt', 'Điều phối chuyến (dispatch)', 'Kết nối GPS hộp đen*'], highlight: true },
  { id: 'enterprise', name: 'Doanh nghiệp', price: -1, unit: 'Liên hệ', desc: 'Trên 100 xe, yêu cầu riêng', features: ['Mọi tính năng Chuyên nghiệp', 'Tên miền & thương hiệu riêng', 'Tích hợp phần mềm kế toán', 'Hỗ trợ ưu tiên 24/7'] },
] as const

/** Đăng nhập: chỉ số điện thoại + mật khẩu (không đăng nhập mạng xã hội). */
