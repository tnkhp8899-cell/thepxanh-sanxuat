// Kho thành phẩm & giao hàng. API /api/sx/kho-tp, /api/sx/xuat-hoa-don. Bảng sx_kho_tp_phieu.
import { sx } from '../../core/sx-api'
export const listPhieuTp = () => sx.list('kho-tp')
export const createPhieuTp = (body: unknown) => sx.create('kho-tp', body)
export const urlXuatHoaDon = (tu: string, den: string) => {
  const base = ((import.meta.env.BASE_URL || '/').replace(/\/?$/, '/') + 'api/sx/xuat-hoa-don')
  return `${base}?tu=${tu}&den=${den}`
}
