// Lệnh sản xuất & báo sản lượng. API /api/sx/lenh, /api/sx/san-luong. Bảng sx_lenh, sx_san_luong.
import { sx } from '../../core/sx-api'
import type { Lenh } from '../_shared/sample'
export const listLenh = () => sx.list<Lenh>('lenh')
export const createLenh = (body: unknown) => sx.create<Lenh>('lenh', body)
export const patchLenh = (id: string, body: unknown) => sx.patch<Lenh>('lenh', id, body)
export const baoSanLuong = (body: unknown) => sx.postPath('san-luong', body)
