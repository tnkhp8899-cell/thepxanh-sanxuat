// Công thức theo file Excel nghiệp vụ QT_SANXUAT_GIACONG_BANHANG_TX (43 sheet) — hàm thuần, dùng chung máy chủ + giao diện + test.
// Mỗi hàm ghi sheet/cột gốc. Không có số mặc định tự đặt: tham số lấy từ THAM_SO của file (shared/sx-logic.js › THAM_SO_MAC_DINH).
// Ô chưa có dữ liệu trả null (giao diện hiện «—»), không trả 0.

/** THAM_SO B49:E58 — loại điều chỉnh công nợ (CAN_TRU): [mã, tên, giảm nợ bên 'kh'|'ncc'|'ca-hai', hạch toán lãi lỗ, dấu]. */
export const CAN_TRU_LOAI = [
  ['can-tru-kh-ncc', 'Cấn trừ công nợ KH–NCC', 'ca-hai', 'khong', 1],
  ['ck-khach', 'Chiết khấu thanh toán cho khách', 'kh', 'tai-chinh', 1],
  ['khach-bot', 'Khách trả nợ bớt tiền', 'kh', 'chi-khac', 1],
  ['xoa-no-kho-doi', 'Xóa nợ khó đòi', 'kh', 'chi-khac', 1],
  ['xoa-no-le-kh', 'Xóa nợ lẻ khách còn nợ', 'kh', 'chi-khac', 1],
  ['khach-tra-thua', 'Khách trả thừa / dư lẻ – không hoàn lại', 'kh', 'thu-khac', -1],
  ['ncc-hut-can', 'Trừ tiền NCC do hụt cân', 'ncc', 'thu-khac', 1],
  ['ncc-giam-gia', 'NCC giảm giá / chiết khấu', 'ncc', 'thu-khac', 1],
  ['xoa-no-le-ncc', 'Xóa nợ lẻ còn phải trả NCC', 'ncc', 'thu-khac', 1],
  ['ncc-no-le', 'NCC nợ lại lẻ – bỏ không thu', 'ncc', 'chi-khac', -1],
]
export const HACH_TOAN = { khong: 'Không tính', 'tai-chinh': 'CP tài chính', 'chi-khac': 'Chi phí khác', 'thu-khac': 'Thu nhập khác' }
const n0 = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)

/** CAN_TRU H, I, J: giảm nợ phải thu KH, giảm nợ phải trả NCC (theo dấu), nhóm lãi lỗ. */
export function canTruAnh(loai, soTien) {
  const l = CAN_TRU_LOAI.find((x) => x[0] === loai), t = Math.abs(n0(soTien))
  if (!l || !t) return { giam_kh: null, giam_ncc: null, hach_toan: l ? l[3] : null }
  return { giam_kh: l[2] === 'kh' || l[2] === 'ca-hai' ? t * l[4] : null, giam_ncc: l[2] === 'ncc' || l[2] === 'ca-hai' ? t * l[4] : null, hach_toan: l[3] }
}

/** Nhóm tuổi nợ (CT_NO_KHACH / CT_NO_NCC B12:I12). */
export const NHOM_TUOI = [['trong-han', 'Trong hạn'], ['den-han', 'Đến hạn hôm nay'], ['q1-10', 'Quá 1-10 ngày'], ['q11-30', 'Quá 11-30 ngày'], ['q31-60', 'Quá 31-60 ngày'], ['q61-90', 'Quá 61-90 ngày'], ['q90', 'Quá > 90 ngày']]
export const nhomTuoi = (soNgayQua) => (soNgayQua < 0 ? 'trong-han' : soNgayQua === 0 ? 'den-han' : soNgayQua <= 10 ? 'q1-10' : soNgayQua <= 30 ? 'q11-30' : soNgayQua <= 60 ? 'q31-60' : soNgayQua <= 90 ? 'q61-90' : 'q90')
const ngayMs = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))
export const congNgay = (s, n) => new Date(ngayMs(s) + n * 864e5).toISOString().slice(0, 10)
export const soNgay = (tu, den) => Math.round((ngayMs(den) - ngayMs(tu)) / 864e5)

/**
 * Tuổi nợ một đối tượng (DM_KHACH K:U, DM_NCC H:R, CONG_NO N): tiền đã trả + cấn trừ trừ NỢ ĐẦU KỲ trước, phần còn lại trừ dần phiếu cũ trước.
 * ps: [{ ngay, so_tien }] phát sinh (phiếu xuất / gia công / nhập); daTra: tổng đã thu/trả + cấn trừ; hanNgay: hạn thanh toán (ngày).
 */
export function tuoiNo({ ps = [], daTra = 0, noDauKy = 0, hanNgay = 0, homNay }) {
  let con = n0(daTra)
  const dau = n0(noDauKy), dauCon = Math.max(0, dau - Math.max(0, con)); con = con - dau
  const nhom = Object.fromEntries(NHOM_TUOI.map(([k]) => [k, 0])), dong = []
  let hanGan = null
  for (const p of [...ps].sort((a, b) => (a.ngay < b.ngay ? -1 : a.ngay > b.ngay ? 1 : 0))) {
    const st = n0(p.so_tien), tru = Math.max(0, Math.min(st, con)); con -= tru
    const conPhieu = st - tru; if (conPhieu <= 0) continue
    const han = congNgay(p.ngay, n0(hanNgay)), qua = soNgay(han, homNay), k = nhomTuoi(qua)
    nhom[k] += conPhieu; dong.push({ ...p, han, con_no: conPhieu, so_ngay_qua: Math.max(0, qua), nhom: k })
    if (qua < 0 && (!hanGan || han < hanGan)) hanGan = han
  }
  const conNo = dauCon + Object.values(nhom).reduce((a, b) => a + b, 0) - Math.max(0, con)   // con > 0 = trả dư / ứng trước
  const qua = nhom['q1-10'] + nhom['q11-30'] + nhom['q31-60'] + nhom['q61-90'] + nhom.q90
  return { nhom, dau_ky_con: dauCon, con_no: conNo, qua_han: qua, han_gan_nhat: hanGan, dong }
}

/** PHAN_BO_CP K, L, M:X — phân bổ tháng = (số tiền − thu hồi) ÷ số tháng, từ tháng bắt đầu tới hết số tháng. Tháng dạng YYYY-MM. */
export function phanBoThang(k, thang) {
  const so = n0(k.so_thang), tien = n0(k.so_tien); if (!so || !tien || !k.thang_bat_dau) return 0
  const [a, b] = String(k.thang_bat_dau).slice(0, 7).split('-').map(Number), [c, d] = String(thang).slice(0, 7).split('-').map(Number), i = (c - a) * 12 + (d - b)
  return i >= 0 && i < so ? (tien - n0(k.thu_hoi)) / so : 0
}
/** PHAN_BO_CP Y, Z — đã phân bổ đến tháng xem, còn lại chưa phân bổ. */
export function daPhanBo(k, thang) {
  const so = n0(k.so_thang), tien = n0(k.so_tien); if (!so || !tien || !k.thang_bat_dau) return { da: null, con: null, thang_cuoi: null }
  const [a, b] = String(k.thang_bat_dau).slice(0, 7).split('-').map(Number), [c, d] = String(thang).slice(0, 7).split('-').map(Number)
  const m = Math.max(0, Math.min(so, (c - a) * 12 + (d - b) + 1)), moi = (tien - n0(k.thu_hoi)) / so
  const cuoi = new Date(Date.UTC(a, b - 1 + so - 1, 1)).toISOString().slice(0, 7)
  return { da: Math.round(moi * m), con: Math.round(tien - n0(k.thu_hoi) - moi * m), thang_cuoi: cuoi, moi_thang: Math.round(moi) }
}

/** VAY_NH J:R — dư nợ gốc, ngày đáo hạn, kỳ trả tới, gốc/lãi kỳ tới, cảnh báo. cach_tra: 'deu' (trả đều) | 'cuoi-ky'. */
export function vayKyToi(v, gocDaTra, laiDaTra, homNay) {
  const tien = n0(v.so_tien); if (!tien) return null
  const du = tien - n0(gocDaTra), ky = n0(v.ky_han), ngayTra = n0(v.ngay_tra)
  const daoHan = ky && v.ngay_giai_ngan ? (() => { const [y, m, d] = v.ngay_giai_ngan.split('-').map(Number), x = new Date(Date.UTC(y, m - 1 + ky, d)); return x.toISOString().slice(0, 10) })() : null
  let kyToi = null
  if (ngayTra) { const [y, m, d] = homNay.split('-').map(Number), x = new Date(Date.UTC(y, m - 1 + (d > ngayTra ? 1 : 0), Math.max(1, ngayTra))).toISOString().slice(0, 10); kyToi = daoHan && x > daoHan ? daoHan : x }
  const goc = !kyToi ? 0 : v.cach_tra === 'cuoi-ky' ? (daoHan && kyToi >= daoHan ? du : 0) : ky ? Math.min(du, tien / ky) : 0
  const lai = Math.round(du * n0(v.lai_suat) / 100 / 12)
  const canh = du <= 0.5 ? 'Đã trả hết' : !n0(v.lai_suat) ? 'Nhập lãi suất, kỳ hạn, ngày trả để tính kỳ tới' : daoHan && homNay > daoHan ? 'Quá hạn đáo hạn' : kyToi && soNgay(homNay, kyToi) <= 7 ? 'Sắp đến hạn trả' : ''
  return { goc_da_tra: n0(gocDaTra), du_no: du, dao_han: daoHan, ky_toi: kyToi, goc_ky_toi: Math.round(goc), lai_ky_toi: lai, tong_ky_toi: Math.round(goc) + lai, lai_da_tra: n0(laiDaTra), canh_bao: canh }
}

/** KIEM_KE E:I — chênh lệch = cân thực tế − sổ sách; giá trị = chênh × giá BQ; ngưỡng khớp = THAM_SO C8 (tồn lẻ kg). */
export function kiemKeDong(soSach, can, giaBq, nguongKg) {
  if (can == null || can === '') return { chenh: null, pct: null, gia_tri: null, de_xuat: null }
  const e = n0(can) - n0(soSach)
  return { chenh: e, pct: n0(soSach) ? e / n0(soSach) : null, gia_tri: Math.round(e * n0(giaBq)), de_xuat: Math.abs(e) <= n0(nguongKg) ? 'khop' : e < 0 ? 'thieu' : 'thua' }
}

/** BANG_GIA E:M — giá vốn = giá dây BQ × (1 + % hao hụt) + ĐM lương điện; giá sàn = giá vốn ÷ (1 − biên tối thiểu) làm tròn chục. ban: [{ dg_kg }] trong N ngày. */
export function bangGiaDong({ giaDayBq, haoHutPct, dmLuongDien, giaNiemYet, bienMin, ban = [] }) {
  const gv = giaDayBq == null ? null : Math.round(n0(giaDayBq) * (1 + n0(haoHutPct) / 100) + n0(dmLuongDien))
  const san = gv == null ? null : Math.round(gv / (1 - n0(bienMin)) / 10) * 10
  const tongKg = ban.reduce((a, x) => a + n0(x.kg), 0), tongDt = ban.reduce((a, x) => a + n0(x.dt), 0)
  const bq = tongKg ? tongDt / tongKg : null, thapNhat = ban.length ? Math.min(...ban.map((x) => n0(x.dg_kg))) : null
  const duoiSan = san == null ? 0 : ban.filter((x) => n0(x.dg_kg) < san).length
  const danhGia = n0(giaNiemYet) > 0 && san != null && n0(giaNiemYet) < san ? 'niem-yet-thap' : duoiSan ? 'ban-duoi-san' : !n0(giaNiemYet) ? 'chua-niem-yet' : 'on'
  return { gia_von: gv, bien_niem_yet: n0(giaNiemYet) && gv != null ? (n0(giaNiemYet) - gv) / n0(giaNiemYet) : null, gia_san: san, gia_ban_bq: bq == null ? null : Math.round(bq), bien_thuc_te: bq && gv != null ? (bq - gv) / bq : null, gia_thap_nhat: thapNhat == null ? null : Math.round(thapNhat), so_duoi_san: duoiSan, danh_gia: danhGia }
}

/** KE_HOACH_SX B (theo mã SP): tồn an toàn = ⌈bán BQ/ngày × ngày an toàn⌉; cần SX = max(0, đơn chưa giao + max(an toàn, tối thiểu) − tồn); kg dây = cần SX × kg/SP × (1 + % HH). */
export function keHoachSp({ ton, donChuaGiao, banBqNgay, ngayAnToan, toiThieu, kgSp, haoHutPct, ngayTinh }) {
  const anToan = Math.ceil(n0(banBqNgay) * n0(ngayAnToan)), can = Math.max(0, n0(donChuaGiao) + Math.max(anToan, n0(toiThieu)) - n0(ton))
  const duBan = n0(banBqNgay) ? (n0(ton) - n0(donChuaGiao)) / n0(banBqNgay) : null
  const uuTien = n0(ton) < n0(donChuaGiao) ? 'thieu-don' : can > 0 ? 'duoi-an-toan' : duBan != null && duBan > 60 ? 'tam-dung' : !n0(banBqNgay) && n0(ton) > 0 ? 'khong-ban' : 'du'
  return { an_toan: anToan, can_sx: can, kg_day: can * n0(kgSp) * (1 + n0(haoHutPct) / 100), so_ngay_du_ban: duBan, uu_tien: uuTien, ngay_tinh: ngayTinh }
}
/** KE_HOACH_SX A (theo loại mạ): dự trữ = dùng BQ/ngày × ngày dự trữ; cần mua = max(0, cần cho KH + dự trữ − tồn). */
export function canMuaDay({ ton, canKh, dungBqNgay, ngayDuTru, giaGanNhat }) {
  const duTru = n0(dungBqNgay) * n0(ngayDuTru), mua = Math.max(0, n0(canKh) + duTru - n0(ton))
  return { du_tru: duTru, can_mua: mua, tien: giaGanNhat == null ? null : Math.round(mua * n0(giaGanNhat)), danh_gia: n0(ton) < -0.5 ? 'am' : mua > 0.5 ? 'can-mua' : 'du' }
}

/** PHE_LIEU T: tỷ lệ phế + lỗi = (kg phế SX + kg hàng lỗi) ÷ kg sản xuất. K: tiền bán phế = kg × giá khi cách xử lý = bán phế liệu. */
export const tyLePhe = (phe, loi, kgSx) => (n0(kgSx) ? (n0(phe) + n0(loi)) / n0(kgSx) : null)
export const tienBanPhe = (r) => (r.cach_xu_ly === 'ban' && n0(r.kg) > 0 ? Math.round(n0(r.kg) * n0(r.gia_ban)) : null)
export const PHE_LOAI = [['phe-sx', 'Phế liệu sản xuất'], ['loi-lam-lai', 'Hàng lỗi – làm lại'], ['loi-huy', 'Hàng lỗi – hủy'], ['khach-tra-loi', 'Khách trả hàng lỗi']]
export const PHE_XU_LY = [['ban', 'Bán phế liệu'], ['lam-lai', 'Làm lại'], ['huy', 'Hủy'], ['luu-kho', 'Lưu kho chờ xử lý']]

/** PHAN_TICH_TC: ngưỡng đánh giá ('tot'|'theo-doi'|'rui-ro') đúng theo cột E của file. */
export const PTTC = [
  ['thanh-toan-hh', 'Hệ số thanh toán hiện hành', (v) => (v >= 1.5 ? 'tot' : v >= 1 ? 'theo-doi' : 'rui-ro'), '≥ 1,5 tốt; 1 – 1,5 theo dõi; < 1 rủi ro'],
  ['thanh-toan-nhanh', 'Hệ số thanh toán nhanh', (v) => (v >= 1 ? 'tot' : v >= 0.5 ? 'theo-doi' : 'rui-ro'), '≥ 1 tốt; 0,5 – 1 theo dõi; < 0,5 rủi ro'],
  ['tien-no', 'Tiền / Nợ ngắn hạn', (v) => (v >= 0.5 ? 'tot' : v >= 0.2 ? 'theo-doi' : 'rui-ro'), '≥ 0,5 tốt; 0,2 – 0,5 theo dõi; < 0,2 rủi ro'],
  ['no-von', 'Nợ phải trả / Vốn chủ sở hữu', (v) => (v <= 1 ? 'tot' : v <= 2 ? 'theo-doi' : 'rui-ro'), '≤ 1 tốt; 1 – 2 theo dõi; > 2 rủi ro'],
  ['vay-nguon', 'Vay / Tổng nguồn vốn', (v) => (v <= 0.3 ? 'tot' : v <= 0.5 ? 'theo-doi' : 'rui-ro'), '≤ 30% tốt; 30 – 50% theo dõi; > 50% rủi ro'],
  ['bien-lai-gop', 'Biên lãi gộp (luỹ kế năm)', (v) => (v >= 0.1 ? 'tot' : v >= 0.05 ? 'theo-doi' : 'rui-ro'), '≥ 10% tốt; 5 – 10% theo dõi; < 5% rủi ro'],
  ['bien-lntt', 'Biên lợi nhuận trước thuế (luỹ kế năm)', (v) => (v >= 0.03 ? 'tot' : v >= 0 ? 'theo-doi' : 'rui-ro'), '≥ 3% tốt; 0 – 3% theo dõi; < 0 rủi ro'],
]
/** Chia an toàn: mẫu 0 → null (hiện «—»). */
export const chia = (a, b) => (n0(b) ? n0(a) / n0(b) : null)
