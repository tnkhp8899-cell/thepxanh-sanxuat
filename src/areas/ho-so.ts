// HỒ SƠ PHÁP LÝ & AN TOÀN (tầng chung). Trang mục lớn = 4 thẻ hạn (chi-so nhom=ho-so). Chỉ PCCC, giấy tờ, môi trường + trang gom hạn;
// kiểm định thiết bị ở Máy móc, nối đất ở Xưởng, HĐLĐ/BHXH/khám SK/huấn luyện + BHLĐ/tai nạn ở Nhân sự › An toàn lao động.
import { CalendarClock, FileBadge, FlameKindling, Leaf, ListTree } from 'lucide-react'
import type { AreaModule } from './types'

export const HS_MODULES: AreaModule[] = [
  { to: '/owner/ho-so-pl/het-han', label: 'Hạn sắp đến', title: 'Hạn sắp đến (gom mọi module)', desc: 'Quá hạn / ≤ 30 ngày: giấy tờ, kiểm định, HĐLĐ, khám SK…', icon: CalendarClock, perm: ['m:tong-quan'], group: 'Hồ sơ', muc: 'ho-so' },
  { to: '/owner/ho-so-pl/pccc', label: 'PCCC', title: 'PCCC: phương án, đội, bình, diễn tập', desc: 'Phương án, đội PCCC, bình chữa cháy, diễn tập', icon: FlameKindling, perm: ['m:tong-quan'], group: 'Hồ sơ', muc: 'ho-so' },
  { to: '/owner/ho-so-pl/giay-to', label: 'Giấy tờ công ty', title: 'Giấy tờ công ty', desc: 'ĐKKD, giấy phép, hợp đồng thuê, bảo hiểm', icon: FileBadge, perm: ['m:tong-quan'], group: 'Hồ sơ', muc: 'ho-so' },
  { to: '/owner/ho-so-pl/moi-truong', label: 'Môi trường', title: 'Hồ sơ môi trường', desc: 'Giấy phép MT, quan trắc, chất thải', icon: Leaf, perm: ['m:tong-quan'], group: 'Hồ sơ', muc: 'ho-so' },
  { to: '/owner/ho-so-pl/nhom', label: 'Nhóm hồ sơ', title: 'Nhóm hồ sơ (cấu hình)', desc: 'Thêm / sửa nhóm trong PCCC, giấy tờ, môi trường', icon: ListTree, perm: ['m:tong-quan'], group: 'Cài đặt', muc: 'ho-so' },
]
