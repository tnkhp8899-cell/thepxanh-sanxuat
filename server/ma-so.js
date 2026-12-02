// MÃ TỰ SINH (quy tắc "cái gì hệ thống sinh được thì không bắt gõ tay"): mã danh mục NV0001/KH0001/NCC0001 và số chứng từ DH2612-0001.
// Đếm theo công ty trong sx_ma_dem bằng 1 câu UPSERT … RETURNING (nguyên tử – tạo đồng thời không trùng); lần đầu mồi từ số lớn nhất đang có.
// Tiền tố danh mục đặt trong Tham số (cfg['tham-so'].maSo). Chỉ quản trị (chủ) sửa được mã đã cấp – mọi lần sửa vào nhật ký.
import { one } from './db.js'
import { docCauHinh } from './nhan-su.js'

/** Bảng → { cot, k: khoá tiền tố trong Tham số / tiền tố mặc định, ky: đánh số theo tháng chứng từ }. */
export const MA_TU_SINH = {
  'nhan-vien': { cot: 'ma', k: 'nhanVien', mac: 'NV' }, khach: { cot: 'ma', k: 'khach', mac: 'KH' }, ncc: { cot: 'ma', k: 'ncc', mac: 'NCC' },
  may: { cot: 'ma', k: 'may', mac: 'MAY' }, 'dau-tu': { cot: 'ma', k: 'dauTu', mac: 'DT' }, quy: { cot: 'ma', k: 'quy', mac: 'QUY' },
  'don-hang': { cot: 'so', mac: (o) => (o.trang_thai === 'bao-gia' ? 'BG' : 'DH'), ky: 'ngay' }, 'chuyen-giao': { cot: 'so', mac: 'CG', ky: 'ngay' }, lenh: { cot: 'so', mac: 'LSX', ky: 'ngay_bat_dau' }, 'nk-lo': { cot: 'so', mac: 'LO', ky: 'ngay' },
  'kho-tp': { cot: 'so', mac: (o) => ({ xuat: 'PX', 'tra-gc': 'PTG' })[o.loai] || 'NTP', ky: 'ngay' },
}
export const MAC_DINH_MA = { nhanVien: 'NV', khach: 'KH', ncc: 'NCC', may: 'MAY', dauTu: 'DT', quy: 'QUY' }
/** Bảng danh mục mà mã đã cấp chỉ quản trị sửa. */
export const MA_KHOA = new Set(['nhan-vien', 'khach', 'ncc', 'may', 'dau-tu', 'quy'])

const sach = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 8)

/** Cấp số tiếp theo cho (công ty, tiền tố) – nguyên tử. bang/cot dùng để mồi lần đầu từ mã lớn nhất đã có. */
export async function capSo(env, tid, tienTo, bang, cot, rong = 4) {
  const L = tienTo.length + 1
  const max = bang ? (await one(env, `SELECT MAX(CAST(substr(${cot},${L}) AS INTEGER)) AS m FROM ${bang} WHERE tenant_id=? AND ${cot} LIKE ? AND substr(${cot},${L}) GLOB '[0-9]*' AND substr(${cot},${L}) NOT GLOB '*[^0-9]*'`, tid, tienTo + '%'))?.m || 0 : 0
  const r = await one(env, 'INSERT INTO sx_ma_dem(tenant_id,k,n) VALUES(?,?,?) ON CONFLICT(tenant_id,k) DO UPDATE SET n=MAX(sx_ma_dem.n+1, excluded.n) RETURNING n', tid, tienTo, max + 1)
  return tienTo + String(r.n).padStart(rong, '0')
}
/** Tiền tố đầy đủ cho bản ghi `out` của bảng `name` (chứng từ: tiền tố + YYMM + '-'). */
export async function tienToCho(env, tid, name, out, cfg) {
  const d = MA_TU_SINH[name]; if (!d) return null
  if (d.k) { const ts = (cfg || (await docCauHinh(env, tid)))['tham-so']?.maSo || {}; return sach(ts[d.k]) || d.mac }
  const ngay = String(out[d.ky] || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10))
  return (typeof d.mac === 'function' ? d.mac(out) : d.mac) + ngay.slice(2, 4) + ngay.slice(5, 7) + '-'
}
/** Điền mã/số nếu còn trống. Trả true khi đã tự cấp (để thử lại khi đụng mã gõ tay trùng). */
export async function dienMa(env, tid, name, def, out) {
  const d = MA_TU_SINH[name]; if (!d || String(out[d.cot] || '').trim()) return false
  out[d.cot] = await capSo(env, tid, await tienToCho(env, tid, name, out), def.t, d.cot)
  return true
}
