// Danh mục dụng cụ / phụ tùng / vật tư kê hàng chuẩn giao theo mỗi đầu kéo + rơ moóc chở thép.
import type { AssetGroup } from './types'
export const ASSET_TEMPLATE: { name: string; group: AssetGroup; qty: number; unitValue: number; photo: string; serial?: string }[] = [
  { name: 'Bình cứu hoả bột ABC 8kg', group: 'dung-cu', qty: 1, unitValue: 650000, photo: 'binh-cuu-hoa', serial: 'BCH-' },
  { name: 'Kích thuỷ lực 32 tấn', group: 'dung-cu', qty: 1, unitValue: 1850000, photo: 'kich', serial: 'KTL-' },
  { name: 'Bộ cờ lê – tuýp tháo lốp', group: 'dung-cu', qty: 1, unitValue: 1200000, photo: 'co-le' },
  { name: 'Dây chằng tăng đơ 10m', group: 'dung-cu', qty: 8, unitValue: 350000, photo: 'day-chang' },
  { name: 'Xích chằng hàng thép 8m', group: 'dung-cu', qty: 4, unitValue: 900000, photo: 'xich' },
  { name: 'Bạt phủ hàng 10×12m', group: 'dung-cu', qty: 1, unitValue: 2400000, photo: 'bat' },
  { name: 'Tam giác phản quang', group: 'dung-cu', qty: 2, unitValue: 120000, photo: 'tam-giac' },
  { name: 'Lốp dự phòng 11R22.5', group: 'phu-tung', qty: 1, unitValue: 7800000, photo: 'lop-du-phong', serial: 'LDP-' },
  { name: 'Ắc quy 12V-200Ah', group: 'phu-tung', qty: 2, unitValue: 4300000, photo: 'ac-quy', serial: 'AQ-' },
  { name: 'Chèn bánh cao su', group: 'phu-tung', qty: 4, unitValue: 150000, photo: 'chen-banh' },
  { name: 'Thanh kê gỗ lim (kê cuộn thép)', group: 'hang', qty: 12, unitValue: 180000, photo: 'thanh-ke' },
  { name: 'Pallet gỗ kê hàng', group: 'hang', qty: 10, unitValue: 250000, photo: 'pallet' },
]
