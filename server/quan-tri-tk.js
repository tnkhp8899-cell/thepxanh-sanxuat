// Quản trị tài khoản cho admin (anh Phong 9/12/2026): admin = chủ (owner) của công ty gốc (công ty được tạo đầu tiên).
//   GET   /api/quan-tri/tai-khoan        mọi tài khoản của mọi công ty: tên đăng nhập, tên, vai trò, công ty, ngày tạo, trạng thái
//   PATCH /api/quan-tri/tai-khoan/<id>   { hanh_dong: 'duyet' | 'khoa' | 'mo-khoa' } và/hoặc { role }
// Không bao giờ trả mật khẩu / băm mật khẩu.
import { one, all } from './db.js'
import { nhatKy } from './audit.js'

const ROLES = new Set(['owner', 'manager', 'dispatcher', 'accountant', 'driver'])

async function laAdmin(env, me) {
  if (me.role !== 'owner') return false
  const goc = await one(env, 'SELECT id FROM tenants ORDER BY created_at, id LIMIT 1')
  return !!goc && (me.goc || me.tenant_id) === goc.id
}
const trangThai = (u) => (u.duyet === 'cho' ? 'cho-duyet' : u.active ? 'hoat-dong' : 'da-khoa')

export async function quanTriTaiKhoan(req, env, me, m, id, body, J, E) {
  if (!(await laAdmin(env, me))) return E(req, 'Chỉ admin (chủ công ty gốc) quản lý được tất cả tài khoản', 403)
  const now = Date.now(), ctx = { tid: me.tenant_id, now, me }
  if (m === 'GET' && !id) {
    const rows = await all(env, `SELECT u.id, u.phone, u.name, u.role, u.tenant_id, t.name AS cong_ty, u.active, u.duyet, COALESCE(u.created_at, u.updated_at) AS tao
      FROM users u LEFT JOIN tenants t ON t.id=u.tenant_id ORDER BY (u.duyet='cho') DESC, tao DESC`)
    return J(req, { admin: true, items: rows.map((u) => ({ id: u.id, ten_dang_nhap: u.phone, ten: u.name, vai_tro: u.role, cong_ty_id: u.tenant_id, cong_ty: u.cong_ty || '—', ngay_tao: u.tao, trang_thai: trangThai(u) })) })
  }
  if (m === 'PATCH' && id) {
    const u = await one(env, 'SELECT * FROM users WHERE id=?', id); if (!u) return E(req, 'Không tìm thấy tài khoản', 404)
    const hd = String(body.hanh_dong || ''), set = { active: u.active, duyet: u.duyet || 'da-duyet', role: u.role }
    if (hd === 'duyet') { if (u.duyet !== 'cho') return E(req, 'Tài khoản này không ở trạng thái chờ duyệt', 409); set.duyet = 'da-duyet'; set.active = 1 }
    else if (hd === 'khoa') { if (u.id === me.id) return E(req, 'Không tự khoá tài khoản của mình', 409); set.active = 0 }
    else if (hd === 'mo-khoa') { if (u.duyet === 'cho') return E(req, 'Tài khoản đang chờ duyệt – hãy bấm Duyệt', 409); set.active = 1 }
    else if (hd) return E(req, 'Thao tác không hợp lệ')
    if (body.role !== undefined && body.role !== u.role) {
      if (!ROLES.has(body.role) || body.role === 'owner') return E(req, 'Vai trò không hợp lệ (không cấp quyền chủ qua đây)')
      if (u.id === me.id) return E(req, 'Không tự đổi vai trò của mình', 409)
      set.role = body.role
    }
    if (!hd && set.role === u.role) return E(req, 'Không có thay đổi')
    const st = [env.DB.prepare('UPDATE users SET active=?, duyet=?, role=?, vai_tro_id=?, updated_at=? WHERE id=?').bind(set.active, set.duyet, set.role, set.role !== u.role ? null : u.vai_tro_id ?? null, now, id)]
    if (!set.active) st.push(env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id))   // khoá → đăng xuất mọi máy
    await env.DB.batch(st)
    await nhatKy(env, ctx, 'users', id, hd || 'doi-vai-tro', { active: u.active, duyet: u.duyet, role: u.role }, { active: set.active, duyet: set.duyet, role: set.role })
    const n = await one(env, 'SELECT u.*, t.name AS cong_ty FROM users u LEFT JOIN tenants t ON t.id=u.tenant_id WHERE u.id=?', id)
    return J(req, { item: { id: n.id, ten_dang_nhap: n.phone, ten: n.name, vai_tro: n.role, cong_ty: n.cong_ty || '—', ngay_tao: n.created_at || n.updated_at, trang_thai: trangThai(n) } })
  }
  return E(req, 'Không hỗ trợ', 405)
}
