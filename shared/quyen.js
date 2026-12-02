// Phân quyền chi tiết (dùng chung máy chủ + giao diện). Mỗi vai trò = ma trận { m: { <mục>: 'xtsod' }, d: [quyền đặc biệt] }.
// x = xem, t = thêm, s = sửa, o = xoá, d = duyệt. Chủ (owner) luôn đủ quyền. Sửa danh sách mục ở đây khi thêm module.
export const HANH_DONG = [['x', 'Xem'], ['t', 'Thêm'], ['s', 'Sửa'], ['o', 'Xoá'], ['d', 'Duyệt']]
/** [mã mục, tên, nhóm, các quyền có nghĩa với mục] */
import { MUC_THEM } from './mo-dun.js'
export const MUC = [
  ['tong-quan', 'Tổng quan (chỉ số)', 'Điều hành', 'x'], ['dau-tu', 'Quản lý đầu tư, sổ tài sản & khấu hao', 'Điều hành', 'xtso'], ['chi-tieu', 'Ngân sách & chỉ tiêu tháng', 'Điều hành', 'xtso'],
  ['don-hang', 'Đơn hàng', 'Rọ đá', 'xtsod'], ['lenh-sx', 'Lệnh sản xuất & báo sản lượng', 'Rọ đá', 'xtsod'], ['ke-hoach', 'Kế hoạch sản xuất', 'Rọ đá', 'x'],
  ['cong-doan', 'Công đoạn, quy cách, định mức, mã SP', 'Rọ đá', 'xtso'], ['kho-day', 'Kho dây (nhập / xuất)', 'Rọ đá', 'xtsod'], ['gia-cong', 'Dây gia công của khách', 'Rọ đá', 'xtso'],
  ['thanh-pham', 'Kho thành phẩm & giao hàng', 'Rọ đá', 'xtso'], ['may-moc', 'Máy móc & bảo trì', 'Rọ đá', 'xtso'], ['chat-luong', 'Chất lượng (QC)', 'Rọ đá', 'xtso'], ['bao-cao', 'Báo cáo giá vốn & chênh lệch', 'Rọ đá', 'xts'],
  ['nhap-khau', 'Nhập khẩu: lô hàng, chi phí, giá vốn', 'Nhập khẩu', 'xtsod'],
  ['nhan-vien', 'Hồ sơ nhân viên', 'Nhân sự', 'xtso'], ['giao-viec', 'Giao việc', 'Nhân sự', 'xtso'], ['cham-cong', 'Chấm công', 'Nhân sự', 'xtso'],
  ['luong', 'Lương, thưởng / phạt', 'Nhân sự', 'xtso'], ['ung-tien', 'Ứng tiền', 'Nhân sự', 'xtsod'], ['cai-dat-ns', 'Ca, xưởng, đơn giá, cấu hình lương', 'Nhân sự', 'xts'],
  ['khach-hang', 'Khách hàng', 'Khách, NCC & tài chính', 'xtso'], ['ncc', 'Nhà cung cấp', 'Khách, NCC & tài chính', 'xtso'], ['thu-chi', 'Thu chi, sổ quỹ, công nợ', 'Khách, NCC & tài chính', 'xtsod'],
  ['danh-muc-hang', 'Danh mục mã hàng', 'Khách, NCC & tài chính', 'xtso'], ['tham-so', 'Tham số, định mức chi phí, hoá đơn', 'Khách, NCC & tài chính', 'xs'],
  ['giam-sat', 'Màn chỉ huy, cảnh báo nhập liệu, danh sách duyệt', 'Giám sát', 'x'], ['nhat-ky', 'Nhật ký thao tác', 'Giám sát', 'x'],
  ['ho-so', 'Hồ sơ pháp lý: PCCC, giấy tờ công ty, môi trường', 'Hồ sơ pháp lý', 'xtso'],
  ['thue', 'Thuế & hoá đơn: hoá đơn vào/ra, VAT tạm tính, xuất kế toán', 'Thuế & hoá đơn', 'xtso'],
  ...MUC_THEM,   // module cắm thêm (shared/mo-dun.js)
]
export const DAC_BIET = [['xem-luong', 'Xem lương (số tiền)'], ['xem-gia-von', 'Xem giá vốn, giá mua, lãi lỗ'], ['sua-sale-don', 'Sửa NV bán (sale) trên đơn'], ['khoa-so', 'Khoá sổ tháng / chốt lương']]
const ALL = Object.fromEntries(MUC.map(([k, , , a]) => [k, a]))
const pick = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '*' ? ALL[k] : v]))
/** Vai trò mẫu (tạo sẵn cho mỗi công ty; chủ sửa được). co_so: kiểu đăng nhập (driver = app công nhân /nv). */
export const VAI_TRO_MAU = [
  { ma: 'giam-doc', ten: 'Giám đốc', co_so: 'manager', quyen: { m: { ...ALL }, d: DAC_BIET.map((x) => x[0]) } },   // mang không khai = mọi hạng mục
  { ma: 'ke-toan', ten: 'Kế toán', co_so: 'accountant', quyen: { m: pick({ 'tong-quan': 'x', 'giam-sat': 'x', 'dau-tu': '*', 'don-hang': 'xts', 'lenh-sx': 'x', 'cong-doan': 'x', 'kho-day': 'x', 'gia-cong': 'x', 'thanh-pham': 'xts', 'bao-cao': '*', 'nhap-khau': '*', 'nhan-vien': 'xts', 'cham-cong': 'xts', luong: '*', 'ung-tien': '*', 'khach-hang': '*', ncc: '*', 'thu-chi': '*', 'danh-muc-hang': 'x', 'tham-so': '*' }), d: ['xem-luong', 'xem-gia-von', 'sua-sale-don', 'khoa-so'] } },
  { ma: 'quan-doc', ten: 'Quản đốc', co_so: 'dispatcher', quyen: { m: pick({ 'tong-quan': 'x', 'giam-sat': 'x', 'don-hang': 'x', 'lenh-sx': '*', 'ke-hoach': 'x', 'cong-doan': 'xts', 'kho-day': 'x', 'gia-cong': 'x', 'thanh-pham': 'xt', 'may-moc': '*', 'chat-luong': '*', 'nhan-vien': 'x', 'giao-viec': '*', 'cham-cong': 'x', 'danh-muc-hang': 'x' }), d: [] } },
  { ma: 'thu-kho', ten: 'Thủ kho', co_so: 'accountant', quyen: { m: pick({ 'tong-quan': 'x', 'don-hang': 'x', 'lenh-sx': 'x', 'kho-day': 'xts', 'gia-cong': 'xts', 'thanh-pham': 'xts', 'khach-hang': 'x', ncc: 'x', 'danh-muc-hang': 'xts' }), d: [] } },
  { ma: 'sale', ten: 'Sale', co_so: 'dispatcher', quyen: { m: pick({ 'tong-quan': 'x', 'don-hang': 'xts', 'lenh-sx': 'x', 'thanh-pham': 'x', 'khach-hang': 'xts', 'danh-muc-hang': 'x' }), d: [] } },
  { ma: 'cong-nhan', ten: 'Công nhân', co_so: 'driver', quyen: { m: {}, d: [] } },
]
/** Vai trò mặc định khi tài khoản chưa được gán vai trò (theo kiểu tài khoản cũ). */
export const MAU_THEO_ROLE = { manager: 'giam-doc', accountant: 'ke-toan', dispatcher: 'quan-doc', driver: 'cong-nhan' }
export const CO_SO = ['manager', 'accountant', 'dispatcher', 'driver']
/** Làm sạch ma trận gửi lên: chỉ mục/quyền hợp lệ. */
export function chuanHoaQuyen(q) {
  const m = {}, src = (q && q.m) || {}
  for (const [k, , , a] of MUC) { const v = String(src[k] || '').split('').filter((c) => a.includes(c)); if (v.length) m[k] = [...new Set(v)].join('') }
  const d = (Array.isArray(q && q.d) ? q.d : []).filter((x) => DAC_BIET.some((y) => y[0] === x))
  return { m, d: [...new Set(d)] }
}
export const coQuyen = (q, muc, hd = 'x') => !!q && (q.chu || String((q.m || {})[muc] || '').includes(hd))
export const coDacBiet = (q, k) => !!q && (q.chu || (q.d || []).includes(k))
/** Phạm vi hạng mục: null = mọi hạng mục (chủ / vai trò không giới hạn); hạng mục id = chỉ thấy dữ liệu các hạng mục đó. */
export const phamVi = (q) => (!q || q.chu || !Array.isArray(q.mang) || !q.mang.length ? null : q.mang)
/** Tỷ lệ chia của nhân viên theo hạng mục từ cột mang: ["a","b"] → chia đều; {"a":60,"b":40} → theo %. Trả [[hạng mục, tỷ lệ 0..1]]. */
export function tyLeMang(v, hopLe = null) {
  let o = v; try { if (typeof v === 'string') o = JSON.parse(v || '[]') } catch { o = [] }
  let ds = Array.isArray(o) ? o.map((k) => [String(k), 1]) : o && typeof o === 'object' ? Object.entries(o).map(([k, x]) => [k, Math.max(0, Number(x) || 0)]) : []
  if (hopLe) ds = ds.filter(([k]) => hopLe.includes(k))
  const tong = ds.reduce((a, [, x]) => a + x, 0)
  return tong > 0 ? ds.filter(([, x]) => x > 0).map(([k, x]) => [k, x / tong]) : []
}
