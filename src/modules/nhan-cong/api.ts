// Nhân công & ca (đợt 1: giao diện mẫu). Chấm công/lương đợt 2: lấy lại từ /workspace/fleetpro khi cần.
import { sx } from '../../core/sx-api'
export const listLenh = () => sx.list('lenh') // tạm: sản lượng ca đọc từ lệnh / sản lượng
