// Một file cấu hình mọi "mục lớn" (khu vực) trên menu. Tổng quan là trang; các mục còn lại là hub + ô con.
import { Factory, House, Landmark, Ship, Store, UsersRound } from 'lucide-react'
import { SX_MODULES } from './san-xuat'
import { NK_MODULES } from './nhap-khau'
import { SALE_MODULES } from './sale'
import { NS_MODULES } from './nhan-su'
import { TC_MODULES } from './tai-chinh'
import type { Area, AreaModule } from './types'
import { PROJECT } from '../project'
const KSX = PROJECT.khuSanXuat
export type { Area, AreaModule }

const perms = (mods: AreaModule[]) => [...new Set(mods.flatMap((m) => m.perm))]

export const AREAS: Area[] = [
  { id: 'tong-quan', to: '/owner', label: 'Tổng quan', title: 'Tổng quan sản xuất', icon: House, end: true, enabled: true, perm: ['m:tong-quan'] },
  // Tên + ngành của mục lớn sản xuất lấy từ project.config.json › khuSanXuat (dự án khác = ngành khác).
  { id: 'san-xuat', to: '/owner/san-xuat', label: KSX.ten, title: KSX.ten, icon: Factory, enabled: true, tang: 'mang', nganh: KSX.nganh, modules: SX_MODULES, perm: perms(SX_MODULES) },
  // Hai mục dưới đã khai báo sẵn, enabled: false → chưa hiện menu. Bật = đổi thành true (+ làm hub/module).
  { id: 'nhap-khau', to: '/owner/nhap-khau', label: 'Nhập khẩu', title: 'Nhập khẩu', icon: Ship, enabled: false, soon: true, tang: 'mang', nganh: 'nhap-khau', modules: NK_MODULES, perm: perms(NK_MODULES).length ? perms(NK_MODULES) : ['m:tong-quan'] },
  { id: 'sale', to: '/owner/sale', label: 'Sale bán hàng', title: 'Sale bán hàng', icon: Store, enabled: false, soon: true, tang: 'mang', modules: SALE_MODULES, perm: perms(SALE_MODULES).length ? perms(SALE_MODULES) : ['m:tong-quan'] },
  // TẦNG CHUNG toàn công ty (không theo mảng): nhân sự; đối tác, tiền, danh mục mã hàng.
  { id: 'nhan-su', to: '/owner/nhan-su', label: 'Nhân sự', title: 'Nhân sự toàn công ty', icon: UsersRound, enabled: true, tang: 'chung', modules: NS_MODULES, perm: perms(NS_MODULES) },
  { id: 'tai-chinh', to: '/owner/tai-chinh', label: 'Đối tác & tài chính', title: 'Khách hàng, NCC, thu chi & danh mục', icon: Landmark, enabled: true, tang: 'chung', modules: TC_MODULES, perm: perms(TC_MODULES) },
]

export const NAV_AREAS = AREAS.filter((a) => a.enabled)
export const areaById = (id: string) => AREAS.find((a) => a.id === id)
export const matchPath = (to: string, path: string, end?: boolean) => end ? path === to || path === to + '/' : path === to || path.startsWith(to + '/')
export const areaOfPath = (path: string) =>
  AREAS.find((a) => a.modules?.some((m) => matchPath(m.to, path))) ?? AREAS.find((a) => matchPath(a.to, path, a.end))
export const moduleOfPath = (path: string) => {
  for (const a of AREAS) {
    const m = a.modules?.find((x) => matchPath(x.to, path))
    if (m) return { area: a, module: m }
  }
}
export const isAreaNavOn = (area: Area, path: string) =>
  matchPath(area.to, path, area.end) || !!area.modules?.some((m) => matchPath(m.to, path))
