// Đơn hàng & khách. API /api/sx/don-hang, /api/sx/khach. Bảng sx_don_hang, sx_khach.
import { sx } from '../../core/sx-api'
export const listDon = () => sx.list('don-hang')
export const createDon = (body: unknown) => sx.create('don-hang', body)
export const patchDon = (id: string, body: unknown) => sx.patch('don-hang', id, body)
export const listKhach = () => sx.list('khach')
export const patchKhach = (id: string, body: unknown) => sx.patch('khach', id, body)
