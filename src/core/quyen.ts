// Quyền hiệu lực của người đang đăng nhập (máy chủ là nguồn: GET /api/sx/quyen-cua-toi). Menu / ô / nút dựa vào đây;
// máy chủ vẫn chặn mọi API. Chưa tải được (bản demo / mất mạng) → dùng ma trận cũ theo vai trò (perm.ts).
import { useSyncExternalStore } from 'react'
import { call } from './api'
import { isDemo } from './store'
import { getNganh, setNganh } from './sx-api'
import { datHangMucBat } from './mang'
import { coQuyen, coDacBiet, type Quyen } from '../../shared/quyen.js'

type Q = Quyen & { vai_tro?: { id?: string; ma?: string; ten: string } | null; hang_muc?: { id: string; ten: string }[] }
let q: Q | null = null, loading: Promise<void> | null = null
const subs = new Set<() => void>()
export function napQuyen(force = false) {
  if (isDemo()) return Promise.resolve()
  if (loading && !force) return loading
  loading = call<Q>('GET', '/sx/quyen-cua-toi').then((r) => {
    q = r
    datHangMucBat(r.hang_muc)   // hạng mục bật ở công ty đang chọn
    if (r.mang?.length && !r.mang.includes(getNganh())) setNganh(r.mang[0])   // người chỉ thuộc hạng mục khác: không gọi API hạng mục Rọ đá mặc định
    subs.forEach((f) => f())
  }, () => { loading = null })
  return loading
}
export const xoaQuyen = () => { q = null; loading = null; subs.forEach((f) => f()) }
export const useQuyen = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => q)
/** Có quyền hành động hd (x/t/s/o/d) ở mục muc? null = chưa biết (để trang dùng ma trận cũ). */
export const quyenMuc = (muc: string, hd = 'x'): boolean | null => (q ? coQuyen(q, muc, hd) : null)
export const dacBiet = (k: string): boolean | null => (q ? coDacBiet(q, k) : null)
/** Phạm vi hạng mục của người đang đăng nhập (null = mọi hạng mục). */
export const phamViMang = (): string[] | null => (q && !q.chu && q.mang?.length ? q.mang : null)
export const laChu = () => !!q?.chu
