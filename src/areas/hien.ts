// Hiện / ẩn mục menu theo quyền chi tiết (máy chủ gửi về) + phạm vi hạng mục. Chưa tải quyền → ma trận cũ (perm.ts).
import { coQuyen, type Quyen } from '../../shared/quyen.js'
import { can } from '../core/perm'
import type { Area, AreaModule } from './types'
import { hangMucDangBat } from '../core/mang'

type Ctx = { tenant: Parameters<typeof can>[0]; user: Parameters<typeof can>[1]; q: (Quyen & { mang?: string[] | null }) | null }
export const mucCua = (m: AreaModule) => m.muc ?? m.to.split('/').filter(Boolean).slice(-1)[0]
export function hienModule(m: AreaModule, c: Ctx) {
  if (!c.q) return m.perm.some((p) => can(c.tenant, c.user, p))
  if (c.q.chu) return true
  const k = mucCua(m)
  return k !== 'chu' && coQuyen(c.q, k, 'x')
}
/** Mục lớn: theo hạng mục (người chỉ thuộc hạng mục khác → ẩn) và còn ít nhất 1 ô con được xem. */
export function hienArea(a: Area, c: Ctx) {
  if (a.nganh && c.q && !hangMucDangBat(a.nganh)) return false   // hạng mục tắt ở công ty đang chọn
  if (c.q && !c.q.chu && a.nganh && c.q.mang?.length && !c.q.mang.includes(a.nganh)) return false
  if (!a.modules) return c.q ? c.q.chu || coQuyen(c.q, 'tong-quan', 'x') : a.perm.some((p) => can(c.tenant, c.user, p))
  return a.modules.some((m) => hienModule(m, c))
}
