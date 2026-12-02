// Giá vốn & chênh lệch cuối tháng. API /api/sx/chenh-lech, /api/sx/chi-phi-thang, /api/sx/ton-day?gop=loai-ma.
import { sx } from '../../core/sx-api'
export const chenhLech = (thang: string) => sx.getPath('chenh-lech?thang=' + thang)
export const listChiPhiThang = () => sx.list('chi-phi-thang')
export const ghiChiPhiThang = (body: unknown) => sx.create('chi-phi-thang', body)
export const tonTheoLoaiMa = () => sx.getPath('ton-day?gop=loai-ma')
