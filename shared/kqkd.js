// Kết quả kinh doanh (theo LAI_LO Excel xưởng), quản lý đầu tư, giá vốn lô nhập khẩu — hàm thuần, dùng chung máy chủ + test.
/** Khoản mục thu chi → nhóm lãi lỗ. 'khong' = tiền vào/ra nhưng không phải doanh thu/chi phí (thu khách, trả NCC, lương đã tính theo bảng lương, vốn, vay, mua tài sản). */
export const HANG_MUC = {
  thu: [['thu-khach', 'Thu tiền khách', 'khong'], ['thu-khac', 'Thu nhập khác', 'thu-khac'], ['thu-von-vay', 'Thu vốn góp / vay', 'khong'], ['thu-thanh-ly', 'Thu bán / thanh lý tài sản (lãi lỗ tính ở Sổ tài sản)', 'khong'], ['thu-rut-nop', 'Thu rút / nộp giữa các quỹ', 'khong']],
  chi: [['chi-ncc', 'Trả NCC', 'khong'], ['chi-vat-tu', 'Vật tư phục vụ SX', 'sx-khac'], ['chi-sx-khac', 'CP sản xuất khác (sửa máy, tem, dầu…)', 'sx-khac'], ['chi-dien', 'Điện sản xuất', 'luong-dien'],
    ['chi-luong', 'Chi lương (theo bảng lương)', 'khong'], ['chi-ung', 'Chi ứng lương', 'khong'], ['chi-ban-hang', 'CP bán hàng (vận chuyển, bốc xếp, cân…)', 'ban-hang'],
    ['chi-quan-ly', 'CP quản lý (văn phòng, BHXH, phí…)', 'quan-ly'], ['chi-khac', 'Chi khác', 'quan-ly'], ['chi-tai-chinh', 'CP tài chính (lãi vay, phí NH)', 'tai-chinh'],
    ['chi-dau-tu', 'Mua tài sản / đầu tư (tính khấu hao)', 'khong'], ['chi-nk', 'Chi phí lô nhập khẩu (đã vào giá vốn lô)', 'khong'], ['chi-tra-vay', 'Trả nợ gốc vay', 'khong'], ['chi-tra-khach', 'Chi trả lại tiền khách (tăng công nợ khách)', 'khong'], ['chi-rut-nop', 'Chi rút / nộp giữa các quỹ', 'khong']],
}
export const NHOM_HM = Object.fromEntries([...HANG_MUC.thu, ...HANG_MUC.chi].map(([k, , n]) => [k, n]))
export const DONG_KQKD = [
  ['dt_ban', 'Doanh thu bán hàng'], ['dt_gc', 'Doanh thu gia công'], ['dt', 'TỔNG DOANH THU', 1], ['gia_von', 'Giá vốn (định mức)'], ['lai_gop', 'LÃI GỘP', 1],
  ['cl_luong_dien', 'Chênh lệch lương + điện (thực tế − định mức)'], ['cl_sx_khac', 'Chênh lệch CP SX khác (thực tế − định mức)'], ['cp_ban_hang', 'Chi phí bán hàng (gồm lương sale)'],
  ['cp_quan_ly', 'Chi phí quản lý (gồm lương văn phòng)'], ['khau_hao', 'Khấu hao đầu tư'], ['cp_tai_chinh', 'Chi phí tài chính'], ['thu_khac', 'Thu nhập khác'], ['cp_chung_pb', 'Chi phí chung phân bổ (văn phòng, điện, xe…)'],
  ['lntt', 'LỢI NHUẬN TRƯỚC THUẾ', 1], ['thue', 'Thuế TNDN (tạm tính)'], ['lnst', 'LỢI NHUẬN SAU THUẾ', 1],
]
const r0 = (n) => Math.round(Number(n) || 0)
/** x: { dt_ban, dt_gc, gia_von, dm_luong_dien, dm_khac, luong_sx, luong_ban, luong_ql, chi: { 'luong-dien','sx-khac','ban-hang','quan-ly','tai-chinh' }, thu_khac, khau_hao }, thueTndn % */
export function tinhKqkd(x, thueTndn = 20) {
  const c = x.chi || {}, dt = r0(x.dt_ban) + r0(x.dt_gc), lai_gop = dt - r0(x.gia_von)
  const cl_luong_dien = r0(x.luong_sx) + r0(c['luong-dien']) - r0(x.dm_luong_dien), cl_sx_khac = r0(c['sx-khac']) - r0(x.dm_khac)
  const cp_ban_hang = r0(c['ban-hang']) + r0(x.luong_ban), cp_quan_ly = r0(c['quan-ly']) + r0(x.luong_ql)
  const lntt = lai_gop - cl_luong_dien - cl_sx_khac - cp_ban_hang - cp_quan_ly - r0(x.khau_hao) - r0(c['tai-chinh']) + r0(x.thu_khac) - r0(x.cp_chung_pb)
  const thue = lntt > 0 ? Math.round(lntt * thueTndn / 100) : 0
  return { dt_ban: r0(x.dt_ban), dt_gc: r0(x.dt_gc), dt, gia_von: r0(x.gia_von), lai_gop, bien_lai_gop: dt ? Math.round(lai_gop / dt * 1000) / 10 : 0, cl_luong_dien, cl_sx_khac, cp_ban_hang, cp_quan_ly, khau_hao: r0(x.khau_hao), cp_tai_chinh: r0(c['tai-chinh']), thu_khac: r0(x.thu_khac), cp_chung_pb: r0(x.cp_chung_pb), lntt, thue, lnst: lntt - thue }
}
export const congKqkd = (list) => { const o = {}; for (const l of list) for (const [k, v] of Object.entries(l)) if (typeof v === 'number' && k !== 'bien_lai_gop') o[k] = (o[k] || 0) + v; o.bien_lai_gop = o.dt ? Math.round(o.lai_gop / o.dt * 1000) / 10 : 0; return o }
/** Số tháng từ ym1 đến ym2 (cùng tháng = 1). */
export const soThang = (tu, den) => { const [a, b] = String(tu).slice(0, 7).split('-').map(Number), [c, d] = String(den).slice(0, 7).split('-').map(Number); return (c - a) * 12 + (d - b) + 1 }
/** Khấu hao tháng (QT20) = (vốn − giá trị thu hồi) ÷ số tháng; 0 khi chưa bắt đầu / đã hết kỳ / đã thanh lý. */
export function khauHaoThang(dt, thang) {
  const n = soThang(dt.ngay_bat_dau, thang); if (n < 1 || n > (dt.so_thang_khau_hao || 0)) return 0
  if (dt.trang_thai === 'thanh-ly' && !(dt.ngay_thanh_ly && String(thang).slice(0, 7) <= String(dt.ngay_thanh_ly).slice(0, 7))) return 0   // thanh lý: vẫn khấu hao đến hết tháng thanh lý
  return Math.round(((dt.von || 0) - (dt.gia_tri_thu_hoi || 0)) / (dt.so_thang_khau_hao || 1))
}
/** Sổ tài sản đến tháng `thang`: khấu hao luỹ kế (dừng ở tháng thanh lý), giá trị còn lại, tháng hết khấu hao, lãi/lỗ thanh lý. */
export function conLaiTaiSan(dt, thang) {
  const von = dt.von || 0, ky = dt.so_thang_khau_hao || 0, tl = dt.trang_thai === 'thanh-ly' && dt.ngay_thanh_ly ? String(dt.ngay_thanh_ly).slice(0, 7) : null
  const cap = tl && tl < thang ? tl : thang, n = ky ? Math.max(0, Math.min(soThang(dt.ngay_bat_dau, cap), ky)) : 0
  const luy_ke = ky ? Math.round((von - (dt.gia_tri_thu_hoi || 0)) / ky * n) : 0, con_lai = von - luy_ke
  const [y, m] = String(dt.ngay_bat_dau).slice(0, 7).split('-').map(Number), h = new Date(Date.UTC(y, m - 1 + Math.max(ky - 1, 0), 1)).toISOString().slice(0, 7)
  return { khau_hao_thang: khauHaoThang(dt, thang), luy_ke, con_lai, thang_da_kh: n, thang_con: tl ? 0 : Math.max(0, ky - n), het_kh: ky ? h : null, lai_thanh_ly: tl ? (dt.gia_thanh_ly || 0) - con_lai : null }
}
/**
 * Đánh giá 1 khoản đầu tư đến tháng `thang`. lnThang: [{thang, ln}] lợi nhuận trước khấu hao từng tháng (dt − cp).
 * thu_hoi_pct = LN luỹ kế ÷ vốn; tien_do = thu_hoi_pct ÷ (% thời gian khấu hao đã qua). Xanh ≥ xanhPct, vàng ≥ vangPct, đỏ thấp hơn hoặc LN ≤ 0.
 */
export function danhGiaDauTu(dt, lnThang, thang, { xanhPct = 100, vangPct = 60 } = {}) {
  const von = dt.von || 0, kyKh = dt.so_thang_khau_hao || 1, da = Math.max(0, Math.min(soThang(dt.ngay_bat_dau, thang), 9999))
  const ln = lnThang.filter((r) => r.thang <= thang).reduce((a, r) => a + (r.ln || 0), 0), soT = Math.max(1, Math.min(da, kyKh * 10))
  const khLuyKe = Math.round(((von - (dt.gia_tri_thu_hoi || 0)) / kyKh) * Math.min(da, kyKh)), lnTb = da ? Math.round(ln / soT) : 0
  const thuHoi = von ? ln / von * 100 : 0, tgQua = Math.min(da, kyKh) / kyKh * 100, tienDo = tgQua ? thuHoi / tgQua * 100 : 0
  const mau = !da || (!ln && !lnThang.length) ? 'xam' : lnTb <= 0 ? 'do' : tienDo >= xanhPct ? 'xanh' : tienDo >= vangPct ? 'vang' : 'do'
  return { thang_da_chay: da, khau_hao_thang: khauHaoThang(dt, thang), khau_hao_luy_ke: khLuyKe, gia_tri_con_lai: von - khLuyKe, ln_luy_ke: ln, ln_tb_thang: lnTb,
    roi_pct: von ? Math.round((ln - khLuyKe) / von * 1000) / 10 : 0, thu_hoi_pct: Math.round(thuHoi * 10) / 10, hoan_von_thang: lnTb > 0 ? Math.ceil(von / lnTb) : null, tien_do_pct: Math.round(tienDo), mau }
}
/** Giá vốn lô nhập khẩu: tiền hàng = SL × đơn giá NT × tỷ giá; chi phí nhập phân bổ theo giá trị (hoặc số lượng). VAT nhập khẩu không vào giá vốn. */
export function giaVonLo(lo, dong, chiPhi) {
  const tg = Number(lo.ty_gia) || 1, cp = chiPhi.reduce((a, c) => a + (Number(c.so_tien) || 0), 0)
  const hang = dong.map((d) => ({ ...d, tien_hang: Math.round((Number(d.so_luong) || 0) * (Number(d.don_gia_nt) || 0) * tg) }))
  const goc = hang.reduce((a, d) => a + (lo.phan_bo === 'so-luong' ? Number(d.so_luong) || 0 : d.tien_hang), 0)
  let con = cp
  const out = hang.map((d, i) => {
    const pb = i === hang.length - 1 ? con : goc ? Math.round(cp * (lo.phan_bo === 'so-luong' ? Number(d.so_luong) || 0 : d.tien_hang) / goc) : 0
    con -= pb; const tong = d.tien_hang + pb
    return { ...d, chi_phi_pb: pb, tong_gia_von: tong, gia_von: d.so_luong ? Math.round(tong / d.so_luong) : 0 }
  })
  return { dong: out, tien_hang: hang.reduce((a, d) => a + d.tien_hang, 0), chi_phi: cp, tong: out.reduce((a, d) => a + d.tong_gia_von, 0) }
}
/** Màu thẻ chỉ số: giá trị so ngưỡng (cao là xấu nếu xauKhiCao). */
export const mauNguong = (v, vang, do_, xauKhiCao = true) => (xauKhiCao ? (v >= do_ ? 'do' : v >= vang ? 'vang' : 'xanh') : (v <= do_ ? 'do' : v <= vang ? 'vang' : 'xanh'))
/** Cấu hình hạng mục kinh doanh (Cài đặt chung › Hạng mục kinh doanh): phanBo = % chi phí chung chia cho từng hạng mục. */
export const CAU_HINH_MANG = { phanBo: {} }
/** Chia phần lỗ/lãi của nhóm chung (lnttChung) cho các hạng mục theo %: trả { hạng mục: chi phí phân bổ (dương = chi phí) } + phần còn lại chưa phân bổ. */
export function phanBoChung(lnttChung, phanBo = {}) {
  const out = {}; let da = 0
  for (const [k, p] of Object.entries(phanBo || {})) { const pct = Math.max(0, Number(p) || 0); if (!pct) continue; out[k] = Math.round(-lnttChung * pct / 100); da += pct }
  return { theoMang: out, conLaiPct: Math.max(0, 100 - da) }
}
