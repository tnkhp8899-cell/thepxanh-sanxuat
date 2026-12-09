// Một file cấu hình mọi "mục lớn" (khu vực) trên menu. Tổng quan là trang; các mục còn lại là hub + ô con.
import { BarChart3, BookMarked, Compass, Factory, FileBadge, House, PencilLine, Radar, Landmark, Receipt, Scale, Settings, Ship, Store, UsersRound, Warehouse } from 'lucide-react'
import { DH_MODULES, DM_MODULES, NL_MODULES, KD_MODULES, KHO_MODULES_X, CN_MODULES, BC_MODULES, MAU_NHOM } from './excel'
import { SX_MODULES } from './san-xuat'
import { NK_MODULES } from './nhap-khau'
import { SALE_MODULES } from './sale'
import { NS_MODULES } from './nhan-su'
import { TC_MODULES } from './tai-chinh'
import { KHO_MODULES, CD_MODULES } from './he-thong'
import { GS_MODULES } from './giam-sat'
import { HS_MODULES } from './ho-so'
import { THUE_MODULES } from './thue'
import type { Area, AreaModule } from './types'
import { MODULES_CAM } from '../modules/registry'
import { NGANH } from '../../shared/nganh/index.js'
import { PROJECT } from '../project'
const KSX = PROJECT.khuSanXuat
export type { Area, AreaModule }

const perms = (mods: AreaModule[]) => [...new Set(mods.flatMap((m) => m.perm))]

// Từ 09/12/2026: Tài chính, Kho chung, Sản xuất (cũ) tắt trên menu — trang của chúng nằm trong 7 nhóm theo file Excel; giữ khai báo để giữ quyền + đường dẫn cũ.
// Thứ tự menu (anh Phong): Tổng quan, (Giám sát – màn chỉ huy, đợt giám sát), Nhân sự, Tài chính, Thuế & hoá đơn, Sale, Nhập khẩu, Kho chung, Hồ sơ pháp lý, Sản xuất Rọ đá, Cài đặt chung.
// tang 'mang' + nganh = hạng mục kinh doanh (business unit): người chỉ thuộc hạng mục khác không thấy mục đó.
const AREAS_GOC: Area[] = [
  { id: 'tong-quan', to: '/owner', label: 'Tổng quan', title: 'Tổng quan', icon: House, end: true, enabled: true, perm: ['m:tong-quan'] },
  // 7 nhóm theo file Excel nghiệp vụ v2 (anh Phong 09/12/2026) — dùng lại trang có sẵn, xem areas/excel.ts.
  { id: 'nhom-dieu-huong', to: '/owner/nhom-dieu-huong', label: 'Điều hướng & tham số', title: 'Điều hướng & tham số: báo cáo ngày, hướng dẫn, tham số', icon: Compass, enabled: true, tang: 'chung', mau: MAU_NHOM['dieu-huong'], modules: DH_MODULES, perm: perms(DH_MODULES) },
  { id: 'nhom-danh-muc', to: '/owner/nhom-danh-muc', label: 'Danh mục', title: 'Danh mục: sản phẩm, quy cách, mã dây, khách, NCC', icon: BookMarked, enabled: true, tang: 'chung', mau: MAU_NHOM['danh-muc'], modules: DM_MODULES, perm: perms(DM_MODULES) },
  { id: 'nhom-nhap-lieu', to: '/owner/nhom-nhap-lieu', label: 'Nhập liệu hằng ngày', title: 'Nhập liệu hằng ngày: phiếu → kho, công nợ', icon: PencilLine, enabled: true, tang: 'mang', nganh: KSX.nganh, mau: MAU_NHOM['nhap-lieu'], modules: NL_MODULES, perm: perms(NL_MODULES) },
  { id: 'nhom-kd-sx', to: '/owner/nhom-kd-sx', label: 'Kinh doanh & sản xuất', title: 'Kinh doanh & sản xuất: kế hoạch, đơn hàng, giá, năng suất', icon: Factory, enabled: true, tang: 'mang', nganh: KSX.nganh, mau: MAU_NHOM['kd-sx'], modules: KD_MODULES, perm: perms(KD_MODULES) },
  { id: 'nhom-kho', to: '/owner/nhom-kho', label: 'Kho', title: 'Kho: dây, thành phẩm, tổng hợp', icon: Warehouse, enabled: true, tang: 'mang', nganh: KSX.nganh, mau: MAU_NHOM.kho, modules: KHO_MODULES_X, perm: perms(KHO_MODULES_X) },
  { id: 'nhom-cong-no', to: '/owner/nhom-cong-no', label: 'Công nợ', title: 'Công nợ: tổng hợp, cấn trừ, tuổi nợ, đối chiếu', icon: Scale, enabled: true, tang: 'chung', mau: MAU_NHOM['cong-no'], modules: CN_MODULES, perm: perms(CN_MODULES) },
  { id: 'nhom-bao-cao', to: '/owner/nhom-bao-cao', label: 'Báo cáo & phân tích', title: 'Báo cáo & phân tích: lãi lỗ, so sánh, tài chính, dòng tiền', icon: BarChart3, enabled: true, tang: 'chung', mau: MAU_NHOM['bao-cao'], modules: BC_MODULES, perm: perms(BC_MODULES) },
  { id: 'giam-sat', to: '/owner/giam-sat', label: 'Giám sát', title: 'Giám sát: màn chỉ huy, duyệt nhiều cấp, cảnh báo, nhật ký', icon: Radar, enabled: true, tang: 'chung', modules: GS_MODULES, perm: perms(GS_MODULES) },
  { id: 'nhan-su', to: '/owner/nhan-su', label: 'Nhân sự', title: 'Nhân sự toàn công ty', icon: UsersRound, enabled: true, tang: 'chung', modules: NS_MODULES, perm: perms(NS_MODULES) },
  { id: 'tai-chinh', to: '/owner/tai-chinh', label: 'Tài chính', title: 'Tài chính: lãi lỗ, đầu tư, thu chi, khách & NCC', icon: Landmark, enabled: false, tang: 'chung', modules: TC_MODULES, perm: perms(TC_MODULES) },
  { id: 'thue', to: '/owner/thue', label: 'Thuế & hoá đơn', title: 'Thuế & hoá đơn', icon: Receipt, enabled: true, tang: 'chung', modules: THUE_MODULES, perm: perms(THUE_MODULES) },
  { id: 'sale', to: '/owner/sale', label: 'Sale bán hàng', title: 'Sale bán hàng: mọi loại hàng', icon: Store, enabled: true, tang: 'mang', nganh: 'sale', modules: SALE_MODULES, perm: perms(SALE_MODULES) },
  { id: 'nhap-khau', to: '/owner/nhap-khau', label: 'Nhập khẩu', title: 'Nhập khẩu', icon: Ship, enabled: true, tang: 'mang', nganh: 'nhap-khau', modules: NK_MODULES, perm: perms(NK_MODULES) },
  { id: 'kho-chung', to: '/owner/kho-chung', label: 'Kho chung', title: 'Kho chung & danh mục mã hàng', icon: Warehouse, enabled: false, tang: 'chung', modules: KHO_MODULES, perm: perms(KHO_MODULES) },
  { id: 'ho-so', to: '/owner/ho-so', label: 'Hồ sơ pháp lý', title: 'Hồ sơ pháp lý & an toàn', icon: FileBadge, enabled: true, tang: 'chung', modules: HS_MODULES, perm: perms(HS_MODULES) },
  // Tên + ngành của mục lớn sản xuất lấy từ project.config.json › khuSanXuat (dự án khác = ngành khác).
  { id: 'san-xuat', to: '/owner/san-xuat', label: KSX.ten, title: KSX.ten, icon: Factory, enabled: false, tang: 'mang', nganh: KSX.nganh, modules: SX_MODULES, perm: perms(SX_MODULES) },
  { id: 'cai-dat-chung', to: '/owner/cai-dat-chung', label: 'Cài đặt chung', title: 'Cài đặt chung', icon: Settings, enabled: true, tang: 'chung', modules: CD_MODULES, perm: perms(CD_MODULES) },
]

// Hạng mục kinh doanh mới (gói shared/nganh chưa có mục lớn riêng) → tự tạo mục lớn 'hm-<id>' trước Sản xuất; hiện khi có module cắm vào.
const tuDong: Area[] = Object.values(NGANH).filter((g) => !AREAS_GOC.some((a) => a.nganh === g.id)).map((g) => ({ id: 'hm-' + g.id, to: '/owner/hm-' + g.id, label: g.ten, title: g.ten, icon: Store, enabled: true, tang: 'mang', nganh: g.id, modules: [], perm: [] }))
const viTriSx = AREAS_GOC.findIndex((a) => a.id === 'san-xuat')
/** Mục lớn cuối cùng = mục gốc + mục tự tạo của hạng mục mới, mỗi mục gộp thêm module cắm (src/modules/registry.ts). */
export const AREAS: Area[] = [...AREAS_GOC.slice(0, viTriSx), ...tuDong, ...AREAS_GOC.slice(viTriSx)].map((a) => {
  const them = MODULES_CAM.filter((m) => m.area === a.id).map(({ area: _a, page: _p, ...m }) => m as AreaModule)
  if (!them.length) return a
  const modules = [...(a.modules ?? []), ...them]
  return { ...a, modules, perm: perms(modules), enabled: a.enabled || a.soon === true }
}).filter((a) => a.id.startsWith('hm-') ? !!a.modules?.length : true)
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
