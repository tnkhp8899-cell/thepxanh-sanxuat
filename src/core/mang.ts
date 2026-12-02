// Danh sách mảng (business unit) cho ô chọn: lấy từ gói ngành dùng chung (shared/nganh).
import { NGANH } from '../../shared/nganh/index.js'
export const MANG_OPTS = Object.values(NGANH).map((g: { id: string; ten: string }) => ({ v: g.id, l: g.ten }))
export const MANG_CHUNG = { v: 'chung', l: 'Chung toàn công ty (phân bổ)' }
export const tenMang = (id?: string | null) => (!id || id === 'chung' ? 'Chung' : MANG_OPTS.find((m) => m.v === id)?.l ?? id)
