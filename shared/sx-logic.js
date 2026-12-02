// Quy tắc nghiệp vụ sản xuất rọ đá / lưới thép — dùng chung cho máy chủ (server/sx.js) và giao diện (src/modules/sx).
// Thuần JS, không phụ thuộc thư viện. Đơn vị: khối lượng kg, tiền VND (số nguyên), đơn giá VND/kg.

/** Mã dây = đường kính + loại mạ, vd D2.7-MK (mạ kẽm), D2.7-PVC. Mỗi mã dây có kho và giá bình quân riêng. */
export const LOAI_MA = { MK: 'Mạ kẽm', 'MK-NN': 'Mạ kẽm nhúng nóng', 'ĐP': 'Đen / chưa mạ', PVC: 'Mạ kẽm bọc PVC' }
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
/** Lương tháng 1 người = công × đơn giá công + Σ sản lượng × đơn giá + phụ cấp + thưởng − phạt − ứng − BHXH (10,5%). */
export function tinhLuong({ nv, cong, sanLuong, donGia, khoan, ung }) {
  const tien_cong = Math.round(cong * (nv.luong_ngay || 0))
  const dongSl = sanLuong.map((s) => {
    const g = donGiaCho(donGia, s)
    const qty = g ? (g.don_vi === 'cai' ? s.sl_dat : Number(s.kg_can) || 0) : 0
    return { ...s, don_vi: g ? g.don_vi : null, don_gia: g ? g.don_gia : 0, tien: g ? Math.round(qty * g.don_gia) : 0 }
  })
  const tien_sl = dongSl.reduce((a, x) => a + x.tien, 0)
  const tong = (l) => khoan.filter((k) => k.loai === l).reduce((a, k) => a + k.so_tien, 0)
  const phu_cap = (nv.phu_cap_thang || 0) + tong('phu-cap'), thuong = tong('thuong'), phat = tong('phat')
  const tienUng = ung.reduce((a, u) => a + u.so_tien, 0), bhxh = Math.round((nv.bhxh_luong || 0) * 0.105)
  const thuc_linh = tien_cong + tien_sl + phu_cap + thuong - phat - tienUng - bhxh
  return { cong, tien_cong, tien_sl, phu_cap, thuong, phat, ung: tienUng, bhxh, thuc_linh, dong_sl: dongSl, sl_chua_gia: dongSl.filter((x) => !x.don_vi).length }
}
/** Ứng tiền tính vào tháng: đã duyệt hoặc đã chi, thang_tru = tháng. */
export const ungTruThang = (list, thang) => list.filter((u) => (u.trang_thai === 'duyet' || u.trang_thai === 'da-chi') && u.thang_tru === thang)
