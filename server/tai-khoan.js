// Tài khoản nhân viên: nhập hàng loạt (tạo hồ sơ + tài khoản + gán vai trò), đặt lại mật khẩu, đổi mật khẩu lần đầu.
// Mật khẩu ban đầu do TRÌNH DUYỆT của chủ sinh ngẫu nhiên; máy chủ chỉ nhận "khoá" đã băm (không thấy mật khẩu gốc).
import { hashKey, verifyKey, keyOk } from './mat-khau.js'
import { rid, one, all, str } from './db.js'
import { nhatKy } from './audit.js'
import { mangHopLe, taoMau } from './quyen.js'
import { capSo, tienToCho } from './ma-so.js'

const normPhone = (v) => { const d = String(v || '').replace(/\D/g, ''); return d.startsWith('84') && d.length >= 11 ? '0' + d.slice(2) : d }
const KIEU = ['sx', 'co-dinh', 'sale']

export async function taiKhoan(req, env, me, m, sub, body, J, E) {
  const now = Date.now(), tid = me.tenant_id, ctx = { tid, now, me }
  if (sub === 'doi-mat-khau' && m === 'POST') {
    if (!keyOk(body.key_cu) || !keyOk(body.key_moi)) return E(req, 'Mật khẩu không hợp lệ')
    if (body.key_cu === body.key_moi) return E(req, 'Mật khẩu mới phải khác mật khẩu cũ')
    if (!(await verifyKey(body.key_cu, me.pw))) return E(req, 'Mật khẩu hiện tại không đúng', 403)
    await env.DB.batch([env.DB.prepare('UPDATE users SET pw=?, doi_mk=0, updated_at=? WHERE id=?').bind(await hashKey(body.key_moi), now, me.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND token<>?').bind(me.id, me.tok)])
    await nhatKy(env, ctx, 'tai-khoan', me.id, 'doi-mat-khau', null, null)
    return J(req, { ok: true })
  }
  if (me.role !== 'owner') return E(req, 'Chỉ chủ công ty quản lý tài khoản nhân viên', 403)
  if (sub === 'dat-lai' && m === 'POST') {
    const u = await one(env, 'SELECT * FROM users WHERE tenant_id=? AND id=?', tid, String(body.user_id || '')); if (!u) return E(req, 'Không tìm thấy tài khoản', 404)
    if (u.id === me.id) return E(req, 'Tự đổi mật khẩu của mình ở mục Tài khoản', 409)
    if (!keyOk(body.key)) return E(req, 'Mật khẩu không hợp lệ')
    await env.DB.batch([env.DB.prepare('UPDATE users SET pw=?, doi_mk=1, updated_at=? WHERE id=?').bind(await hashKey(body.key), now, u.id), env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id)])
    await nhatKy(env, ctx, 'tai-khoan', u.id, 'dat-lai-mat-khau', null, { phone: u.phone })
    return J(req, { ok: true })
  }
  if (sub === 'nhap' && m === 'POST') {
    const rows = Array.isArray(body.rows) ? body.rows : []; if (!rows.length || rows.length > 300) return E(req, 'Gửi 1–300 dòng')
    await taoMau(env, tid)
    const vts = await all(env, 'SELECT id, ma, ten, co_so, mang FROM sx_vai_tro WHERE tenant_id=? AND deleted=0', tid)
    const nvs = await all(env, 'SELECT id, ma, sdt, user_id FROM sx_nhan_vien WHERE tenant_id=? AND deleted=0', tid)
    const kq = []
    for (const [i, r] of rows.entries()) {
      const ten = str(r.ten, 80), sdt = normPhone(r.sdt), key = r.key, vtx = String(r.vai_tro || '').trim().toLowerCase()
      const vt = vts.find((v) => v.id === r.vai_tro || v.ma === vtx || v.ten.toLowerCase() === vtx) || vts.find((v) => v.ma === 'cong-nhan')
      const loi = !ten ? 'Thiếu họ tên' : !/^0\d{9}$/.test(sdt) ? 'SĐT không hợp lệ' : !keyOk(key) ? 'Thiếu mật khẩu ban đầu' : !vt ? 'Không có vai trò' : null
      if (loi) { kq.push({ dong: i + 1, ten, sdt, loi }); continue }
      if (await one(env, 'SELECT 1 FROM users WHERE phone=?', sdt)) { kq.push({ dong: i + 1, ten, sdt, loi: 'SĐT đã có tài khoản – bỏ qua (dùng Đặt lại mật khẩu nếu cần)' }); continue }
      const uid = rid(), nv = nvs.find((n) => n.sdt === sdt)
      const mgU = mangHopLe(r.mang), mangNv = JSON.stringify(mgU || mangHopLe(vt.mang) || ['ro-da'])   // hạng mục: theo dòng nhập → theo vai trò → Rọ đá
      const st = [env.DB.prepare('INSERT INTO users(id,tenant_id,phone,pw,name,role,vai_tro_id,mang,active,doi_mk,updated_at) VALUES(?,?,?,?,?,?,?,?,1,1,?)').bind(uid, tid, sdt, await hashKey(key), ten, vt.co_so, vt.id, mgU ? JSON.stringify(mgU) : null, now)]
      let nvId = nv?.id
      if (nv) st.push(env.DB.prepare("UPDATE sx_nhan_vien SET user_id=?, bo_phan=COALESCE(NULLIF(bo_phan,''),?), chuc_vu=COALESCE(NULLIF(chuc_vu,''),?), updated_at=? WHERE id=?").bind(uid, str(r.bo_phan, 60) || null, str(r.chuc_vu, 60) || null, now, nv.id))
      else {
        nvId = rid(); const ma = str(r.ma, 20) || (await capSo(env, tid, await tienToCho(env, tid, 'nhan-vien', {}), 'sx_nhan_vien', 'ma'))   // nhập hàng loạt cũng tự cấp NV0001…
        st.push(env.DB.prepare('INSERT INTO sx_nhan_vien(id,tenant_id,ma,ten,sdt,mang,bo_phan,chuc_vu,kieu_luong,user_id,active,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,1,?)').bind(nvId, tid, ma, ten, sdt, mangNv, str(r.bo_phan, 60) || 'san-xuat', str(r.chuc_vu, 60) || null, KIEU.includes(r.kieu_luong) ? r.kieu_luong : vt.co_so === 'driver' ? 'sx' : 'co-dinh', uid, now))
        nvs.push({ id: nvId, ma, sdt, user_id: uid })
      }
      try { await env.DB.batch(st) } catch (e) { kq.push({ dong: i + 1, ten, sdt, loi: /UNIQUE/i.test(String(e?.message)) ? 'Trùng mã nhân viên' : 'Lỗi ghi' }); continue }
      await nhatKy(env, ctx, 'tai-khoan', uid, 'nhap', null, { ten, sdt, vai_tro: vt.ma, nhan_vien_id: nvId })
      kq.push({ dong: i + 1, ten, sdt, ok: true, vai_tro: vt.ten, user_id: uid })
    }
    return J(req, { items: kq, tao: kq.filter((x) => x.ok).length })
  }
  return E(req, 'Không hỗ trợ', 404)
}
