// Công đoạn, quy cách, định mức. API /api/sx/cong-doan, quy-cach, dinh-muc. Bảng sx_cong_doan, sx_quy_cach, sx_dinh_muc.
import { sx } from '../../core/sx-api'
export const listCongDoan = () => sx.list('cong-doan')
export const createCongDoan = (body: unknown) => sx.create('cong-doan', body)
export const listQuyCach = () => sx.list('quy-cach')
export const listDinhMuc = () => sx.list('dinh-muc')
