// Chỉ tiêu tháng (ngân sách): danh sách chỉ số + cách tô màu. Dùng chung máy chủ (server/dot-cuoi.js) + giao diện (modules/chi-tieu).
/** k = khoá trong KQKD tháng (shared/kqkd.js tinhKqkd) hoặc số thêm (san_luong_kg, cp_giao_hang). loai thu: càng cao càng tốt; chi: không vượt. */
export const CHI_TIEU = [
  { k: 'dt', ten: 'Doanh thu', loai: 'thu' }, { k: 'lai_gop', ten: 'Lãi gộp', loai: 'thu' }, { k: 'lnst', ten: 'Lợi nhuận sau thuế', loai: 'thu' },
  { k: 'san_luong_kg', ten: 'Sản lượng (kg)', loai: 'thu', dv: 'kg' },
  { k: 'cp_ban_hang', ten: 'Chi phí bán hàng', loai: 'chi' }, { k: 'cp_quan_ly', ten: 'Chi phí quản lý', loai: 'chi' }, { k: 'cp_giao_hang', ten: 'Chi phí giao hàng (chuyến xe)', loai: 'chi' },
]
/**
 * Màu 1 chỉ tiêu. tyLe = phần tháng đã qua (0–1). Thu: so với tiến độ tháng (KH × tyLe) – xanh ≥ 100%, vàng ≥ khGanDat%, đỏ thấp hơn.
 * Chi: so với cả tháng – xanh ≤ 100%, vàng ≤ khChiPhi%, đỏ vượt. du_kien = thực tế ÷ tyLe (thu).
 */
export function mauChiTieu(k, kh, tt, tyLe, cfg = {}) {
  const c = CHI_TIEU.find((x) => x.k === k), gan = cfg.khGanDat ?? 90, tran = cfg.khChiPhi ?? 110
  const pct = kh ? Math.round(tt / kh * 1000) / 10 : 0
  if (c?.loai === 'chi') return { pct, mau: !kh ? (tt > 0 ? 'do' : 'xanh') : pct <= 100 ? 'xanh' : pct <= tran ? 'vang' : 'do', du_kien: null }
  const can = kh * Math.max(0, Math.min(1, tyLe)), du = tyLe > 0 ? Math.round(tt / Math.min(1, tyLe)) : null
  if (kh <= 0) return { pct, mau: tt >= kh ? 'xanh' : 'do', du_kien: du }
  const td = can > 0 ? tt / can * 100 : 100
  return { pct, mau: td >= 100 ? 'xanh' : td >= gan ? 'vang' : 'do', du_kien: du }
}
