// Danh sách hạng mục kinh doanh cho ô chọn: gói ngành dùng chung (shared/nganh) ∩ hạng mục ĐANG BẬT ở công ty đang chọn
// (máy chủ gửi trong /sx/quyen-cua-toi › hang_muc). MANG_OPTS là mảng sống: cập nhật tại chỗ khi nạp quyền.
import { NGANH } from '../../shared/nganh/index.js'
export const MANG_TAT_CA = Object.values(NGANH).map((g: { id: string; ten: string }) => ({ v: g.id, l: g.ten }))
export const MANG_OPTS: { v: string; l: string }[] = [...MANG_TAT_CA]
export function datHangMucBat(ds?: { id: string }[] | null) {
  const bat = ds?.length ? MANG_TAT_CA.filter((m) => ds.some((d) => d.id === m.v)) : MANG_TAT_CA
  MANG_OPTS.splice(0, MANG_OPTS.length, ...bat)
}
export const hangMucDangBat = (id: string) => MANG_OPTS.some((m) => m.v === id)
export const MANG_CHUNG = { v: 'chung', l: 'Chung toàn công ty (phân bổ)' }
export const tenMang = (id?: string | null) => (!id || id === 'chung' ? 'Chung' : MANG_TAT_CA.find((m) => m.v === id)?.l ?? id)
