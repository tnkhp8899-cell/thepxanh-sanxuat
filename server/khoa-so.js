// Khoá sổ tháng: sau khi khoá, chứng từ có ngày trong tháng (thu chi, kho dây, kho TP, sản lượng, gia công, chi phí tháng)
// không thêm / sửa / xoá được. Quyền: đặc biệt "khoa-so" (mặc định Giám đốc + Kế toán; chủ luôn được).
import { one, all, str } from './db.js'
import { nhatKy } from './audit.js'

/** Chuỗi lỗi nếu tháng của ngày/tháng đã khoá sổ, ngược lại null. */
export async function soDaKhoa(env, tid, ngayHoacThang) {
  const th = String(ngayHoacThang || '').slice(0, 7); if (!/^\d{4}-\d{2}$/.test(th)) return null
  const k = await one(env, 'SELECT khoa FROM sx_khoa_so WHERE tenant_id=? AND thang=?', tid, th)
  return k && k.khoa ? `Sổ tháng ${th} đã khoá – mở khoá sổ để sửa` : null
}
/** Bảng CRUD chung có ngày chứng từ → cột để kiểm khoá sổ. */
export const KHOA_COT = { 'kho-tp': 'ngay', 'gc-so': 'ngay', 'chi-phi-thang': 'thang', 'dau-tu-thang': 'thang', 'nk-lo': 'ngay' }

export async function khoaSoRoute(req, env, ctx, m, body, J, E) {
  const { tid, now, me } = ctx
  if (m === 'GET') return J(req, { items: await all(env, 'SELECT * FROM sx_khoa_so WHERE tenant_id=? ORDER BY thang DESC', tid) })
  if (m !== 'POST') return E(req, 'Không hỗ trợ', 405)
  const th = String(body.thang || ''); if (!/^\d{4}-\d{2}$/.test(th)) return E(req, 'Tháng dạng YYYY-MM')
  const khoa = body.khoa ? 1 : 0, cu = await one(env, 'SELECT * FROM sx_khoa_so WHERE tenant_id=? AND thang=?', tid, th)
  await env.DB.prepare('INSERT INTO sx_khoa_so(tenant_id,thang,khoa,nguoi,at,ghi_chu) VALUES(?,?,?,?,?,?) ON CONFLICT(tenant_id,thang) DO UPDATE SET khoa=excluded.khoa, nguoi=excluded.nguoi, at=excluded.at, ghi_chu=excluded.ghi_chu')
    .bind(tid, th, khoa, me.id, now, str(body.ghi_chu, 200) || null).run()
  await nhatKy(env, ctx, 'khoa-so', th, khoa ? 'khoa' : 'mo-khoa', cu, { khoa })
  return J(req, { item: await one(env, 'SELECT * FROM sx_khoa_so WHERE tenant_id=? AND thang=?', tid, th) })
}
