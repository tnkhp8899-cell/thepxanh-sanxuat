// Lương & ứng tiền (tầng chung): chốt lương tháng → bảng lương (bản chụp) + phiếu chi lương tự sinh; duyệt / chi ứng tiền.
// Quyền: xem cần mục "luong"/"ung-tien" + đặc biệt "xem-luong"; chốt / mở kỳ lương cần "khoa-so"; duyệt/chi ứng cần quyền Duyệt.
import { rid, one, all, str } from './db.js'
import { nhatKy } from './audit.js'
import { ghiThuChi } from './thu-chi.js'
import { soDaKhoa } from './khoa-so.js'
import { docCauHinh, luongThang, gioVN } from './nhan-su.js'
import { sqlQuaNv } from './pham-vi.js'

const thangSau = (th) => { const [y, m] = th.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}` }
const kyChot = async (env, tid, th) => (await one(env, 'SELECT trang_thai FROM sx_ky_luong WHERE tenant_id=? AND thang=?', tid, th))?.trang_thai === 'chot'
/** Yêu cầu duyệt dùng chung (sx_duyet) — đợt giám sát sẽ thêm nhiều cấp. */
export async function taoDuyet(env, ctx, loai, bang, id, soTien, lyDo) {
  await env.DB.prepare('INSERT INTO sx_duyet(id,tenant_id,loai,bang,doi_tuong_id,so_tien,ly_do,cap,cap_can,trang_thai,nguoi_tao,lich_su,updated_at) VALUES(?,?,?,?,?,?,?,0,1,\'cho\',?,\'[]\',?)')
    .bind(rid(), ctx.tid, loai, bang, id, soTien, lyDo || null, ctx.me.id, ctx.now).run()
}
const ketDuyet = (env, ctx, bang, id, kq, ghiChu) => env.DB.prepare("UPDATE sx_duyet SET trang_thai=?, cap=1, lich_su=json_insert(COALESCE(lich_su,'[]'),'$[#]',json_object('cap',1,'user_id',?,'ket_qua',?,'at',?,'ghi_chu',?)), updated_at=? WHERE tenant_id=? AND bang=? AND doi_tuong_id=? AND trang_thai='cho'")
  .bind(kq, ctx.me.id, kq, ctx.now, ghiChu || null, ctx.now, ctx.tid, bang, id).run()

export async function luongRoute(req, env, ctx, m, name, id, act, body, J, E) {
  const { tid, now, me } = ctx
  // ---------- Ứng tiền ----------
  if (name === 'ung-tien' && m === 'POST') {
    if (!id) {   // quản lý lập hộ
      const [fp, ap] = sqlQuaNv(ctx.pv, 'id')
      const nv = await one(env, `SELECT id, ten FROM sx_nhan_vien WHERE tenant_id=? AND id=? AND deleted=0${fp}`, tid, String(body.nhan_vien_id || ''), ...ap); if (!nv) return E(req, 'Chọn nhân viên (thuộc hạng mục bạn quản lý)', 404)
      const tien = Math.round(Number(body.so_tien)); if (!(tien > 0) || tien > 100_000_000) return E(req, 'Số tiền không hợp lệ')
      const ngay = /^\d{4}-\d{2}-\d{2}$/.test(String(body.ngay)) ? body.ngay : gioVN(now).ngay, nid = rid()
      await env.DB.prepare("INSERT INTO sx_ung_tien(id,tenant_id,nhan_vien_id,ngay,so_tien,ly_do,trang_thai,thang_tru,nguoi_tao,updated_at) VALUES(?,?,?,?,?,?,'cho',?,?,?)").bind(nid, tid, nv.id, ngay, tien, str(body.ly_do, 200), ngay.slice(0, 7), me.id, now).run()
      await taoDuyet(env, ctx, 'ung-luong', 'ung-tien', nid, tien, str(body.ly_do, 200))
      const item = await one(env, 'SELECT * FROM sx_ung_tien WHERE id=?', nid); await nhatKy(env, ctx, 'ung-tien', nid, 'tao', null, item)
      return J(req, { item }, 201)
    }
    const [fu, au] = sqlQuaNv(ctx.pv, 'nhan_vien_id')
    const u = await one(env, `SELECT * FROM sx_ung_tien WHERE tenant_id=? AND id=? AND deleted=0${fu}`, tid, id, ...au); if (!u) return E(req, 'Không tìm thấy phiếu ứng', 404)
    if (act === 'duyet' || act === 'tu-choi') {
      if (u.trang_thai !== 'cho') return E(req, 'Phiếu không ở trạng thái chờ duyệt', 409)
      let th = /^\d{4}-\d{2}$/.test(String(body.thang_tru || '')) ? body.thang_tru : u.thang_tru || u.ngay.slice(0, 7)
      while (act === 'duyet' && (await kyChot(env, tid, th))) th = thangSau(th)   // tháng đã chốt lương → trừ tháng sau
      await env.DB.prepare('UPDATE sx_ung_tien SET trang_thai=?, thang_tru=?, nguoi_duyet=?, duyet_at=?, ghi_chu_duyet=?, updated_at=? WHERE id=?').bind(act === 'duyet' ? 'duyet' : 'tu-choi', th, me.id, now, str(body.ghi_chu, 200) || null, now, id).run()
      await ketDuyet(env, ctx, 'ung-tien', id, act === 'duyet' ? 'duyet' : 'tu-choi', str(body.ghi_chu, 200))
      const item = await one(env, 'SELECT * FROM sx_ung_tien WHERE id=?', id); await nhatKy(env, ctx, 'ung-tien', id, act, u, item)
      return J(req, { item })
    }
    if (act === 'chi') {
      if (u.trang_thai !== 'duyet') return E(req, 'Chỉ chi được phiếu đã duyệt', 409)
      const ngay = String(body.ngay || gioVN(now).ngay), nv = await one(env, 'SELECT ten FROM sx_nhan_vien WHERE id=?', u.nhan_vien_id)
      let th = u.thang_tru; while (await kyChot(env, tid, th)) th = thangSau(th)
      const r = await ghiThuChi(env, ctx, { loai: 'chi', hang_muc: 'chi-ung', so_tien: u.so_tien, ngay, quy_id: body.quy_id, nhan_vien_id: u.nhan_vien_id, thang: th, noi_dung: `Ứng lương – ${nv?.ten ?? ''}`, mang: ctx.pv ? (ctx.pv.includes(ctx.ng) ? ctx.ng : ctx.pv[0]) : 'chung' })
      if (r.err) return E(req, r.err, r.status || 400)
      await env.DB.prepare("UPDATE sx_ung_tien SET trang_thai='da-chi', thang_tru=?, chi_at=?, phieu_chi_id=?, updated_at=? WHERE id=?").bind(th, now, r.item.id, now, id).run()
      const item = await one(env, 'SELECT * FROM sx_ung_tien WHERE id=?', id); await nhatKy(env, ctx, 'ung-tien', id, 'chi', u, item)
      return J(req, { item, phieu_chi: r.item })
    }
    return E(req, 'Không hỗ trợ', 404)
  }
  // ---------- Kỳ lương ----------
  if (name === 'ky-luong' && m === 'GET') return J(req, { items: await all(env, 'SELECT * FROM sx_ky_luong WHERE tenant_id=? ORDER BY thang DESC LIMIT 36', tid) })
  if (name === 'bang-luong' && m === 'GET') {
    const th = url0(req).searchParams.get('thang') || ''
    const [fb, ab] = sqlQuaNv(ctx.pv, 'b.nhan_vien_id')
    return J(req, { items: await all(env, `SELECT b.*, n.ma, n.ten, n.bo_phan FROM sx_bang_luong b JOIN sx_nhan_vien n ON n.id=b.nhan_vien_id WHERE b.tenant_id=? AND b.deleted=0${th ? ' AND b.thang=?' : ''}${fb} ORDER BY b.thang DESC, n.ma LIMIT 2000`, tid, ...(th ? [th] : []), ...ab) })
  }
  if (name === 'ky-luong' && m === 'POST') {
    const th = String(id || ''); if (!/^\d{4}-\d{2}$/.test(th)) return E(req, 'Tháng dạng YYYY-MM')
    const ks = await soDaKhoa(env, tid, th); if (ks) return E(req, ks, 409)
    const ky = await one(env, 'SELECT * FROM sx_ky_luong WHERE tenant_id=? AND thang=?', tid, th)
    if (act === 'chot') {
      if (ky?.trang_thai === 'chot') return E(req, `Tháng ${th} đã chốt lương`, 409)
      const quy = body.quy_id ? await one(env, 'SELECT id FROM sx_quy WHERE tenant_id=? AND id=? AND deleted=0', tid, String(body.quy_id)) : null
      if (body.quy_id && !quy) return E(req, 'Không tìm thấy quỹ', 404)
      const ngayChi = /^\d{4}-\d{2}-\d{2}$/.test(String(body.ngay_chi || '')) ? body.ngay_chi : gioVN(now).ngay
      const cfg = await docCauHinh(env, tid), nvs = await all(env, 'SELECT * FROM sx_nhan_vien WHERE tenant_id=? AND deleted=0 AND active=1 ORDER BY ma', tid)
      await env.DB.prepare('DELETE FROM sx_bang_luong WHERE tenant_id=? AND thang=?').bind(tid, th).run()
      let tong = 0, luongSx = 0, soPhieu = 0
      for (const nv of nvs) {
        const l = await luongThang(env, tid, nv, th, cfg); if (!l.tong_thu_nhap && !l.ung && !l.cong) continue
        const bid = rid(); let pc = null
        if (quy && l.thuc_linh > 0) {
          const r = await ghiThuChi(env, ctx, { loai: 'chi', hang_muc: 'chi-luong', so_tien: l.thuc_linh, ngay: ngayChi, quy_id: quy.id, nhan_vien_id: nv.id, thang: th, noi_dung: `Lương ${th} – ${nv.ten}`, mang: 'chung' })
          if (r.err) return E(req, `${nv.ten}: ${r.err}`, r.status || 400)
          pc = r.item.id; soPhieu++
        }
        await env.DB.prepare('INSERT INTO sx_bang_luong(id,tenant_id,thang,nhan_vien_id,cong,tien_cong,tien_sl,phu_cap,thuong,phat,ung,bhxh,thuc_linh,kieu_luong,luong_co_ban,hoa_hong,doanh_so,chi_tiet,nguoi_chot,phieu_chi_id,da_chi,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
          .bind(bid, tid, th, nv.id, l.cong, l.tien_cong, l.tien_sl, l.phu_cap, l.thuong, l.phat, l.ung, l.bhxh, l.thuc_linh, l.kieu_luong, l.co_ban, l.hoa_hong, l.doanh_so, JSON.stringify({ mang: nv.mang, tong_thu_nhap: l.tong_thu_nhap, sl_chua_gia: l.sl_chua_gia }).slice(0, 2000), me.id, pc, pc ? 1 : 0, now).run()
        tong += l.tong_thu_nhap; if (l.kieu_luong === 'sx') luongSx += l.tong_thu_nhap
      }
      await env.DB.prepare("INSERT INTO sx_ky_luong(tenant_id,thang,trang_thai,tong,nguoi_chot,chot_at,quy_id,ngay_chi,updated_at) VALUES(?,?,'chot',?,?,?,?,?,?) ON CONFLICT(tenant_id,thang) DO UPDATE SET trang_thai='chot', tong=excluded.tong, nguoi_chot=excluded.nguoi_chot, chot_at=excluded.chot_at, quy_id=excluded.quy_id, ngay_chi=excluded.ngay_chi, updated_at=excluded.updated_at")
        .bind(tid, th, tong, me.id, now, quy?.id ?? null, quy ? ngayChi : null, now).run()
      // Lương sản xuất thực tế → chi phí tháng (chênh lệch giá vốn cuối tháng dùng số thật)
      const cp = await one(env, 'SELECT id FROM sx_chi_phi_thang WHERE tenant_id=? AND thang=? AND deleted=0', tid, th)
      if (cp) await env.DB.prepare('UPDATE sx_chi_phi_thang SET luong=?, updated_at=? WHERE id=?').bind(luongSx, now, cp.id).run()
      else await env.DB.prepare('INSERT INTO sx_chi_phi_thang(id,tenant_id,thang,luong,dien,khac,da_chot,updated_at) VALUES(?,?,?,?,0,0,0,?)').bind(rid(), tid, th, luongSx, now).run()
      const choChi = (await one(env, "SELECT COUNT(*) AS n FROM sx_ung_tien WHERE tenant_id=? AND deleted=0 AND trang_thai='duyet' AND thang_tru=?", tid, th)).n
      await nhatKy(env, ctx, 'ky-luong', th, 'chot', ky, { tong, luong_sx: luongSx, phieu_chi: soPhieu })
      return J(req, { thang: th, tong, luong_sx: luongSx, phieu_chi: soPhieu, ung_duyet_chua_chi: choChi })
    }
    if (act === 'mo') {
      if (ky?.trang_thai !== 'chot') return E(req, 'Kỳ lương chưa chốt', 409)
      const pcs = await all(env, 'SELECT phieu_chi_id FROM sx_bang_luong WHERE tenant_id=? AND thang=? AND phieu_chi_id IS NOT NULL', tid, th)
      for (const p of pcs) { const c = await one(env, 'SELECT ngay FROM sx_thu_chi WHERE id=?', p.phieu_chi_id); const e = c && (await soDaKhoa(env, tid, c.ngay)); if (e) return E(req, e, 409) }
      await env.DB.batch([...pcs.map((p) => env.DB.prepare('UPDATE sx_thu_chi SET deleted=1, updated_at=? WHERE tenant_id=? AND id=?').bind(now, tid, p.phieu_chi_id)),
        env.DB.prepare('DELETE FROM sx_bang_luong WHERE tenant_id=? AND thang=?').bind(tid, th),
        env.DB.prepare("UPDATE sx_ky_luong SET trang_thai='mo', updated_at=? WHERE tenant_id=? AND thang=?").bind(now, tid, th)])
      await nhatKy(env, ctx, 'ky-luong', th, 'mo-lai', ky, { huy_phieu_chi: pcs.length })
      return J(req, { ok: true, huy_phieu_chi: pcs.length })
    }
    return E(req, 'Không hỗ trợ', 404)
  }
  return null
}
const url0 = (req) => new URL(req.url)
