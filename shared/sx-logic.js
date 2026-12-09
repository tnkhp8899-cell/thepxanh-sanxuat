// Quy tắc nghiệp vụ sản xuất rọ đá / lưới thép — dùng chung cho máy chủ (server/sx.js) và giao diện (src/modules/sx).
// Thuần JS, không phụ thuộc thư viện. Đơn vị: khối lượng kg, tiền VND (số nguyên), đơn giá VND/kg.

/** Mã dây = đường kính + loại mạ, vd D2.7-MK (mạ kẽm), D2.7-PVC. Mỗi mã dây có kho và giá bình quân riêng. */
/** Loại mạ theo Excel xưởng (THAM_SO B18:G21). heSo: kg SP theo loại mạ (bọc nhựa nặng hơn); giá dự phòng khi chưa có phiếu nhập. */
export const LOAI_MA = { 'ĐP': 'Mạ điện phân', NN: 'Mạ nhúng nóng', BN: 'Bọc nhựa', 'Thép đen': 'Thép đen (khung phi 6/8)' }
export const LOAI_MA_TS = { 'ĐP': { heSo: 1, giaDuPhong: 18657 }, NN: { heSo: 1, giaDuPhong: 19866 }, BN: { heSo: 1.06, giaDuPhong: 22470 }, 'Thép đen': { heSo: 1, giaDuPhong: 15700 } }
const MA_HAU_TO = { 'ĐP': 'DP', NN: 'NN', BN: 'BN' }
/**
 * Excel trừ dây theo LOẠI MẠ CỦA SẢN PHẨM: quy cách khai bằng dây ĐP, sản phẩm NN/BN dùng dây cùng cỡ của loại mạ đó.
 * Thép khung (thép đen) giữ nguyên. Ưu tiên mã cùng mẫu (DV_27_DP → DV_27_NN), sau đó cùng đường kính + loại mạ.
 */
export function dayTheoLoaiMa(day, loaiMaSp, dsDay) {
  if (!day || !loaiMaSp || day.loai_ma === loaiMaSp || !MA_HAU_TO[day.loai_ma] || !MA_HAU_TO[loaiMaSp]) return day
  const ma = String(day.ma).replace(new RegExp('_' + MA_HAU_TO[day.loai_ma] + '$'), '_' + MA_HAU_TO[loaiMaSp])
  return dsDay.find((d) => d.ma === ma && d.loai_ma === loaiMaSp) || dsDay.find((d) => d.loai_ma === loaiMaSp && Number(d.duong_kinh_mm) === Number(day.duong_kinh_mm)) || day
}
/**
 * Excel QT04/QT07: kg TP = SL × kg/SP; dây tiêu hao = kg TP × (1 + % hao hụt SP). Khi SP có kg/SP, co giãn các dòng định mức
 * theo đúng tổng đó (giữ tỷ lệ lưới/viền/buộc/khung). Không có kg/SP → dùng thẳng định mức quy cách.
 */
export function tieuHaoTheoSp(dinhMuc, sl, sp) {
  const th = tieuHao(dinhMuc, sl), kgDv = Number(sp && sp.kg_dv) || 0
  if (!kgDv || !th.length) return th
  const hh = sp.hao_hut_pct ?? dinhMuc[0]?.hao_hut_pct ?? 0   // SP chưa khai % hao hụt → lấy của định mức
  const tong = th.reduce((a, x) => a + x.kg, 0), muc = kgDv * (Number(sl) || 0) * (1 + (Number(hh) || 0) / 100)
  return tong > 0 ? th.map((x) => ({ ...x, kg: round3((x.kg * muc) / tong) })) : th
}
/** Kg thành phẩm khi không cân: SL × kg/SP (không gồm hao hụt). */
export const kgThanhPham = (sl, sp, dinhMuc = []) => round3((Number(sl) || 0) * ((Number(sp && sp.kg_dv) || 0) || dinhMuc.reduce((a, d) => a + (Number(d.kg_dv) || 0), 0)))
export const maDay = (dk, ma) => `D${Number(dk).toFixed(1)}-${ma}`

/** Mã lưới hàn: LH-<đường kính>-<ô>-<loại mạ>, vd LH-4.0-100x100-ĐP. Chỉ tạo cho quy cách thực bán. */
export function maLuoiHan(dk, o, ma) {
  const d = Number(dk); if (!(d > 0)) throw new Error('Đường kính không hợp lệ')
  if (!/^\d{2,4}x\d{2,4}$/.test(String(o))) throw new Error('Ô lưới dạng 100x100 (mm)')
  return `LH-${d.toFixed(1)}-${o}-${ma}`
}

/** Vai trò dây trong 1 sản phẩm: định mức tách sẵn theo quy cách, trưởng ca KHÔNG chọn dây. */
export const VAI_TRO = { luoi: 'Dây lưới', vien: 'Dây viền', buoc: 'Dây buộc', khung: 'Thép khung', khac: 'Vật tư khác' }

/**
 * Kho theo từng mã dây, giá bình quân di động.
 * phieu: [{ ngay, loai: 'nhap'|'xuat'|'dieu-chinh', kg, don_gia? }] (sắp theo thời gian).
 * Nhập: giá BQ mới = (tồn×BQ + kg×đơn giá) / (tồn + kg). Xuất: trị giá = kg × BQ hiện tại (BQ không đổi).
 * Trả về { ton_kg, gia_bq, gia_tri, dong: [...từng dòng có ton/bq sau phiếu, tri_gia] }.
 */
export function binhQuanDiDong(phieu, dau = { ton_kg: 0, gia_bq: 0 }) {
  let ton = Number(dau.ton_kg) || 0, bq = Number(dau.gia_bq) || 0
  const dong = []
  for (const p of phieu) {
    const kg = Number(p.kg) || 0
    let tri_gia
    if (p.loai === 'nhap') {
      const gia = Number(p.don_gia) || 0
      tri_gia = Math.round(kg * gia)
      bq = ton + kg > 0 ? (ton * bq + kg * gia) / (ton + kg) : bq
      ton += kg
    } else if (p.loai === 'xuat') {
      tri_gia = Math.round(kg * bq); ton -= kg
    } else { // điều chỉnh kiểm kê (+/- kg) theo giá BQ hiện tại
      tri_gia = Math.round(kg * bq); ton += kg
    }
    dong.push({ ...p, tri_gia, ton_kg: round3(ton), gia_bq: Math.round(bq) })
  }
  return { ton_kg: round3(ton), gia_bq: Math.round(bq), gia_tri: Math.round(ton * bq), am: ton < -1e-9, dong }
}

/**
 * Tiêu hao khi báo sản lượng: tự tách theo định mức của quy cách.
 * dinhMuc: [{ vai_tro, ma_day, kg_dv, hao_hut_pct }] (kg cho 1 đơn vị sản phẩm); sl: số lượng thành phẩm đạt.
 * Trả về [{ vai_tro, ma_day, kg }] gộp theo mã dây + vai trò.
 */
export function tieuHao(dinhMuc, sl) {
  const out = new Map()
  for (const d of dinhMuc) {
    const kg = (Number(d.kg_dv) || 0) * (Number(sl) || 0) * (1 + (Number(d.hao_hut_pct) || 0) / 100)
    const k = d.ma_day + '|' + d.vai_tro
    out.set(k, { vai_tro: d.vai_tro, ma_day: d.ma_day, kg: round3((out.get(k)?.kg || 0) + kg) })
  }
  return [...out.values()]
}

/** Gộp tồn kho theo loại mạ (báo cáo): items [{ ma_day, loai_ma, ton_kg, gia_tri }] */
export function gopTheoLoaiMa(items) {
  const m = new Map()
  for (const i of items) { const g = m.get(i.loai_ma) || { loai_ma: i.loai_ma, ton_kg: 0, gia_tri: 0, so_ma: 0 }; g.ton_kg = round3(g.ton_kg + (Number(i.ton_kg) || 0)); g.gia_tri += Number(i.gia_tri) || 0; g.so_ma++; m.set(i.loai_ma, g) }
  return [...m.values()]
}

/**
 * Sổ dây gia công của 1 khách, theo mã dây — KHÔNG tính vào giá trị kho công ty.
 * dong: [{ ma_day, loai: 'nhan'|'dung'|'tra', kg }]. canhBaoPct: ngưỡng cảnh báo sắp hết (mặc định 10% lượng nhận).
 * Trả về [{ ma_day, nhan, da_dung, da_tra, con_lai, canh_bao: null|'thieu'|'sap-het'|'vuot' }].
 * 'thieu' = đã dùng + trả > nhận (dùng lố, phải báo khách); 'vuot' = tiêu hao thực tế vượt định mức của lệnh gia công (truyền dinhMucKg).
 */
export function soGiaCong(dong, { canhBaoPct = 10, dinhMucKg = {} } = {}) {
  const m = new Map()
  for (const d of dong) {
    const r = m.get(d.ma_day) || { ma_day: d.ma_day, nhan: 0, da_dung: 0, da_tra: 0 }
    const kg = Number(d.kg) || 0
    if (d.loai === 'nhan') r.nhan += kg; else if (d.loai === 'dung') r.da_dung += kg; else if (d.loai === 'tra') r.da_tra += kg
    m.set(d.ma_day, r)
  }
  return [...m.values()].map((r) => {
    const con_lai = round3(r.nhan - r.da_dung - r.da_tra)
    let canh_bao = null
    if (con_lai < -1e-9) canh_bao = 'thieu'
    else if (dinhMucKg[r.ma_day] != null && r.da_dung > dinhMucKg[r.ma_day] + 1e-9) canh_bao = 'vuot'
    else if (r.nhan > 0 && con_lai <= r.nhan * canhBaoPct / 100) canh_bao = 'sap-het'
    return { ...r, nhan: round3(r.nhan), da_dung: round3(r.da_dung), da_tra: round3(r.da_tra), con_lai, canh_bao }
  })
}

/**
 * Giá vốn hằng ngày theo định mức: dây (kg × giá BQ mã dây) + lương & điện theo ĐỊNH MỨC (đ/kg thành phẩm).
 * Lương + điện thực tế nhập CUỐI THÁNG → chênh lệch = thực tế − tổng định mức đã tính trong tháng, phân bổ theo kg thành phẩm.
 * sanLuong: [{ ma_sp, kg_tp, gia_von_dm }]; thucTe: { luong, dien }; dm: { luong_dkg, dien_dkg }.
 */
export function chenhLechCuoiThang(sanLuong, thucTe, dm) {
  const tongKg = sanLuong.reduce((a, s) => a + (Number(s.kg_tp) || 0), 0)
  const dmLuong = tongKg * (Number(dm.luong_dkg) || 0), dmDien = tongKg * (Number(dm.dien_dkg) || 0)
  const clLuong = (Number(thucTe.luong) || 0) - dmLuong, clDien = (Number(thucTe.dien) || 0) - dmDien
  const dong = sanLuong.map((s) => {
    const ty = tongKg > 0 ? (Number(s.kg_tp) || 0) / tongKg : 0
    const cl = Math.round((clLuong + clDien) * ty)
    return { ...s, phan_bo_cl: cl, gia_von_thuc: Math.round((Number(s.gia_von_dm) || 0) + cl) }
  })
  return { tong_kg: round3(tongKg), dm_luong: Math.round(dmLuong), dm_dien: Math.round(dmDien), cl_luong: Math.round(clLuong), cl_dien: Math.round(clDien), dong }
}

/** Sale của đơn: lấy sale đang phụ trách khách LÚC LẬP ĐƠN và lưu cố định vào đơn. Chỉ giám đốc/kế toán được đổi. */
export const saleChoDonMoi = (khach) => (khach && khach.sale_id) || null
export const duocSuaSaleDon = (role) => role === 'owner' || role === 'accountant'

function round3(n) { return Math.round(n * 1000) / 1000 }

// ===== Nhân sự: chấm công, lương, ứng tiền (học từ app xe: cờ chấm công, phiếu lương cộng/trừ) =====
/** Khoảng cách 2 toạ độ (mét). */
export function khoangCachM(a, b) {
  const R = 6371e3, r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(x)))
}
const phut = (hhmm) => { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return h * 60 + m }
/** Cờ một lần chấm (vào/ra). ca: { gio_vao, gio_ra }, xuong: { lat, lng, ban_kinh_m } | null. Cho phép trễ 5 phút. */
export function coChamCong(kieu, gio, ca, viTri, xuong) {
  const co = []
  let m = null
  if (!viTri || !Number.isFinite(viTri.lat) || !Number.isFinite(viTri.lng)) co.push('khong-gps')
  else if (xuong) { m = khoangCachM([viTri.lat, viTri.lng], [xuong.lat, xuong.lng]); if (m > (xuong.ban_kinh_m || 300)) co.push('xa') }
  if (ca && kieu === 'vao' && phut(gio) > phut(ca.gio_vao) + 5) co.push('muon')
  if (ca && kieu === 'ra' && phut(gio) < phut(ca.gio_ra)) co.push('som')
  return { co: co.length ? co : ['ok'], m }
}
/** Số công từ giờ vào/ra: ≥ đủ giờ ca → 1; ≥ nửa → 0,5; còn lại 0. Trừ 1 giờ nghỉ trưa nếu làm qua trưa (> 6 giờ). */
export function tinhCong(vao, ra, gioCong = 8) {
  if (!vao || !ra) return 0
  let h = (phut(ra) - phut(vao)) / 60
  if (h > 6) h -= 1
  if (h >= gioCong - 0.25) return 1
  if (h >= gioCong / 2 - 0.25) return 0.5
  return 0
}
/** Đơn giá sản lượng: dòng khớp cả công đoạn + quy cách ưu tiên nhất, rồi theo công đoạn, rồi theo quy cách, rồi chung; mới nhất có tu_ngay ≤ ngày. */
export function donGiaCho(bang, { cong_doan_id, quy_cach_id, ngay }) {
  const ok = bang.filter((d) => d.tu_ngay <= ngay && (!d.cong_doan_id || d.cong_doan_id === cong_doan_id) && (!d.quy_cach_id || d.quy_cach_id === quy_cach_id))
  const diem = (d) => (d.cong_doan_id ? 2 : 0) + (d.quy_cach_id ? 1 : 0)
  return ok.sort((a, b) => diem(b) - diem(a) || (a.tu_ngay < b.tu_ngay ? 1 : -1))[0] || null
}
/** Cấu hình lương mặc định (sửa trong Cài đặt nhân sự; anh Phong chưa chốt nên đều cấu hình được). */
/** Cấu hình lương mặc định (sửa trong Cài đặt nhân sự). hoaHongTheo: 'thu-tien' (khi thu được tiền khách) | 'giao-hang'. */
export const CAU_HINH_LUONG = { bhxh: false, bhxhPct: 10.5, ngayCongChuan: 26, coDinhTheoCong: true, hoaHongTheo: 'thu-tien' }
/** Tham số chung theo Excel xưởng (THAM_SO). Sửa trong Cài đặt › Tham số; giá trị dưới đây là mặc định. */
export const THAM_SO_MAC_DINH = { maSo: { nhanVien: 'NV', khach: 'KH', ncc: 'NCC', may: 'MAY', dauTu: 'DT', quy: 'QUY' }, tonLeKg: 100, thueGtgtGiaCong: 8, hanTtKhach: 5, hanTtNcc: 30, thueTndn: 20, lechKgGiao: 2, lechKgQuyCach: 5, congNoLe: 1000000, cskh: [30, 60, 90], bienLaiCao: 15, bienLaiThap: 5, nccGiaCao: 2, nccHutCan: 0.3, khGanDat: 90, khChiPhi: 110, giaDau: 0, bangGiaBienMin: 5, bangGiaSoNgay: 90, khAnToanNgay: 15, khDuTruDayNgay: 10, khSoNgayBq: 30, loaiMa: LOAI_MA_TS }
/** Hoá đơn điện tử: chưa chốt nhà cung cấp — để trống, anh chị điền sau. Không lưu mật khẩu ở đây. */
export const HOA_DON_MAC_DINH = { nhaCungCap: '', mst: '', mauSo: '', kyHieu: '', email: '', ghiChu: '', thueSuat: '10%', kyKeKhai: 'thang', phanMem: 'misa' }   // thueSuat: ước VAT phiếu xuất chưa có HĐ; kyKeKhai thang|quy; phanMem misa|fast|day-du
export const CA_MAC_DINH = { ma: 'CA1', ten: 'Ca hành chính', gio_vao: '07:00', gio_ra: '17:00', gio_cong: 8 }
/**
 * Lương tháng 1 người theo kiểu lương:
 *  sx      = công × đơn giá công + Σ sản lượng × đơn giá (kg/cái, theo công đoạn/quy cách)
 *  co-dinh = lương cố định (chia theo công / ngày công chuẩn nếu bật coDinhTheoCong)
 *  sale    = lương cứng (như co-dinh) + hoa hồng % × doanh số (mặc định: tiền đã thu của khách; tuỳ chọn: giá trị giao hàng)
 * Rồi + phụ cấp + thưởng − phạt − ứng − BHXH (theo người: dong_bhxh; không khai → cấu hình chung).
 * Đơn giá sản lượng: nv.don_gia_sl (riêng từng người) nếu có, không thì bảng đơn giá chung.
 */
export function tinhLuong({ nv, cong, sanLuong = [], donGia = [], khoan = [], ung = [], doanhSo = 0, cfg = {} }) {
  const c = { ...CAU_HINH_LUONG, ...cfg }, kieu = nv.kieu_luong || 'sx'
  const tien_cong = kieu === 'sx' ? Math.round(cong * (nv.luong_ngay || 0)) : 0
  const co_ban = kieu === 'sx' ? 0 : Math.round(c.coDinhTheoCong ? (nv.luong_co_ban || 0) * Math.min(cong, c.ngayCongChuan) / (c.ngayCongChuan || 26) : nv.luong_co_ban || 0)
  const dongSl = kieu !== 'sx' ? [] : sanLuong.map((s) => {
    const g = nv.don_gia_sl > 0 ? { don_vi: nv.don_vi_sl === 'cai' ? 'cai' : 'kg', don_gia: nv.don_gia_sl } : donGiaCho(donGia, s)   // đơn giá riêng của người > bảng chung
    const qty = g ? (g.don_vi === 'cai' ? s.sl_dat : Number(s.kg_can) || 0) : 0
    return { ...s, don_vi: g ? g.don_vi : null, don_gia: g ? g.don_gia : 0, tien: g ? Math.round(qty * g.don_gia) : 0 }
  })
  const tien_sl = dongSl.reduce((a, x) => a + x.tien, 0)
  const hoa_hong = kieu === 'sale' ? Math.round(doanhSo * (nv.hoa_hong_pct || 0) / 100) : 0
  const tong = (l) => khoan.filter((k) => k.loai === l).reduce((a, k) => a + k.so_tien, 0)
  const phu_cap = (nv.phu_cap_thang || 0) + tong('phu-cap'), thuong = tong('thuong'), phat = tong('phat')
  const tienUng = ung.reduce((a, u) => a + u.so_tien, 0), bhxh = (nv.dong_bhxh == null ? c.bhxh : !!nv.dong_bhxh) ? Math.round((nv.bhxh_luong || 0) * c.bhxhPct / 100) : 0
  const tong_thu_nhap = tien_cong + co_ban + tien_sl + hoa_hong + phu_cap + thuong - phat
  return { kieu_luong: kieu, cong, tien_cong, co_ban, tien_sl, hoa_hong, doanh_so: doanhSo, phu_cap, thuong, phat, ung: tienUng, bhxh, tong_thu_nhap, thuc_linh: tong_thu_nhap - tienUng - bhxh, dong_sl: dongSl, sl_chua_gia: dongSl.filter((x) => !x.don_vi).length }
}
/** Ứng tiền trừ vào lương tháng: chỉ khoản ĐÃ CHI (người lao động đã nhận tiền), thang_tru = tháng. */
export const ungTruThang = (list, thang) => list.filter((u) => u.trang_thai === 'da-chi' && u.thang_tru === thang)
