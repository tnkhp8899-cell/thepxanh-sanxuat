// Kế hoạch tuần. Đợt 1 lấy từ lệnh (sx_lenh); đợt 2 có bảng riêng nếu cần.
import { sx } from '../../core/sx-api'
export const listLenh = () => sx.list('lenh')
