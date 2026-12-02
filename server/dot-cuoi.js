// ĐỢT CUỐI: báo giá / hợp đồng → đơn, xe & chuyến giao hàng (cước, xăng dầu tính vào đơn), sổ tài sản & thanh lý (gắn Quản lý đầu tư),
// hồ sơ theo khách (sx_tep của khách + đơn/báo giá của khách), ngân sách / chỉ tiêu tháng so thực tế (KQKD).
//   POST /sx/don-hang/<id>/chot {so_hop_dong?}  báo giá → đơn (số DH mới, giữ số BG)
//   GET  /sx/chi-phi-giao?tu&den               chi phí giao hàng theo đơn (doanh thu đơn, cước + xăng + phí, % doanh thu)
//   GET  /sx/tai-san?thang                      sổ tài sản: nguyên giá, KH tháng, luỹ kế, còn lại, hết KH; POST /sx/dau-tu/<id>/thanh-ly {ngay, gia}
//   GET  /sx/tep-khach?id                       file của khách + đơn/báo giá của khách
//   GET  /sx/chi-tieu?thang   POST /sx/chi-tieu {thang, mang, dong:[{chi_so, gia_tri}]}   POST /sx/chi-tieu/sao-chep {tu, den}
import { rid, one, all, str } from './db.js'
import { nhatKy } from './audit.js'
import { docCauHinh, gioVN } from './nhan-su.js'
import { capSo, tienToCho } from './ma-so.js'
import { kqkdThang } from './kqkd.js'
import { CHI_TIEU, mauChiTieu } from '../shared/dot-cuoi.js'
import { conLaiTaiSan } from '../shared/kqkd.js'

export const T_DC = {
  xe: { t: 'sx_xe', req: ['bien_so'], w: [], cols: { bien_so: 's', ten: 's', loai: 's', tai_trong_kg: 'n', dinh_muc_l: 'n', trang_thai: 's', ghi_chu: 's' }, order: 'bien_so', enums: { loai: ['nha', 'thue'], trang_thai: ['dung', 'ngung'] } },
  'chuyen-giao': { t: 'sx_chuyen_giao', ng: 1, req: ['so', 'ngay'], w: [], cols: { so: 's', ngay: 'd', xe_id: 's', tai_xe: 's', don_id: 's', phieu_id: 's', khach_id: 's', diem_den: 's', km: 'n', kg: 'n', cuoc: 'i', nhien_lieu: 'i', phi_khac: 'i', ghi_chu: 's' }, order: 'ngay DESC, so DESC' },
  'chi-tieu': { t: 'sx_chi_tieu', ro: true, order: 'thang DESC' },
}
const thangOk = (s) => typeof s === 'string' && /^\d{4}-\d{2}$/.test(s)
const ngayOk = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
const pvSql = (pv, cot) => (pv ? [` AND ${cot} IN (${pv.map(() => '?').join(',')})`, pv] : ['', []])

/** Chuyến giao: lấy đơn/khách/kg từ phiếu xuất; xăng dầu = km × định mức xe ÷ 100 × giá dầu (Tham số) khi để trống. Sửa body tại chỗ rồi để CRUD chung ghi. */
async function chuanChuyen(env, ctx, body, cu) {
  const { tid } = ctx, v = { ...(cu || {}), ...body }
  if (body.phieu_id) {
    const p = await one(env, "SELECT don_id, khach_id, kg_can FROM sx_kho_tp_phieu WHERE tenant_id=? AND id=? AND loai='xuat' AND deleted=0", tid, String(body.phieu_id))
    if (!p) return 'Không tìm thấy phiếu xuất'
    if (!body.don_id && p.don_id) body.don_id = v.don_id = p.don_id
    if (!body.khach_id && p.khach_id) body.khach_id = v.khach_id = p.khach_id
    if (body.kg == null && p.kg_can) body.kg = v.kg = p.kg_can
  }
  if (body.don_id && !body.khach_id) { const d = await one(env, 'SELECT khach_id FROM sx_don_hang WHERE tenant_id=? AND id=? AND deleted=0', tid, String(body.don_id)); if (!d) return 'Không tìm thấy đơn hàng'; body.khach_id = d.khach_id }
  const tuTinh = (body.nhien_lieu == null || body.nhien_lieu === '') && ('km' in body || 'xe_id' in body || !cu)
  if (tuTinh && Number(v.km) > 0 && v.xe_id) {
    const xe = await one(env, 'SELECT dinh_muc_l FROM sx_xe WHERE tenant_id=? AND id=? AND deleted=0', tid, String(v.xe_id)), gia = Number((await docCauHinh(env, tid))['tham-so'].giaDau) || 0
    if (xe?.dinh_muc_l > 0 && gia > 0) body.nhien_lieu = Math.round(Number(v.km) * xe.dinh_muc_l / 100 * gia)
  }
  return null
}
async function chotBaoGia(env, ctx, id, body) {
  const { tid, now, pv } = ctx, [pq, pa] = pvSql(pv, 'nganh_id')
  const d = await one(env, `SELECT * FROM sx_don_hang WHERE tenant_id=? AND id=? AND deleted=0${pq}`, tid, id, ...pa)
  if (!d) return { err: 'Không tìm thấy', status: 404 }
  if (d.trang_thai !== 'bao-gia') return { err: 'Chỉ báo giá mới chốt thành đơn được', status: 409 }
  if (!(await one(env, 'SELECT 1 FROM sx_don_hang_dong WHERE tenant_id=? AND don_id=? AND deleted=0', tid, id))) return { err: 'Báo giá chưa có dòng hàng' }
  const ngay = gioVN(now).ngay, so = await capSo(env, tid, await tienToCho(env, tid, 'don-hang', { ngay, trang_thai: 'moi' }), 'sx_don_hang', 'so')
  await env.DB.prepare("UPDATE sx_don_hang SET trang_thai='moi', so=?, so_bao_gia=?, so_hop_dong=COALESCE(?, so_hop_dong), ngay_chot=?, updated_at=? WHERE id=?").bind(so, d.so, str(body.so_hop_dong, 40) || null, ngay, now, id).run()
  const item = await one(env, 'SELECT * FROM sx_don_hang WHERE id=?', id); await nhatKy(env, ctx, 'don-hang', id, 'chot-bao-gia', d, item)
  return { item }
}
async function chiPhiGiao(env, ctx, tu, den) {
  if (!ngayOk(tu) || !ngayOk(den)) return { err: 'Chọn khoảng ngày' }
  const { tid, pv } = ctx, [pq, pa] = pvSql(pv, 'c.nganh_id')
  const rows = await all(env, `SELECT c.don_id, h.so, h.ngay, k.ten AS khach, COUNT(*) AS chuyen, SUM(COALESCE(c.km,0)) AS km, SUM(COALESCE(c.kg,0)) AS kg, SUM(COALESCE(c.cuoc,0)) AS cuoc, SUM(COALESCE(c.nhien_lieu,0)) AS nhien_lieu, SUM(COALESCE(c.phi_khac,0)) AS phi_khac,
    (SELECT SUM(d.so_luong * COALESCE(d.don_gia,0)) FROM sx_don_hang_dong d WHERE d.tenant_id=c.tenant_id AND d.don_id=c.don_id AND d.deleted=0) AS gia_tri
    FROM sx_chuyen_giao c LEFT JOIN sx_don_hang h ON h.id=c.don_id LEFT JOIN sx_khach k ON k.id=COALESCE(c.khach_id, h.khach_id)
    WHERE c.tenant_id=? AND c.deleted=0 AND c.ngay BETWEEN ? AND ?${pq} GROUP BY c.don_id ORDER BY MAX(c.ngay) DESC`, tid, tu, den, ...pa)
  const items = rows.map((r) => { const tong = r.cuoc + r.nhien_lieu + r.phi_khac; return { ...r, id: r.don_id || 'khong-don', tong, pct: r.gia_tri ? Math.round(tong / r.gia_tri * 1000) / 10 : null, d_kg: r.kg ? Math.round(tong / r.kg) : null } })
  const t = (k) => items.reduce((a, r) => a + (r[k] || 0), 0)
  return { tu, den, items, tong: { chuyen: t('chuyen'), km: t('km'), kg: t('kg'), cuoc: t('cuoc'), nhien_lieu: t('nhien_lieu'), phi_khac: t('phi_khac'), tong: t('tong'), gia_tri: t('gia_tri') } }
}
async function soTaiSan(env, ctx, th) {
  if (!thangOk(th)) return { err: 'Chọn tháng' }
  const { tid, pv } = ctx, [pq, pa] = pvSql(pv, 'd.mang')
  const ds = await all(env, `SELECT d.*, m.ma AS may_ma, m.ten AS may_ten FROM sx_dau_tu d LEFT JOIN sx_may m ON m.id=d.may_id WHERE d.tenant_id=? AND d.deleted=0${pq} ORDER BY d.ngay_bat_dau DESC`, tid, ...pa)
  const items = ds.map((d) => ({ ...d, ...conLaiTaiSan(d, th) }))
  const t = (k) => items.reduce((a, r) => a + (r[k] || 0), 0)
  return { thang: th, items, tong: { von: t('von'), khau_hao_thang: t('khau_hao_thang'), luy_ke: t('luy_ke'), con_lai: t('con_lai') } }
}
async function thanhLy(env, ctx, id, body) {
  const { tid, now, pv } = ctx, [pq, pa] = pvSql(pv, 'mang')
  const d = await one(env, `SELECT * FROM sx_dau_tu WHERE tenant_id=? AND id=? AND deleted=0${pq}`, tid, id, ...pa); if (!d) return { err: 'Không tìm thấy', status: 404 }
  if (body.huy) {   // bỏ thanh lý (ghi nhầm)
    await env.DB.prepare("UPDATE sx_dau_tu SET trang_thai='dang-chay', ngay_thanh_ly=NULL, gia_thanh_ly=NULL, updated_at=? WHERE id=?").bind(now, id).run()
  } else {
    const ngay = ngayOk(body.ngay) ? body.ngay : gioVN(now).ngay, gia = Math.max(0, Math.round(Number(body.gia) || 0))
    if (ngay < d.ngay_bat_dau) return { err: 'Ngày thanh lý trước ngày bắt đầu' }
    await env.DB.prepare("UPDATE sx_dau_tu SET trang_thai='thanh-ly', ngay_thanh_ly=?, gia_thanh_ly=?, updated_at=? WHERE id=?").bind(ngay, gia, now, id).run()
  }
  const item = await one(env, 'SELECT * FROM sx_dau_tu WHERE id=?', id); await nhatKy(env, ctx, 'dau-tu', id, body.huy ? 'bo-thanh-ly' : 'thanh-ly', d, item)
  return { item: { ...item, ...conLaiTaiSan(item, String(item.ngay_thanh_ly || gioVN(now).ngay).slice(0, 7)) } }
}
async function tepKhach(env, ctx, id) {
  const { tid } = ctx
  if (!(await one(env, 'SELECT 1 FROM sx_khach WHERE tenant_id=? AND id=? AND deleted=0', tid, id))) return { err: 'Không tìm thấy khách', status: 404 }
  const items = await all(env, `SELECT t.id, t.bang, t.ban_ghi_id, t.ten, t.media_id, t.mime, t.kich_thuoc, t.at, h.so AS don_so, h.trang_thai AS don_tt FROM sx_tep t LEFT JOIN sx_don_hang h ON h.id=t.ban_ghi_id AND t.bang IN ('don-hang','bao-gia')
    WHERE t.tenant_id=? AND t.deleted=0 AND ((t.bang='khach' AND t.ban_ghi_id=?) OR (t.bang IN ('don-hang','bao-gia') AND h.khach_id=? AND h.deleted=0)) ORDER BY t.at DESC LIMIT 500`, tid, id, id)
  return { items }
}
/** Chỉ tiêu tháng: kế hoạch (sx_chi_tieu) so thực tế (KQKD tháng + sản lượng + chi phí giao). */
async function chiTieu(env, ctx, th) {
  if (!thangOk(th)) return { err: 'Chọn tháng' }
  const { tid, pv, now } = ctx, cfg = (await docCauHinh(env, tid))['tham-so'], kq = await kqkdThang(env, tid, th, pv)
  const [pq, pa] = pvSql(pv, 'nganh_id')
  const sl = await all(env, `SELECT nganh_id, SUM(COALESCE(kg_can,0)) AS kg FROM sx_san_luong WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,7)=?${pq} GROUP BY nganh_id`, tid, th, ...pa)
  const cg = await all(env, `SELECT nganh_id, SUM(COALESCE(cuoc,0)+COALESCE(nhien_lieu,0)+COALESCE(phi_khac,0)) AS t FROM sx_chuyen_giao WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,7)=?${pq} GROUP BY nganh_id`, tid, th, ...pa)
  const hang = { cong_ty: { ...kq.cong_ty, san_luong_kg: sl.reduce((a, r) => a + r.kg, 0), cp_giao_hang: cg.reduce((a, r) => a + r.t, 0) } }
  for (const r of kq.mang) hang[r.id] = { ...r, san_luong_kg: sl.find((s) => s.nganh_id === r.id)?.kg || 0, cp_giao_hang: cg.find((s) => s.nganh_id === r.id)?.t || 0 }
  const kh = (await all(env, 'SELECT mang, chi_so, gia_tri, ghi_chu FROM sx_chi_tieu WHERE tenant_id=? AND thang=? AND deleted=0', tid, th)).filter((r) => r.mang === 'cong_ty' || hang[r.mang])
  const vn = gioVN(now), ngayThang = new Date(Date.UTC(+th.slice(0, 4), +th.slice(5, 7), 0)).getUTCDate()
  const daQua = vn.thang > th ? ngayThang : vn.thang < th ? 0 : +vn.ngay.slice(8, 10)
  const items = kh.map((r) => { const thuc = Math.round(hang[r.mang]?.[r.chi_so] || 0); return { id: r.mang + '|' + r.chi_so, ...r, ke_hoach: r.gia_tri, thuc_te: thuc, ...mauChiTieu(r.chi_so, r.gia_tri, thuc, daQua / ngayThang, cfg) } })
  return { thang: th, items, mang: [{ id: 'cong_ty', ten: 'Toàn công ty' }, ...kq.mang.map((r) => ({ id: r.id, ten: r.ten }))], tien_do_thang: Math.round(daQua / ngayThang * 100), chi_so: CHI_TIEU }
}
async function luuChiTieu(env, ctx, b) {
  const { tid, now } = ctx
  if (!thangOk(b.thang)) return { err: 'Chọn tháng' }
  const mang = str(b.mang, 40) || 'cong_ty'; if (!Array.isArray(b.dong)) return { err: 'Thiếu chỉ tiêu' }
  let n = 0
  for (const d of b.dong) {
    if (!CHI_TIEU.some((c) => c.k === d.chi_so)) return { err: 'Chỉ tiêu không hợp lệ: ' + d.chi_so }
    const cu = await one(env, 'SELECT id FROM sx_chi_tieu WHERE tenant_id=? AND thang=? AND mang=? AND chi_so=? AND deleted=0', tid, b.thang, mang, d.chi_so)
    const gt = d.gia_tri === '' || d.gia_tri == null ? null : Math.round(Number(d.gia_tri))
    if (gt != null && !Number.isFinite(gt)) return { err: 'Số không hợp lệ' }
    if (cu && gt == null) await env.DB.prepare('UPDATE sx_chi_tieu SET deleted=1, updated_at=? WHERE id=?').bind(now, cu.id).run()
    else if (cu) await env.DB.prepare('UPDATE sx_chi_tieu SET gia_tri=?, ghi_chu=?, updated_at=? WHERE id=?').bind(gt, str(d.ghi_chu, 200) || null, now, cu.id).run()
    else if (gt != null) await env.DB.prepare('INSERT INTO sx_chi_tieu(id,tenant_id,thang,mang,chi_so,gia_tri,ghi_chu,updated_at) VALUES(?,?,?,?,?,?,?,?)').bind(rid(), tid, b.thang, mang, d.chi_so, gt, str(d.ghi_chu, 200) || null, now).run()
    else continue
    n++
  }
  await nhatKy(env, ctx, 'chi-tieu', b.thang + '|' + mang, 'luu', null, { dong: b.dong })
  return { ok: true, n }
}
async function saoChepChiTieu(env, ctx, b) {
  const { tid, now } = ctx
  if (!thangOk(b.tu) || !thangOk(b.den) || b.tu === b.den) return { err: 'Chọn tháng nguồn và tháng đích khác nhau' }
  const ds = await all(env, 'SELECT mang, chi_so, gia_tri, ghi_chu FROM sx_chi_tieu WHERE tenant_id=? AND thang=? AND deleted=0', tid, b.tu)
  if (!ds.length) return { err: 'Tháng nguồn chưa có chỉ tiêu' }
  let n = 0
  for (const r of ds) if (!(await one(env, 'SELECT 1 FROM sx_chi_tieu WHERE tenant_id=? AND thang=? AND mang=? AND chi_so=? AND deleted=0', tid, b.den, r.mang, r.chi_so))) {
    await env.DB.prepare('INSERT INTO sx_chi_tieu(id,tenant_id,thang,mang,chi_so,gia_tri,ghi_chu,updated_at) VALUES(?,?,?,?,?,?,?,?)').bind(rid(), tid, b.den, r.mang, r.chi_so, r.gia_tri, r.ghi_chu, now).run(); n++
  }
  await nhatKy(env, ctx, 'chi-tieu', b.den, 'sao-chep', null, { tu: b.tu, n })
  return { ok: true, n }
}
/** Thẻ "Chỉ tiêu tháng" (Tài chính / Tổng quan): chỉ tiêu xấu nhất. */
export async function theChiTieu(env, ctx) {
  const r = await chiTieu(env, ctx, gioVN(ctx.now).thang); if (r.err) return null
  if (!r.items.length) return { k: 'chi-tieu', nhan: 'Chỉ tiêu tháng', so: '—', phu: 'Chưa đặt chỉ tiêu tháng này', mau: 'vang', canh: 'Chưa đặt chỉ tiêu', to: '/owner/chi-tieu' }
  const rank = { do: 0, vang: 1, xanh: 2 }, ds = [...r.items].sort((a, b) => rank[a.mau] - rank[b.mau]), x = ds[0], c = CHI_TIEU.find((c) => c.k === x.chi_so)
  const dat = r.items.filter((i) => i.mau === 'xanh').length, ten = x.mang === 'cong_ty' ? '' : ' · ' + (r.mang.find((m) => m.id === x.mang)?.ten || x.mang)
  return { k: 'chi-tieu', nhan: 'Chỉ tiêu tháng', so: `${dat}/${r.items.length} đạt`, phu: `${c?.ten || x.chi_so}${ten}: ${x.pct}% (tháng đã qua ${r.tien_do_thang}%)`, mau: x.mau, canh: x.mau === 'xanh' ? '' : `${c?.ten || x.chi_so} ${x.mau === 'do' ? 'chậm' : 'gần đạt'}`, to: '/owner/chi-tieu' }
}
export async function dotCuoiRoute(req, env, ctx, m, name, id, act, body, url, J, E) {
  const sp = (k) => url.searchParams.get(k) || ''
  if (name === 'don-hang' && m === 'POST' && id && act === 'chot') { const r = await chotBaoGia(env, ctx, id, body); return r.err ? E(req, r.err, r.status || 400) : J(req, r) }
  if (name === 'chuyen-giao' && (m === 'POST' || m === 'PATCH') && !act) {   // chuẩn hoá rồi để CRUD chung ghi
    const cu = id ? await one(env, 'SELECT * FROM sx_chuyen_giao WHERE tenant_id=? AND id=? AND deleted=0', ctx.tid, id) : null
    if (id && !cu) return E(req, 'Không tìm thấy', 404)
    const e = await chuanChuyen(env, ctx, body, cu); if (e) return E(req, e, 404)
    return null
  }
  if (name === 'chi-phi-giao' && m === 'GET') { const r = await chiPhiGiao(env, ctx, sp('tu'), sp('den')); return r.err ? E(req, r.err) : J(req, r) }
  if (name === 'tai-san' && m === 'GET') { const r = await soTaiSan(env, ctx, sp('thang')); return r.err ? E(req, r.err) : J(req, r) }
  if (name === 'dau-tu' && m === 'POST' && id && act === 'thanh-ly') { const r = await thanhLy(env, ctx, id, body); return r.err ? E(req, r.err, r.status || 400) : J(req, r) }
  if (name === 'tep-khach' && m === 'GET') { const r = await tepKhach(env, ctx, sp('id')); return r.err ? E(req, r.err, r.status || 400) : J(req, r) }
  if (name === 'chi-tieu') {
    if (m === 'GET' && !id) { const r = await chiTieu(env, ctx, sp('thang')); return r.err ? E(req, r.err) : J(req, r) }
    if (m === 'POST' && id === 'sao-chep') { const r = await saoChepChiTieu(env, ctx, body); return r.err ? E(req, r.err) : J(req, r) }
    if (m === 'POST' && !id) { const r = await luuChiTieu(env, ctx, body); return r.err ? E(req, r.err) : J(req, r) }
    return E(req, 'Không hỗ trợ', 405)
  }
  return null
}
