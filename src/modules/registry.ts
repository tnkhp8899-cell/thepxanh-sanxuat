// REGISTRY module cắm thêm — phía giao diện. Module mới KHÔNG sửa OwnerApp / areas:
//   thêm 1 dòng vào MODULES_CAM: vị trí menu (area = id mục lớn, hoặc 'hm-<id hạng mục>' cho mục lớn tự tạo của hạng mục mới),
//   đường dẫn /owner/<id>, nhãn, mục quyền (muc — khai trong shared/mo-dun.js), trang (lazy import).
// Menu, trang chủ nhóm, ẩn theo quyền / hạng mục, route đều tự nhận. Phía máy chủ: server/mo-dun/index.js. Quy trình: docs/MAP.md.
import { lazy, type JSX, type LazyExoticComponent } from 'react'
import type { AreaModule } from '../areas/types'

export type ModuleCam = AreaModule & { area: string; page: LazyExoticComponent<() => JSX.Element> }
export const MODULES_CAM: ModuleCam[] = [
  // ví dụ: { area: 'tai-chinh', to: '/owner/ngan-sach', label: 'Ngân sách', title: 'Ngân sách tháng', desc: '…', icon: Target, perm: [], group: 'Báo cáo', muc: 'ngan-sach', page: lazy(() => import('./ngan-sach')) },
]
void lazy
