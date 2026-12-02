// Kho dây theo mã. API /api/sx/ma-day, /api/sx/kho-day, /api/sx/ton-day. Bảng sx_ma_day, sx_kho_day_phieu.
import { sx } from '../../core/sx-api'
export const listMaDay = () => sx.list('ma-day')
export const listPhieu = () => sx.list('kho-day')
export const ghiPhieu = (body: unknown) => sx.postPath('kho-day', body)
export const tonDay = (gop = false) => sx.getPath<{ items: unknown[] }>('ton-day' + (gop ? '?gop=loai-ma' : ''))
