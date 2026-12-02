import { currentUser, scoped, useDB } from '../../core/store'
import type { User } from '../../core/types'
// Người dùng cuối cùng hợp lệ: khi phiên vừa bị xoá (đăng xuất / hết hạn), các màn hình còn mở dùng tạm
// thông tin này trong khoảnh khắc trước khi Guard chuyển về /login — không văng lỗi "reading 'tenantId'".
let last: User | null = null
export function useOwnerCtx() {
  useDB((d) => d)
  const cur = currentUser(); if (cur) last = cur
  const user = (cur ?? last)!
  if (!user) throw new Error('Phiên đăng nhập đã hết – vui lòng đăng nhập lại')
  return { user, s: scoped(user.tenantId), tenantId: user.tenantId }
}
