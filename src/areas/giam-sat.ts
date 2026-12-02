// GIÁM SÁT (tầng chung): trang mục lớn = màn chỉ huy (8 thẻ: 6 chỉ số vận hành + chờ duyệt + cảnh báo); các ô mở trang /owner/kiem-soat/<tab>.
import { AlertTriangle, CheckCheck, History, SlidersHorizontal } from 'lucide-react'
import type { AreaModule } from './types'

export const GS_MODULES: AreaModule[] = [
  { to: '/owner/kiem-soat/duyet', label: 'Duyệt nhiều cấp', title: 'Duyệt nhiều cấp: đề nghị chi, ứng lương, giảm giá', desc: 'Số cấp theo số tiền; đến lượt ai người đó duyệt', icon: CheckCheck, perm: ['m:giam-sat', 'm:thu-chi', 'm:ung-tien', 'm:don-hang'], group: 'Kiểm soát', muc: 'giam-sat' },
  { to: '/owner/kiem-soat/canh-bao', label: 'Cảnh báo nhập liệu', title: 'Cảnh báo nhập liệu (theo 113 cảnh báo file Excel)', desc: 'Âm kho, thiếu giá, ngày lạ, dây vượt định mức…', icon: AlertTriangle, perm: ['m:giam-sat'], group: 'Kiểm soát', muc: 'giam-sat' },
  { to: '/owner/kiem-soat/nhat-ky', label: 'Nhật ký thao tác', title: 'Nhật ký thao tác (chỉ đọc)', desc: 'Ai, lúc nào, sửa gì – không xoá được', icon: History, perm: ['m:nhat-ky'], group: 'Kiểm soát', muc: 'nhat-ky' },
  { to: '/owner/kiem-soat/cai-dat', label: 'Ngưỡng duyệt', title: 'Ngưỡng duyệt nhiều cấp', desc: 'Từ bao nhiêu tiền thì cần mấy cấp, ai duyệt', icon: SlidersHorizontal, perm: ['m:tham-so'], group: 'Cài đặt', muc: 'tham-so' },
]
