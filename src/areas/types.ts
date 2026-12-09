import type { LucideIcon } from 'lucide-react'

/** Một ô / trang con trong mục lớn (khu vực). */
export interface AreaModule {
  to: string
  label: string
  title: string
  desc: string
  icon: LucideIcon
  perm: string[]
  group: string
  /** Mục phân quyền mới (shared/quyen.js › MUC). Bỏ trống = đoạn cuối đường dẫn; 'chu' = chỉ chủ công ty. */
  muc?: string
  /** Dùng lại trang có sẵn (khoá trong PAGES của OwnerApp, vd 'don-hang') dưới đường dẫn của mục lớn này → dữ liệu theo hạng mục của mục lớn, không tạo module trùng. */
  page?: string
}

/** Mục lớn trên menu (khu vực). Thêm mục mới: khai báo trong areas/index.ts + file danh sách con. */
export interface Area {
  id: string
  to: string
  label: string
  title: string
  icon: LucideIcon
  /** Quyền để thấy mục trên menu. Hub: gộp quyền các module con. */
  perm: string[]
  /** false = chưa hiện trên menu (giữ chỗ cho mục sắp có). */
  enabled: boolean
  soon?: boolean
  end?: boolean
  modules?: AreaModule[]
  /** 'chung' = tầng chung toàn công ty; 'mang' = hạng mục kinh doanh (mỗi hạng mục 1 gói ngành). */
  tang?: 'chung' | 'mang'
  /** Gói ngành (shared/nganh/<id>.js) — dữ liệu của mục lớn tách theo nganh_id. */
  nganh?: string
  /** Màu dải tiêu đề nhóm (menu 7 nhóm theo file Excel). */
  mau?: string
}
