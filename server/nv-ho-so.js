// Hồ sơ nhân viên mở rộng (đợt giống app xe): báo cáo tháng gửi từng NV (tự động 07:00 ngày 1 + gửi tay + lịch sử),
// ảnh nhân viên chụp gắn phiếu (nén trên máy, file trên VPS), lịch sử thay đổi đầy đủ của 1 nhân viên. KHÔNG OCR / AI.
import { coDacBiet } from '../shared/quyen.js'
import { rid, one, all, str } from './db.js'
import { nhatKy } from './audit.js'
import { gioVN, docCauHinh, luongThang } from './nhan-su.js'
import { sqlQuaNv } from './pham-vi.js'
import { LUONG_NV } from './quyen.js'

const thangTruoc = (th) => { let [y, m] = th.split('-').map(Number); m--; if (!m) { m = 12; y-- } return `${y}-${String(m).padStart(2, '0')}` }
const TIEN = ['tien_cong', 'co_ban', 'tien_sl', 'hoa_hong', 'phu_cap', 'thuong', 'phat', 'ung', 'bhxh', 'tong_thu_nhap', 'thuc_linh', 'doanh_so']

/** Bản chụp số liệu tháng của 1 NV: chấm công từng ngày, sản lượng, lương (phiếu đã chốt nếu có, không thì tạm tính). */
export async function duLieuThang(env, tid, nv, th, cfg) {
  const cc = await all(env, 'SELECT ngay, vao, ra, cong, co_vao, co_ra FROM sx_cham_cong WHERE tenant_id=? AND nhan_vien_id=? AND deleted=0 AND substr(ngay,1,7)=? ORDER BY ngay', tid, nv.id, th)
  const l = await luongThang(env, tid, nv, th, cfg)
  const phieu = await one(env, 'SELECT * FROM sx_bang_luong WHERE tenant_id=? AND nhan_vien_id=? AND thang=? AND deleted=0', tid, nv.id, th)
  const luong = phieu ? { da_chot: true, cong: phieu.cong, tien_cong: phieu.tien_cong, tien_sl: phieu.tien_sl, phu_cap: phieu.phu_cap, thuong: phieu.thuong, phat: phieu.phat, ung: phieu.ung, bhxh: phieu.bhxh, thuc_linh: phieu.thuc_linh, hoa_hong: phieu.hoa_hong, doanh_so: phieu.doanh_so }
    : { da_chot: false, ...Object.fromEntries(['cong', ...TIEN].map((k) => [k, l[k] ?? 0])) }
  return {
    thang: th, nv: { ma: nv.ma, ten: nv.ten, bo_phan: nv.bo_phan, chuc_vu: nv.chuc_vu, kieu_luong: nv.kieu_luong },
    cham_cong: { ngay: cc.length, cong: Math.round(cc.reduce((a, r) => a + (r.cong || 0), 0) * 100) / 100, muon: cc.filter((r) => String(r.co_vao || '').includes('muon')).length, som: cc.filter((r) => String(r.co_ra || '').includes('som')).length, xa: cc.filter((r) => /xa/.test((r.co_vao || '') + (r.co_ra || ''))).length, dong: cc },
    san_luong: (l.dong_sl || []).map((x) => ({ ngay: x.ngay, sl_dat: x.sl_dat, kg_can: x.kg_can, don_vi: x.don_vi, don_gia: x.don_gia, tien: x.tien })),
    luong,
  }
}
/** Gửi báo cáo tháng th cho các NV (ids rỗng = mọi NV đang làm trong phạm vi). Mỗi lần gửi là 1 dòng lịch sử. */
export async function guiBaoCao(env, { tid, now, me, pv }, th, ids, kieu) {
  const [fp, ap] = sqlQuaNv(pv, 'id'), cfg = await docCauHinh(env, tid)
  let nvs = await all(env, `SELECT * FROM sx_nhan_vien WHERE tenant_id=? AND deleted=0 AND active=1${fp} ORDER BY ma`, tid, ...ap)
  if (ids?.length) nvs = nvs.filter((n) => ids.includes(n.id))
  for (const nv of nvs) {
    const d = await duLieuThang(env, tid, nv, th, cfg)
    await env.DB.prepare('INSERT INTO sx_bao_cao_nv(id,tenant_id,nhan_vien_id,thang,kieu,nguoi_gui,gui_luc,du_lieu,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(rid(), tid, nv.id, th, kieu, me?.id || null, now, JSON.stringify(d), now).run()
  }
  return nvs.length
}
/** Hẹn giờ trên VPS (server-node, mỗi ngày lúc 07 giờ VN): ngày 1–3 tháng mới, công ty nào chưa gửi tự động tháng trước thì gửi (bù nếu máy chủ tắt đúng 07:00 ngày 1). */
export async function cronBaoCaoThang(env, now = Date.now()) {
  const vn = gioVN(now), day = +vn.ngay.slice(8, 10); if (day > 3 || +vn.gio.slice(0, 2) < 7) return 'bỏ qua (không phải 07:00 ngày 1–3)'
  const th = thangTruoc(vn.thang), out = []
  for (const t of await all(env, 'SELECT id FROM tenants WHERE COALESCE(an,0)=0')) {
    if (await one(env, "SELECT 1 FROM sx_bao_cao_nv WHERE tenant_id=? AND thang=? AND kieu='tu-dong' LIMIT 1", t.id, th)) continue
    // tháng chưa có số liệu (vd tháng trước khi bắt đầu dùng app) → không gửi báo cáo rỗng
    if (!(await one(env, 'SELECT 1 FROM sx_cham_cong WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,7)=? UNION ALL SELECT 1 FROM sx_san_luong WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,7)=? UNION ALL SELECT 1 FROM sx_bang_luong WHERE tenant_id=? AND deleted=0 AND thang=? LIMIT 1', t.id, th, t.id, th, t.id, th))) continue
    const n = await guiBaoCao(env, { tid: t.id, now, me: null, pv: null }, th, null, 'tu-dong'); if (n) out.push(`${t.id}:${n}`)
  }
  return `tháng ${th}: ${out.join(', ') || 'không có NV mới cần gửi'}`
}
const anLuong = (d) => ({ ...d, luong: undefined, san_luong: (d.san_luong || []).map(({ don_gia: _a, tien: _b, ...x }) => x) })

/** Nhánh quản lý: /sx/bao-cao-nv, /sx/anh, /sx/lich-su-nv */
export async function hoSoRoute(req, env, ctx, m, name, id, body, url, J, E) {
  const { tid, q, pv } = ctx, [fq, aq] = sqlQuaNv(pv, 'nhan_vien_id'), luong = coDacBiet(q, 'xem-luong')
  if (name === 'bao-cao-nv') {
    if (m === 'GET' && id) { const r = await one(env, `SELECT * FROM sx_bao_cao_nv WHERE tenant_id=? AND id=? AND deleted=0${fq}`, tid, id, ...aq); if (!r) return E(req, 'Không tìm thấy', 404); const d = JSON.parse(r.du_lieu); return J(req, { item: { ...r, du_lieu: luong ? d : anLuong(d) } }) }
    if (m === 'GET') {
      const th = url.searchParams.get('thang'), nv = url.searchParams.get('nhan_vien_id')
      const items = await all(env, `SELECT b.id, b.nhan_vien_id, b.thang, b.kieu, b.gui_luc, b.da_xem_luc, n.ma, n.ten, u.name AS nguoi_gui FROM sx_bao_cao_nv b JOIN sx_nhan_vien n ON n.id=b.nhan_vien_id LEFT JOIN users u ON u.id=b.nguoi_gui WHERE b.tenant_id=? AND b.deleted=0${th ? ' AND b.thang=?' : ''}${nv ? ' AND b.nhan_vien_id=?' : ''}${fq.replace('nhan_vien_id', 'b.nhan_vien_id')} ORDER BY b.gui_luc DESC LIMIT 500`, tid, ...(th ? [th] : []), ...(nv ? [nv] : []), ...aq)
      return J(req, { items })
    }
    if (m === 'POST') {
      const th = String(body.thang || ''); if (!/^\d{4}-\d{2}$/.test(th)) return E(req, 'Chọn tháng (YYYY-MM)')
      if (th > gioVN(ctx.now).thang) return E(req, 'Không gửi báo cáo tháng tương lai')
      const ids = Array.isArray(body.nhan_vien_ids) ? body.nhan_vien_ids.map(String).slice(0, 1000) : null
      const n = await guiBaoCao(env, ctx, th, ids, 'tay'); await nhatKy(env, ctx, 'bao-cao-nv', th, 'gui', null, { thang: th, so_nv: n })
      return n ? J(req, { ok: true, so_nv: n }, 201) : E(req, 'Không có nhân viên nào để gửi', 404)
    }
  }
  if (name === 'anh') {
    if (m === 'GET') {
      const nv = url.searchParams.get('nhan_vien_id'), bang = url.searchParams.get('bang'), bg = url.searchParams.get('ban_ghi_id')
      return J(req, { items: await all(env, `SELECT a.*, u.name AS nguoi FROM sx_anh a LEFT JOIN users u ON u.id=a.nguoi_chup WHERE a.tenant_id=? AND a.deleted=0${nv ? ' AND a.nhan_vien_id=?' : ''}${bang ? ' AND a.bang=?' : ''}${bg ? ' AND a.ban_ghi_id=?' : ''}${fq.replace('nhan_vien_id', 'a.nhan_vien_id')} ORDER BY a.at DESC LIMIT 300`, tid, ...[nv, bang, bg].filter(Boolean), ...aq) })
    }
    if (m === 'DELETE' && id) {
      const r = await one(env, `SELECT * FROM sx_anh WHERE tenant_id=? AND id=? AND deleted=0${fq}`, tid, id, ...aq); if (!r) return E(req, 'Không tìm thấy ảnh', 404)
      await env.DB.prepare('UPDATE sx_anh SET deleted=1, updated_at=? WHERE id=?').bind(ctx.now, id).run(); await nhatKy(env, ctx, 'anh', id, 'xoa', r, null)
      return J(req, { ok: true })
    }
  }
  if (name === 'lich-su-nv' && m === 'GET') {
    const nvId = String(url.searchParams.get('id') || ''), nv = await one(env, `SELECT id FROM sx_nhan_vien WHERE tenant_id=? AND id=? AND deleted=0${fq.replace('nhan_vien_id', 'id')}`, tid, nvId, ...aq)
    if (!nv) return E(req, 'Không tìm thấy nhân viên', 404)
    const like = `%"nhan_vien_id":"${nvId.replace(/[%_"\\]/g, '')}"%`
    const rows = await all(env, `SELECT k.at, k.bang, k.doi_tuong_id, k.hanh_dong, k.truoc, k.sau, k.vai_tro, u.name AS nguoi FROM sx_nhat_ky k LEFT JOIN users u ON u.id=k.user_id WHERE k.tenant_id=? AND (k.doi_tuong_id=? OR k.sau LIKE ? OR k.truoc LIKE ?
      OR (k.bang='anh' AND k.doi_tuong_id IN (SELECT id FROM sx_anh WHERE tenant_id=? AND nhan_vien_id=?))) ORDER BY k.at DESC LIMIT 300`, tid, nvId, like, like, tid, nvId)
    const bo = luong ? [] : [...LUONG_NV, ...TIEN, 'so_tien']
    const sach = (s) => { if (!s) return null; try { const o = JSON.parse(s); for (const k of bo) delete o[k]; return o } catch { return null } }
    return J(req, { items: rows.map((r) => ({ ...r, truoc: sach(r.truoc), sau: sach(r.sau) })) })
  }
  return null
}

const BANG_ANH = { 'san-luong': 'sx_san_luong', 'cham-cong': 'sx_cham_cong', 'giao-viec': 'sx_giao_viec', 'ung-tien': 'sx_ung_tien' }
/** App nhân viên: /sx/toi/bao-cao[?id=], /sx/toi/anh — chỉ của chính mình. */
export async function toiHoSo(req, env, ctx, nv, m, sub, body, url, J, E) {
  const { tid, now, me } = ctx
  if (sub === 'bao-cao' && m === 'GET') {
    const id = url.searchParams.get('id')
    if (id) { const r = await one(env, 'SELECT * FROM sx_bao_cao_nv WHERE tenant_id=? AND id=? AND nhan_vien_id=? AND deleted=0', tid, id, nv.id); if (!r) return E(req, 'Không tìm thấy báo cáo', 404)
      if (!r.da_xem_luc) await env.DB.prepare('UPDATE sx_bao_cao_nv SET da_xem_luc=? WHERE id=?').bind(now, id).run()
      const ct = await one(env, 'SELECT name, mst, dia_chi FROM tenants WHERE id=?', tid)
      return J(req, { item: { id: r.id, thang: r.thang, gui_luc: r.gui_luc, kieu: r.kieu, du_lieu: JSON.parse(r.du_lieu), cong_ty: { ten: ct?.name || '', mst: ct?.mst || '', dia_chi: ct?.dia_chi || '' } } }) }
    return J(req, { items: await all(env, 'SELECT id, thang, kieu, gui_luc, da_xem_luc FROM sx_bao_cao_nv WHERE tenant_id=? AND nhan_vien_id=? AND deleted=0 ORDER BY gui_luc DESC LIMIT 36', tid, nv.id) })
  }
  if (sub === 'anh') {
    if (m === 'GET') return J(req, { items: await all(env, 'SELECT id, media_id, bang, ban_ghi_id, ghi_chu, at FROM sx_anh WHERE tenant_id=? AND nhan_vien_id=? AND deleted=0 ORDER BY at DESC LIMIT 60', tid, nv.id) })
    if (m === 'POST') {
      const media = str(body.media_id, 80), bang = String(body.bang || 'khac'), bg = body.ban_ghi_id ? str(body.ban_ghi_id, 80) : null
      if (!/^[A-Za-z0-9_-]{16,80}$/.test(media)) return E(req, 'Mã ảnh không hợp lệ')
      if (!(await one(env, 'SELECT 1 FROM media WHERE id=? AND tenant_id=?', `${tid}/${media}`, tid))) return E(req, 'Chưa tải ảnh lên máy chủ', 409)
      if (bang !== 'khac' && !BANG_ANH[bang]) return E(req, 'Loại phiếu không hợp lệ')
      if (BANG_ANH[bang] && !(bg && (await one(env, `SELECT 1 FROM ${BANG_ANH[bang]} WHERE tenant_id=? AND id=? AND nhan_vien_id=? AND deleted=0`, tid, bg, nv.id)))) return E(req, 'Không tìm thấy phiếu của bạn để gắn ảnh', 404)
      const n = await one(env, 'SELECT COUNT(*) AS n FROM sx_anh WHERE tenant_id=? AND nhan_vien_id=? AND at>?', tid, nv.id, now - 864e5); if (n.n >= 60) return E(req, 'Đã đủ 60 ảnh trong 24 giờ', 429)
      const lat = Number(body.lat), lng = Number(body.lng), id = rid()
      await env.DB.prepare('INSERT INTO sx_anh(id,tenant_id,media_id,nhan_vien_id,bang,ban_ghi_id,ghi_chu,lat,lng,kich_thuoc,nguoi_chup,at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
        .bind(id, tid, media, nv.id, bang, bg, str(body.ghi_chu, 200) || null, Number.isFinite(lat) ? lat : null, Number.isFinite(lng) ? lng : null, Math.round(Number(body.kich_thuoc) || 0) || null, me.id, now, now).run()
      await nhatKy(env, ctx, 'anh', id, 'tao', null, { nhan_vien_id: nv.id, bang, ban_ghi_id: bg })
      return J(req, { item: await one(env, 'SELECT id, media_id, bang, ban_ghi_id, ghi_chu, at FROM sx_anh WHERE id=?', id) }, 201)
    }
  }
  return null
}
