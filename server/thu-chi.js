// Sổ thu chi + công nợ (tầng chung toàn công ty).
import { rid, one, all, str } from './db.js'
import { HANG_MUC as HM } from '../shared/kqkd.js'
import { NGANH } from '../shared/nganh/index.js'
import { soDaKhoa } from './khoa-so.js'
import { capSo } from './ma-so.js'
import { canTruAnh, CAN_TRU_LOAI } from '../shared/so-excel.js'
export const HANG_MUC = { thu: HM.thu.map((x) => x[0]), chi: HM.chi.map((x) => x[0]) }
// Phiếu thu / chi: kiểm tra khoản mục khớp loại, đối tượng thuộc công ty, quỹ tồn tại. Thu khách trừ công nợ khách; chi NCC trừ công nợ NCC.
export async function ghiThuChi(env, ctx, b) {
  const { tid, now, me } = ctx
  const loai = b.loai, hm = b.hang_muc, tien = Math.round(Number(b.so_tien))
  if (!HANG_MUC[loai] || !HANG_MUC[loai].includes(hm)) return { err: 'Loại phiếu / khoản mục không hợp lệ' }
  if (!(tien > 0)) return { err: 'Số tiền phải lớn hơn 0' }
  const ngay = String(b.ngay || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return { err: 'Ngày dạng YYYY-MM-DD' }
  const ks = await soDaKhoa(env, tid, ngay); if (ks) return { err: ks, status: 409 }
  // Hạng mục chịu khoản thu chi (KQKD từng hạng mục): 'chung' = toàn công ty; không gửi → hạng mục đang mở (trừ khi nganh_id: null)
  const mang = b.mang === 'chung' || b.nganh_id === null ? null : NGANH[b.mang] ? b.mang : ctx.ng
  if (!(await one(env, 'SELECT 1 FROM sx_quy WHERE tenant_id=? AND id=? AND deleted=0', tid, String(b.quy_id || '')))) return { err: 'Chọn quỹ', status: 400 }
  const chk = async (tb, v) => !v || !!(await one(env, `SELECT 1 FROM ${tb} WHERE tenant_id=? AND id=? AND deleted=0`, tid, String(v)))
  if (hm === 'thu-khach' && !b.khach_id) return { err: 'Phiếu thu khách cần chọn khách' }
  if (hm === 'chi-ncc' && !b.ncc_id) return { err: 'Phiếu chi NCC cần chọn nhà cung cấp' }
  if (hm === 'chi-tra-khach' && !b.khach_id) return { err: 'Phiếu trả lại tiền khách cần chọn khách' }
  if (!(await chk('sx_khach', b.khach_id)) || !(await chk('sx_ncc', b.ncc_id)) || !(await chk('sx_don_hang', b.don_id))) return { err: 'Không tìm thấy khách / NCC / đơn', status: 404 }
  const th = b.thang ? String(b.thang) : null; if (th && !/^\d{4}-\d{2}$/.test(th)) return { err: 'Tháng dạng YYYY-MM' }
  if (b.vay_id && !(await chk('sx_vay', b.vay_id))) return { err: 'Không tìm thấy khoản vay', status: 404 }
  const nid = rid(), so = str(b.so, 40) || (await capSo(env, tid, `${loai === 'thu' ? 'PT' : 'PC'}${ngay.slice(2, 4)}${ngay.slice(5, 7)}-`, 'sx_thu_chi', 'so'))   // số phiếu tự cấp theo tháng
  try {
    await env.DB.prepare('INSERT INTO sx_thu_chi(id,tenant_id,so,ngay,loai,quy_id,so_tien,hang_muc,khach_id,ncc_id,nhan_vien_id,don_id,thang,noi_dung,nguoi_lap,nganh_id,dau_tu_id,vay_id,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(nid, tid, so, ngay, loai, String(b.quy_id), tien, hm, b.khach_id || null, b.ncc_id || null, str(b.nhan_vien_id, 60) || null, b.don_id || null, th, str(b.noi_dung, 300), me.id, mang, b.dau_tu_id ? str(b.dau_tu_id, 60) : null, b.vay_id ? str(b.vay_id, 60) : null, now).run()
  } catch (e) { if (/UNIQUE/i.test(String(e && e.message))) return { err: 'Số phiếu đã tồn tại', status: 409 }; throw e }
  return { item: await one(env, 'SELECT * FROM sx_thu_chi WHERE id=?', nid) }
}
// Dòng sổ công nợ: ps = phát sinh (xuất hàng / nhập hàng), tt = thanh toán (thu khách / chi NCC).
/** Công nợ theo từng dòng; pv = phạm vi hạng mục (null = mọi hạng mục): mỗi hạng mục tự theo dõi phát sinh + thu/trả của mình. */
export async function congNoDong(env, tid, loai, id, pv = null) {
  const f = (id ? ' AND x=?' : '') + (pv ? ` AND ng IN (${pv.map(() => '?').join(',')})` : ''), a = [...(id ? [id] : []), ...(pv || [])]
  const ps = loai === 'ncc'
    ? await all(env, `SELECT * FROM (SELECT p.ncc_id AS x, p.nganh_id AS ng, p.ngay, p.so, 'Nhập ' || d.ma || ' ' || p.kg || ' kg' AS dien_giai, p.tri_gia AS so_tien FROM sx_kho_day_phieu p JOIN sx_ma_day d ON d.id=p.ma_day_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai='nhap' AND p.ncc_id IS NOT NULL
      UNION ALL SELECT p.ncc_id, p.nganh_id, p.ngay, p.so, 'Mua ' || sp.ma || ' × ' || p.so_luong, CAST(ROUND(p.so_luong * COALESCE(p.gia_von,0)) AS INTEGER) FROM sx_kho_tp_phieu p JOIN sx_san_pham sp ON sp.id=p.san_pham_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai='nhap' AND p.ncc_id IS NOT NULL) WHERE 1=1${f}`, tid, tid, ...a)
    : await all(env, `SELECT * FROM (SELECT p.khach_id AS x, p.nganh_id AS ng, p.ngay, p.so, CASE p.loai WHEN 'tra-gc' THEN 'Gia công ' ELSE 'Xuất ' END || sp.ma || ' × ' || p.so_luong AS dien_giai, CAST(ROUND(p.so_luong * COALESCE(p.don_gia,0) * (1 + COALESCE(p.thue_pct,0) / 100.0)) AS INTEGER) AS so_tien FROM sx_kho_tp_phieu p JOIN sx_san_pham sp ON sp.id=p.san_pham_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai IN ('xuat','tra-gc') AND p.khach_id IS NOT NULL
      UNION ALL SELECT khach_id, nganh_id, ngay, so, COALESCE(noi_dung, 'Chi trả lại tiền khách'), so_tien FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND hang_muc='chi-tra-khach' AND khach_id IS NOT NULL) WHERE 1=1${f}`, tid, tid, ...a)
  const tt = await all(env, `SELECT * FROM (SELECT ${loai === 'ncc' ? 'ncc_id' : 'khach_id'} AS x, nganh_id AS ng, ngay, so, COALESCE(noi_dung, hang_muc) AS dien_giai, so_tien FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND hang_muc=?) WHERE x IS NOT NULL${f}`, tid, loai === 'ncc' ? 'chi-ncc' : 'thu-khach', ...a)
  // Excel DM_KHACH H / DM_NCC F: nợ đầu kỳ khi bắt đầu dùng (không thuộc hạng mục nào → chỉ người xem mọi hạng mục thấy). CAN_TRU H / I: cấn trừ giảm (dấu −1: tăng) nợ.
  const dk = pv ? [] : await all(env, `SELECT id AS x, NULL AS ng, '' AS ngay, 'Đầu kỳ' AS so, 'Nợ đầu kỳ' AS dien_giai, no_dau_ky AS so_tien FROM ${loai === 'ncc' ? 'sx_ncc' : 'sx_khach'} WHERE tenant_id=? AND deleted=0 AND no_dau_ky IS NOT NULL AND no_dau_ky<>0${id ? ' AND id=?' : ''}`, tid, ...(id ? [id] : []))
  const ct = (await all(env, `SELECT * FROM (SELECT ${loai === 'ncc' ? 'ncc_id' : 'khach_id'} AS x, nganh_id AS ng, ngay, so, loai, so_tien FROM sx_can_tru WHERE tenant_id=? AND deleted=0) WHERE x IS NOT NULL${f}`, tid, ...a))
    .map((r) => { const v = canTruAnh(r.loai, r.so_tien)[loai === 'ncc' ? 'giam_ncc' : 'giam_kh']; return v == null ? null : { ...r, dien_giai: 'Cấn trừ: ' + (CAN_TRU_LOAI.find((l) => l[0] === r.loai)?.[1] || r.loai), so_tien: v } }).filter(Boolean)
  return [...dk.map((r) => ({ ...r, doi_tac_id: r.x, kieu: 'ps', nguon: 'dau-ky' })), ...ps.map((r) => ({ ...r, doi_tac_id: r.x, kieu: 'ps' })), ...tt.map((r) => ({ ...r, doi_tac_id: r.x, kieu: 'tt' })), ...ct.map((r) => ({ ...r, doi_tac_id: r.x, kieu: 'tt', nguon: 'can-tru' }))].sort((p, q) => (p.ngay < q.ngay ? -1 : p.ngay > q.ngay ? 1 : 0))
}

