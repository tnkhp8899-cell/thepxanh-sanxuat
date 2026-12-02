// Tính số liệu mẫu bằng đúng quy tắc dùng chung (shared/sx-logic.js) – giống máy chủ.
import { binhQuanDiDong, gopTheoLoaiMa, soGiaCong, tieuHao } from '../../../shared/sx-logic.js'
import { DINH_MUC, GC_SO, MA_DAY, QUY_CACH, type Lenh, type PhieuDay } from './sample'

export function tonDay(phieu: PhieuDay[]) {
  return MA_DAY.map((d) => {
    const r = binhQuanDiDong(phieu.filter((p) => p.ma_day === d.ma).sort((a, b) => a.ngay.localeCompare(b.ngay)))
    return { ...d, ma_day: d.ma, ton_kg: r.ton_kg, gia_bq: r.gia_bq, gia_tri: r.gia_tri, duoi_muc: r.ton_kg < d.min, dong: r.dong }
  })
}
export const tonTheoLoaiMa = (phieu: PhieuDay[]) => gopTheoLoaiMa(tonDay(phieu))
export const soGc = () => {
  const khach = [...new Set(GC_SO.map((g) => g.khach))]
  return khach.map((k) => ({ khach: k, dong: soGiaCong(GC_SO.filter((g) => g.khach === k)) }))
}
export const qcOf = (id: string) => QUY_CACH.find((q) => q.id === id)
export const tieuHaoLenh = (l: Pick<Lenh, 'quy_cach' | 'so_luong'>) => tieuHao(DINH_MUC[l.quy_cach] ?? [], l.so_luong)
