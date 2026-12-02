// Đa công ty: danh sách công ty được vào + đổi công ty (máy chủ cấp phiên mới gắn công ty đó, mọi API tự lọc theo công ty).
import { call } from './api'
import { adoptSession } from './store'
import type { Tenant, User } from './types'

export type CongTy = { id: string; ten: string; mst?: string | null; dia_chi?: string | null; vai: string }
export const dsCongTy = () => call<{ hien_tai: string; goc: string; items: CongTy[] }>('GET', '/cong-ty')
export async function chonCongTy(id: string) {
  const res = await call<{ token: string; user: User; tenant: Tenant }>('POST', '/cong-ty/chon', { id })
  await adoptSession(res as never)
  // tải lại toàn bộ trang: quyền, menu, dữ liệu của công ty mới (không lẫn công ty cũ)
  location.assign((import.meta.env.BASE_URL || '/').replace(/\/?$/, '/') + 'owner')
}
