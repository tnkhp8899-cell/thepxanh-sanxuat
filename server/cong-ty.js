// ĐA CÔNG TY: công ty = tenant (mọi bảng đã lọc theo tenant_id lấy từ PHIÊN — không tin máy khách gửi).
// Phiên mang tenant_id của công ty đang chọn; người dùng vào công ty khác công ty gốc phải có dòng cong_ty_thanh_vien.
//   GET  /api/cong-ty                 danh sách công ty mình được vào (+ công ty đang chọn)
//   POST /api/cong-ty/chon {id}       đổi công ty → phiên mới (token mới) gắn công ty đó
//   POST /api/cong-ty {ten,mst,dia_chi}   chủ đầu tư thêm công ty (cùng nhóm)        PATCH /api/cong-ty/<id>   sửa tên/MST/địa chỉ
//   DELETE /api/cong-ty/<id>          ẩn công ty (không xoá dữ liệu; không ẩn được công ty gốc)
//   GET  /api/cong-ty/hop-nhat?thang= Tổng quan HỢP NHẤT mọi công ty của chủ: doanh thu, lãi, quỹ, phải thu từng công ty + từng hạng mục
//   GET/POST /api/cong-ty/<id>/thanh-vien, DELETE …/thanh-vien/<userId>   người dùng từ công ty khác trong nhóm
import { rid, one, all, str } from './db.js'
import { kqkdThang } from './kqkd.js'
import { congNoDong } from './thu-chi.js'
import { gioVN } from './nhan-su.js'
import { mangHopLe } from './quyen.js'
import { nhatKy } from './audit.js'

const ROLE_TV = ['owner', 'manager', 'accountant', 'dispatcher']
/** Áp công ty của phiên vào người dùng (gọi trong auth). null = phiên không hợp lệ cho công ty đó. */
export async function apCongTy(env, r) {
  const goc = r.tenant_id
  if (!r.s_tid || r.s_tid === goc) return { ...r, goc }
  const tv = await one(env, 'SELECT * FROM cong_ty_thanh_vien WHERE user_id=? AND tenant_id=? AND active=1', r.id, r.s_tid)
  const t = tv && (await one(env, 'SELECT an FROM tenants WHERE id=?', r.s_tid))
  if (!tv || !t || t.an) return null
  return { ...r, goc, tenant_id: r.s_tid, role: tv.role, vai_tro_id: tv.vai_tro_id || null, mang: tv.mang || null, driver_id: null, branch: null }
}
const nhomCua = async (env, tid) => (await one(env, 'SELECT COALESCE(nhom_id,id) AS n FROM tenants WHERE id=?', tid))?.n || tid
/** Công ty người dùng được vào: công ty gốc + các công ty là thành viên (còn hiện). */
export async function dsCongTy(env, me) {
  const rows = await all(env, `SELECT t.id, t.name AS ten, t.mst, t.dia_chi, t.nhom_id, t.thu_tu, ? AS vai FROM tenants t WHERE t.id=?
    UNION SELECT t.id, t.name, t.mst, t.dia_chi, t.nhom_id, t.thu_tu, v.role FROM cong_ty_thanh_vien v JOIN tenants t ON t.id=v.tenant_id WHERE v.user_id=? AND v.active=1 AND t.an=0`, me.goc === me.tenant_id ? me.role : (await one(env, 'SELECT role FROM users WHERE id=?', me.id))?.role, me.goc, me.id)
  return rows.sort((a, b) => (a.id === me.goc ? -1 : b.id === me.goc ? 1 : a.thu_tu - b.thu_tu || String(a.ten).localeCompare(String(b.ten), 'vi')))
}
/** Chủ đầu tư của nhóm: là owner ở công ty đang chọn. Trả danh sách công ty (cùng nhóm) mình là owner. */
async function congTyChu(env, me) {
  if (me.role !== 'owner') return null
  const nhom = await nhomCua(env, me.tenant_id)
  return (await dsCongTy(env, me)).filter((c) => c.vai === 'owner' && (c.nhom_id || c.id) === nhom)
}
const ok = (v) => ({ ten: str(v.ten, 120), mst: str(v.mst, 20) || null, dia_chi: str(v.dia_chi, 300) || null })

export async function congTyRoute(req, env, me, m, parts, body, h) {
  const { J, E, newSession, pubUser, tenantRow, nextSeq } = h, [id, sub, sub2] = parts, now = Date.now()
  const ctx = { tid: me.tenant_id, now, me }
  if (m === 'GET' && !id) return J(req, { hien_tai: me.tenant_id, goc: me.goc, items: await dsCongTy(env, me) })
  if (m === 'POST' && id === 'chon') {
    const tid = String(body.id || ''), c = (await dsCongTy(env, me)).find((x) => x.id === tid)
    if (!c) return E(req, 'Bạn không có quyền vào công ty này', 403)
    const u = await one(env, 'SELECT * FROM users WHERE id=?', me.id)
    const tok = await newSession(env, { ...u, tenant_id: tid })
    await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(me.tok).run()   // phiên cũ hết hiệu lực
    const eff = await apCongTy(env, { ...u, s_tid: tid })
    return J(req, { token: tok, user: pubUser(eff), tenant: (await tenantRow(env, tid)) || { id: tid, name: c.ten, tenantId: tid } })
  }
  const chu = await congTyChu(env, me)
  if (!chu) return E(req, 'Chỉ chủ công ty dùng được mục này', 403)
  const cuaChu = (tid) => chu.some((c) => c.id === tid)
  if (m === 'GET' && id === 'hop-nhat') {
    const th = new URL(req.url).searchParams.get('thang') || gioVN(now).thang; if (!/^\d{4}-\d{2}$/.test(th)) return E(req, 'Tháng dạng YYYY-MM')
    const items = []
    for (const c of chu) {
      const k = await kqkdThang(env, c.id, th, null)
      const q = await one(env, "SELECT COALESCE((SELECT SUM(so_du_dau) FROM sx_quy WHERE tenant_id=? AND deleted=0),0) + COALESCE((SELECT SUM(CASE loai WHEN 'thu' THEN so_tien ELSE -so_tien END) FROM sx_thu_chi WHERE tenant_id=? AND deleted=0),0) AS v", c.id, c.id)
      const no = (await congNoDong(env, c.id, 'khach', null, null)).reduce((a, d) => a + (d.kieu === 'ps' ? d.so_tien : -d.so_tien), 0)
      const nv = await one(env, 'SELECT COUNT(*) AS n FROM sx_nhan_vien WHERE tenant_id=? AND deleted=0 AND active=1', c.id)
      items.push({ id: c.id, ten: c.ten, mst: c.mst, dt: k.cong_ty.dt, lai_gop: k.cong_ty.lai_gop, lnst: k.cong_ty.lnst, quy: q?.v || 0, phai_thu: no, nhan_vien: nv?.n || 0,
        hang_muc: k.mang.map((x) => ({ id: x.id, ten: x.ten, dt: x.dt, lai_gop: x.lai_gop, lnst: x.lnst })) })
    }
    const s = (f) => items.reduce((a, r) => a + (r[f] || 0), 0)
    return J(req, { thang: th, items, tong: { dt: s('dt'), lai_gop: s('lai_gop'), lnst: s('lnst'), quy: s('quy'), phai_thu: s('phai_thu'), nhan_vien: s('nhan_vien') } })
  }
  if (m === 'POST' && !id) {
    const v = ok(body); if (!v.ten) return E(req, 'Nhập tên công ty')
    const tid = rid('dn'), nhom = await nhomCua(env, me.tenant_id), seq = await nextSeq(env, tid, 1)
    const tenant = { id: tid, name: v.ten, plan: 'pro', createdAt: gioVN(now).ngay, tenantId: tid, updatedAt: now, profile: { legalName: v.ten, shortName: v.ten.toUpperCase(), taxCode: v.mst || '', address: v.dia_chi || '', phone: '', email: '', bankAccount: '', bankName: '', director: me.name || '', chiefAccountant: '', cashier: '', branches: [] } }
    await env.DB.batch([
      env.DB.prepare('INSERT INTO tenants(id,name,created_at,nhom_id,mst,dia_chi,thu_tu) VALUES(?,?,?,?,?,?,?)').bind(tid, v.ten, now, nhom, v.mst, v.dia_chi, chu.length),
      env.DB.prepare("INSERT INTO rows(tenant_id,coll,id,data,updated_at,deleted,seq) VALUES(?,'tenants',?,?,?,0,?)").bind(tid, tid, JSON.stringify(tenant), now, seq),
      env.DB.prepare("INSERT INTO cong_ty_thanh_vien(user_id,tenant_id,role,active,nguoi_them,updated_at) VALUES(?,?,'owner',1,?,?)").bind(me.id, tid, me.id, now),
    ])
    await nhatKy(env, ctx, 'cong-ty', tid, 'tao', null, v)
    return J(req, { item: await one(env, 'SELECT id, name AS ten, mst, dia_chi FROM tenants WHERE id=?', tid) }, 201)
  }
  if (!id || !cuaChu(id)) return E(req, 'Không tìm thấy công ty', 404)
  if (m === 'PATCH' && !sub) {
    const v = ok({ ...(await one(env, 'SELECT name AS ten, mst, dia_chi FROM tenants WHERE id=?', id)), ...body }); if (!v.ten) return E(req, 'Nhập tên công ty')
    await env.DB.prepare('UPDATE tenants SET name=?, mst=?, dia_chi=? WHERE id=?').bind(v.ten, v.mst, v.dia_chi, id).run()
    const tr = await tenantRow(env, id)
    if (tr) { const p = { ...(tr.profile || {}), legalName: v.ten, taxCode: v.mst || '', address: v.dia_chi || '' }; await env.DB.prepare("UPDATE rows SET data=?, updated_at=?, seq=? WHERE tenant_id=? AND coll='tenants' AND id=?").bind(JSON.stringify({ ...tr, name: v.ten, profile: p, updatedAt: now }), now, await nextSeq(env, id, 1), id, id).run() }
    await nhatKy(env, ctx, 'cong-ty', id, 'sua', null, v)
    return J(req, { item: await one(env, 'SELECT id, name AS ten, mst, dia_chi FROM tenants WHERE id=?', id) })
  }
  if (m === 'DELETE' && !sub) {
    if (id === me.goc || id === me.tenant_id) return E(req, 'Không ẩn được công ty gốc / công ty đang mở', 409)
    await env.DB.prepare('UPDATE tenants SET an=1 WHERE id=?').bind(id).run(); await nhatKy(env, ctx, 'cong-ty', id, 'an', null, null)
    return J(req, { ok: true })
  }
  if (sub === 'thanh-vien') {
    if (m === 'GET') return J(req, { items: await all(env, 'SELECT v.user_id, v.role, v.vai_tro_id, v.mang, v.active, u.name, u.phone, t.name AS cong_ty_goc FROM cong_ty_thanh_vien v JOIN users u ON u.id=v.user_id JOIN tenants t ON t.id=u.tenant_id WHERE v.tenant_id=? AND v.user_id<>? ORDER BY u.name', id, me.id) })
    if (m === 'POST') {
      const ph = String(body.phone || '').trim().toLowerCase(), role = ROLE_TV.includes(body.role) ? body.role : 'manager'
      const u = ph && (await one(env, 'SELECT id, tenant_id FROM users WHERE phone=? AND active=1', ph))
      if (!u || !chu.some((c) => c.id === u.tenant_id)) return E(req, 'Không tìm thấy tài khoản này trong các công ty của bạn', 404)
      if (u.tenant_id === id) return E(req, 'Tài khoản này thuộc chính công ty đó – phân quyền ở trang Phân quyền', 409)
      const vt = body.vai_tro_id ? await one(env, 'SELECT id FROM sx_vai_tro WHERE tenant_id=? AND id=? AND deleted=0', id, String(body.vai_tro_id)) : null
      const mang = mangHopLe(body.mang)
      await env.DB.prepare('INSERT INTO cong_ty_thanh_vien(user_id,tenant_id,role,vai_tro_id,mang,active,nguoi_them,updated_at) VALUES(?,?,?,?,?,1,?,?) ON CONFLICT(user_id,tenant_id) DO UPDATE SET role=excluded.role, vai_tro_id=excluded.vai_tro_id, mang=excluded.mang, active=1, updated_at=excluded.updated_at')
        .bind(u.id, id, role, vt?.id || null, mang ? JSON.stringify(mang) : null, me.id, now).run()
      await nhatKy(env, { ...ctx, tid: id }, 'cong-ty-thanh-vien', u.id, 'gan', null, { role, vai_tro_id: vt?.id || null, mang })
      return J(req, { ok: true }, 201)
    }
    if (m === 'DELETE' && sub2) {
      if (sub2 === me.id) return E(req, 'Không tự bỏ quyền của mình', 409)
      await env.DB.prepare('UPDATE cong_ty_thanh_vien SET active=0, updated_at=? WHERE tenant_id=? AND user_id=?').bind(now, id, sub2).run()
      await env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND tenant_id=?').bind(sub2, id).run()
      await nhatKy(env, { ...ctx, tid: id }, 'cong-ty-thanh-vien', sub2, 'bo', null, null)
      return J(req, { ok: true })
    }
  }
  return E(req, 'Không hỗ trợ', 405)
}
