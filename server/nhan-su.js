// TẦNG CHUNG toàn công ty: nhân sự, ca/xưởng, giao việc, chấm công, đơn giá sản lượng, khoản lương, cấu hình,
// và API riêng của app nhân viên /api/sx/toi/* (vai trò công nhân chỉ dùng được nhánh này).
// Học từ app xe (/workspace/fleetpro, chỉ đọc): cờ chấm công, luồng ứng tiền, phiếu lương cộng/trừ.
import { moAndon } from './xuong-sx.js'
import { coChamCong, tinhCong, tinhLuong, ungTruThang, CAU_HINH_LUONG, CA_MAC_DINH, THAM_SO_MAC_DINH, HOA_DON_MAC_DINH } from '../shared/sx-logic.js'
import { nhatKy } from './audit.js'
import { chuanHoaThongBao } from '../shared/thong-bao.js'
import { CAU_HINH_MANG } from '../shared/kqkd.js'
import { sqlQuaNv } from './pham-vi.js'
import { rid, one, all, str } from './db.js'
import { coDacBiet } from '../shared/quyen.js'
import { LUONG_NV } from './quyen.js'
import { baoSanLuong } from './kho.js'
import { taoDuyet } from './luong.js'
import { toiHoSo } from './nv-ho-so.js'

const QL = ['owner', 'manager', 'accountant'], MGR = ['owner', 'manager'], OPS = ['owner', 'manager', 'dispatcher'], KT = ['owner', 'manager', 'accountant']
const THANG = (r) => (r.thang || String(r.ngay || '').slice(0, 7))
/** Bảng tầng chung (gộp vào T của sx.js). dau: cột ghi người lập khi tạo; sua: cột ghi người sửa; khoa: kiểm tháng đã chốt lương. */
export const T_NS = {
  'nhan-vien': { t: 'sx_nhan_vien', req: ['ma', 'ten'], w: QL, cols: { ma: 's', ten: 's', sdt: 's', ngay_sinh: 'd', cccd: 's', dia_chi: 's', ngay_vao: 'd', chuc_vu: 's', bo_phan: 's', mang: 'j', kieu_luong: 's', luong_co_ban: 'i', hoa_hong_pct: 'n', to_doi: 's', cong_doan_id: 's', ca_id: 's', xuong_id: 's', luong_ngay: 'i', phu_cap_thang: 'i', bhxh_luong: 'i', don_gia_sl: 'i', don_vi_sl: 's', dong_bhxh: 'i', user_id: 's', active: 'i', ghi_chu: 's', so_bhxh: 's', bhxh_tu: 'd', ngay_nghi: 'd', hd_loai: 's', hd_so: 's', hd_tu: 'd', hd_den: 'd', kham_sk_ngay: 'd', kham_sk_han: 'd', at_nhom: 's', at_han: 'd' }, order: 'ma', enums: { kieu_luong: ['sx', 'co-dinh', 'sale'] } },
  ca: { t: 'sx_ca', req: ['ma', 'ten', 'gio_vao', 'gio_ra'], w: MGR, cols: { ma: 's', ten: 's', gio_vao: 's', gio_ra: 's', gio_cong: 'n' }, order: 'gio_vao' },
  xuong: { t: 'sx_xuong', req: ['ten', 'lat', 'lng'], w: MGR, cols: { ten: 's', lat: 'n', lng: 'n', ban_kinh_m: 'i', noi_dat_ngay: 'd', noi_dat_ohm: 'n', noi_dat_han: 'd' }, order: 'ten' },
  'giao-viec': { t: 'sx_giao_viec', req: ['ngay', 'nhan_vien_id'], w: OPS, dau: 'nguoi_giao', cols: { ngay: 'd', tieu_de: 's', lenh_id: 's', cong_doan_id: 's', mang: 's', han: 'd', nhan_vien_id: 's', ca_id: 's', sl_giao: 'n', trang_thai: 's', ghi_chu: 's' }, order: 'ngay DESC, updated_at DESC', enums: { trang_thai: ['giao', 'dang-lam', 'xong', 'huy'] } },
  'cham-cong': { t: 'sx_cham_cong', req: ['nhan_vien_id', 'ngay'], w: KT, sua: 'sua_boi', khoa: true, cols: { nhan_vien_id: 's', ngay: 'd', ca_id: 's', vao: 's', ra: 's', cong: 'n', ghi_chu: 's' }, order: 'ngay DESC' },
  'don-gia-sl': { t: 'sx_don_gia_sl', req: ['don_gia', 'tu_ngay'], w: KT, cols: { cong_doan_id: 's', quy_cach_id: 's', don_vi: 's', don_gia: 'i', tu_ngay: 'd', ghi_chu: 's' }, order: 'tu_ngay DESC', enums: { don_vi: ['kg', 'cai'] } },
  'khoan-luong': { t: 'sx_khoan_luong', req: ['nhan_vien_id', 'thang', 'loai', 'so_tien'], w: KT, dau: 'nguoi_lap', khoa: true, cols: { nhan_vien_id: 's', thang: 'm', loai: 's', so_tien: 'i', ghi_chu: 's' }, order: 'thang DESC', enums: { loai: ['thuong', 'phat', 'phu-cap'] } },
  'ung-tien': { t: 'sx_ung_tien', ro: true, r: KT, order: 'ngay DESC, updated_at DESC' },
  'bang-luong': { t: 'sx_bang_luong', ro: true, r: KT, order: 'thang DESC, nhan_vien_id' },
}
/** Tháng đã chốt lương → không sửa chấm công / khoản lương của tháng đó. */
export async function thangDaChot(env, tid, r) {
  const k = await one(env, 'SELECT trang_thai FROM sx_ky_luong WHERE tenant_id=? AND thang=?', tid, THANG(r))
  return k && k.trang_thai === 'chot' ? `Tháng ${THANG(r)} đã chốt lương – mở lại kỳ lương để sửa` : null
}
/** Giờ Việt Nam (UTC+7) của máy chủ — không tin giờ gửi từ điện thoại. */
export const gioVN = (t = Date.now()) => { const d = new Date(t + 7 * 3600e3).toISOString(); return { ngay: d.slice(0, 10), gio: d.slice(11, 16), thang: d.slice(0, 7) } }
export async function docCauHinh(env, tid) {
  const rows = await all(env, 'SELECT k, v FROM sx_cau_hinh WHERE tenant_id=?', tid), c = Object.fromEntries(rows.map((r) => [r.k, JSON.parse(r.v)]))
  return { luong: { ...CAU_HINH_LUONG, ...(c.luong || {}) }, ca: { ...CA_MAC_DINH, ...(c.ca || {}) }, 'tham-so': { ...THAM_SO_MAC_DINH, ...(c['tham-so'] || {}) }, 'hoa-don': { ...HOA_DON_MAC_DINH, ...(c['hoa-don'] || {}) }, 'thong-bao': chuanHoaThongBao(c['thong-bao']), mang: { ...CAU_HINH_MANG, ...(c.mang || {}) } }
}
const caCua = async (env, tid, nv, cfg) => (nv.ca_id && (await one(env, 'SELECT * FROM sx_ca WHERE tenant_id=? AND id=? AND deleted=0', tid, nv.ca_id))) || (await one(env, 'SELECT * FROM sx_ca WHERE tenant_id=? AND deleted=0 ORDER BY gio_vao LIMIT 1', tid)) || cfg.ca
const xuongCua = async (env, tid, nv) => (nv.xuong_id && (await one(env, 'SELECT * FROM sx_xuong WHERE tenant_id=? AND id=? AND deleted=0', tid, nv.xuong_id))) || (await one(env, 'SELECT * FROM sx_xuong WHERE tenant_id=? AND deleted=0 LIMIT 1', tid))

/** Lương tạm tính 1 người 1 tháng (số thật từ chấm công, sản lượng, khoản lương, ứng, doanh số giao hàng). */
export async function luongThang(env, tid, nv, thang, cfg) {
  const cc = await all(env, 'SELECT cong FROM sx_cham_cong WHERE tenant_id=? AND nhan_vien_id=? AND deleted=0 AND substr(ngay,1,7)=?', tid, nv.id, thang)
  const sl = await all(env, 'SELECT s.id, s.lenh_id, s.nganh_id, s.gio_lam, s.ngay, s.cong_doan_id, l.quy_cach_id, s.sl_dat, s.kg_can FROM sx_san_luong s JOIN sx_lenh l ON l.id=s.lenh_id WHERE s.tenant_id=? AND s.nhan_vien_id=? AND s.deleted=0 AND substr(s.ngay,1,7)=?', tid, nv.id, thang)
  const dg = await all(env, 'SELECT * FROM sx_don_gia_sl WHERE tenant_id=? AND deleted=0', tid)
  const kh = await all(env, 'SELECT loai, so_tien FROM sx_khoan_luong WHERE tenant_id=? AND nhan_vien_id=? AND thang=? AND deleted=0', tid, nv.id, thang)
  const ung = ungTruThang(await all(env, 'SELECT * FROM sx_ung_tien WHERE tenant_id=? AND nhan_vien_id=? AND deleted=0', tid, nv.id), thang)
  let ds = 0
  if (nv.kieu_luong === 'sale') ds = cfg.luong.hoaHongTheo === 'giao-hang'
    ? (await one(env, "SELECT COALESCE(SUM(ROUND(p.so_luong*COALESCE(p.don_gia,0))),0) AS v FROM sx_kho_tp_phieu p JOIN sx_don_hang d ON d.id=p.don_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai IN ('xuat','tra-gc') AND substr(p.ngay,1,7)=? AND d.sale_id IN (?,?)", tid, thang, nv.id, nv.ma)).v
    // Mặc định: hoa hồng tính khi THU được tiền. Phiếu thu gắn đơn → sale của đơn (cố định lúc lập); không gắn đơn → sale đang phụ trách khách.
    : (await one(env, "SELECT COALESCE(SUM(t.so_tien),0) AS v FROM sx_thu_chi t LEFT JOIN sx_don_hang d ON d.id=t.don_id LEFT JOIN sx_khach k ON k.id=t.khach_id WHERE t.tenant_id=? AND t.deleted=0 AND t.hang_muc='thu-khach' AND substr(t.ngay,1,7)=? AND COALESCE(d.sale_id, k.sale_id) IN (?,?)", tid, thang, nv.id, nv.ma)).v
  return tinhLuong({ nv, cong: cc.reduce((a, r) => a + (r.cong || 0), 0), sanLuong: sl, donGia: dg, khoan: kh, ung, doanhSo: ds, cfg: cfg.luong })
}

export async function nsRoute(req, env, ctx, m, name, id, body, url, J, E) {
  const { tid, now, me } = ctx
  if (name === 'cau-hinh') {
    if (m === 'GET') return J(req, await docCauHinh(env, tid))
    if (m === 'POST') {
      const k = String(body.k || ''); if (!['luong', 'ca', 'tham-so', 'hoa-don', 'thong-bao', 'mang'].includes(k) || typeof body.v !== 'object' || !body.v) return E(req, 'Cấu hình không hợp lệ')
      const v = JSON.stringify(k === 'thong-bao' ? chuanHoaThongBao(body.v) : body.v); if (v.length > 4000) return E(req, 'Cấu hình quá dài')
      await nhatKy(env, ctx, 'cau-hinh', k, 'sua', null, body.v)
      await env.DB.prepare('INSERT INTO sx_cau_hinh(tenant_id,k,v,updated_at) VALUES(?,?,?,?) ON CONFLICT(tenant_id,k) DO UPDATE SET v=excluded.v, updated_at=excluded.updated_at').bind(tid, k, v, now).run()
      return J(req, await docCauHinh(env, tid))
    }
  }
  if (name === 'luong-tam-tinh' && m === 'GET') {
    const th = url.searchParams.get('thang') || gioVN().thang; if (!/^\d{4}-\d{2}$/.test(th)) return E(req, 'Tháng dạng YYYY-MM')
    const [fp, ap] = sqlQuaNv(ctx.pv, 'id')   // chỉ NV thuộc hạng mục người xem quản lý
    const cfg = await docCauHinh(env, tid), nvs = await all(env, `SELECT * FROM sx_nhan_vien WHERE tenant_id=? AND deleted=0 AND active=1${fp} ORDER BY ma`, tid, ...ap)
    const items = []; for (const nv of nvs) items.push({ nhan_vien_id: nv.id, ma: nv.ma, ten: nv.ten, bo_phan: nv.bo_phan, ...(await luongThang(env, tid, nv, th, cfg)), dong_sl: undefined })
    return J(req, { thang: th, items, ky: await one(env, 'SELECT * FROM sx_ky_luong WHERE tenant_id=? AND thang=?', tid, th) })
  }
  if (name === 'nhat-ky' && m === 'GET') {   // xem nhật ký (chỉ đọc – trigger chặn sửa/xoá): lọc bảng, người, hành động, đối tượng, khoảng ngày (giờ VN)
    const p = url.searchParams, w = [], a = [tid]
    const ngayMs = (d, cuoi) => Date.parse(d + (cuoi ? 'T23:59:59.999+07:00' : 'T00:00:00+07:00'))
    if (p.get('bang')) { w.push('k.bang=?'); a.push(p.get('bang')) }
    if (p.get('user_id')) { w.push('k.user_id=?'); a.push(p.get('user_id')) }
    if (p.get('hanh_dong')) { w.push('k.hanh_dong=?'); a.push(p.get('hanh_dong')) }
    if (p.get('doi_tuong_id')) { w.push('k.doi_tuong_id=?'); a.push(p.get('doi_tuong_id')) }
    if (/^\d{4}-\d{2}-\d{2}$/.test(p.get('tu') || '')) { w.push('k.at>=?'); a.push(ngayMs(p.get('tu'))) }
    if (/^\d{4}-\d{2}-\d{2}$/.test(p.get('den') || '')) { w.push('k.at<=?'); a.push(ngayMs(p.get('den'), true)) }
    if (p.get('q')) { w.push('(k.truoc LIKE ? OR k.sau LIKE ?)'); a.push('%' + p.get('q').slice(0, 60) + '%', '%' + p.get('q').slice(0, 60) + '%') }
    const items = await all(env, `SELECT k.*, u.name AS ten_nguoi FROM sx_nhat_ky k LEFT JOIN users u ON u.id=k.user_id WHERE k.tenant_id=?${w.map((x) => ' AND ' + x).join('')} ORDER BY k.at DESC LIMIT 500`, ...a)
    const bo = coDacBiet(ctx.q, 'xem-luong') ? [] : LUONG_NV   // ẩn cột lương trong nhật ký khi không có quyền
    const an = (j) => { if (!j || !bo.length) return j; try { const o = JSON.parse(j); for (const k of bo) if (k in o) o[k] = '•••'; return JSON.stringify(o) } catch { return j } }
    return J(req, { items: items.map((r) => ({ ...r, truoc: an(r.truoc), sau: an(r.sau) })) })
  }
  if (name !== 'toi') return null
  // ===== App nhân viên: chỉ dữ liệu của chính mình =====
  const nv = await one(env, 'SELECT * FROM sx_nhan_vien WHERE tenant_id=? AND deleted=0 AND active=1 AND (user_id=? OR (sdt IS NOT NULL AND sdt<>\'\' AND sdt=?)) LIMIT 1', tid, me.id, me.phone)
  if (!nv) return E(req, 'Tài khoản chưa gắn hồ sơ nhân viên – báo quản lý thêm số điện thoại vào hồ sơ', 404)
  const sub = id || '', vn = gioVN(now), cfg = await docCauHinh(env, tid)
  if (sub === 'andon') {   // NV báo sự cố (andon) từ xưởng
    if (m === 'POST') { const r = await moAndon(env, ctx, body, me.id); if (r.err) return E(req, r.err, r.status || 400); return J(req, r, 201) }
    if (m === 'GET') return J(req, { items: await all(env, "SELECT a.id, a.loai, a.ly_do, a.bat_dau, a.ket_thuc, m.ma AS may_ma FROM sx_andon a LEFT JOIN sx_may m ON m.id=a.may_id WHERE a.tenant_id=? AND a.nguoi_bao=? AND a.deleted=0 AND (a.ket_thuc IS NULL OR a.bat_dau>?) ORDER BY a.bat_dau DESC LIMIT 20", tid, me.id, now - 864e5) })
  }
  if (sub === 'bao-cao' || sub === 'anh') { const r = await toiHoSo(req, env, ctx, nv, m, sub, body, url, J, E); if (r) return r }
  if (m === 'GET' && sub === 'hom-nay') {
    const ca = await caCua(env, tid, nv, cfg), xg = await xuongCua(env, tid, nv)
    const viec = await all(env, "SELECT g.*, l.so AS lenh_so, cd.ten AS cong_doan FROM sx_giao_viec g LEFT JOIN sx_lenh l ON l.id=g.lenh_id LEFT JOIN sx_cong_doan cd ON cd.id=g.cong_doan_id WHERE g.tenant_id=? AND g.nhan_vien_id=? AND g.deleted=0 AND (g.ngay=? OR (g.ngay<? AND g.trang_thai IN ('giao','dang-lam'))) ORDER BY g.ngay, g.updated_at", tid, nv.id, vn.ngay, vn.ngay)
    const sl = await all(env, 'SELECT s.*, l.so AS lenh_so FROM sx_san_luong s JOIN sx_lenh l ON l.id=s.lenh_id WHERE s.tenant_id=? AND s.nhan_vien_id=? AND s.ngay=? AND s.deleted=0 ORDER BY s.updated_at DESC', tid, nv.id, vn.ngay)
    return J(req, { nv: { id: nv.id, ma: nv.ma, ten: nv.ten, bo_phan: nv.bo_phan, kieu_luong: nv.kieu_luong }, ngay: vn.ngay, gio: vn.gio, ca, xuong: xg ? { ten: xg.ten, ban_kinh_m: xg.ban_kinh_m } : null, cham_cong: await one(env, 'SELECT * FROM sx_cham_cong WHERE tenant_id=? AND nhan_vien_id=? AND ngay=? AND deleted=0', tid, nv.id, vn.ngay), viec, san_luong: sl })
  }
  if (m === 'POST' && sub === 'cham-cong') {
    const kieu = body.kieu === 'ra' ? 'ra' : 'vao', lat = Number(body.lat), lng = Number(body.lng), vt = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null
    const ca = await caCua(env, tid, nv, cfg), xg = await xuongCua(env, tid, nv), { co, m: kc } = coChamCong(kieu, vn.gio, ca, vt, xg)
    const cur = await one(env, 'SELECT * FROM sx_cham_cong WHERE tenant_id=? AND nhan_vien_id=? AND ngay=? AND deleted=0', tid, nv.id, vn.ngay)
    if (await thangDaChot(env, tid, { ngay: vn.ngay })) return E(req, 'Tháng đã chốt lương', 409)
    if (kieu === 'vao') {
      if (cur?.vao) return E(req, `Đã vào ca lúc ${cur.vao}`, 409)
      await env.DB.prepare('INSERT INTO sx_cham_cong(id,tenant_id,nhan_vien_id,ngay,ca_id,vao,vao_lat,vao_lng,vao_m,co_vao,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(rid(), tid, nv.id, vn.ngay, ca.id || null, vn.gio, vt?.lat ?? null, vt?.lng ?? null, kc, co.join(','), now).run()
    } else {
      if (!cur?.vao) return E(req, 'Chưa vào ca hôm nay', 409)
      if (cur.ra) return E(req, `Đã tan ca lúc ${cur.ra}`, 409)
      await env.DB.prepare('UPDATE sx_cham_cong SET ra=?, ra_lat=?, ra_lng=?, ra_m=?, co_ra=?, cong=?, updated_at=? WHERE id=?').bind(vn.gio, vt?.lat ?? null, vt?.lng ?? null, kc, co.join(','), tinhCong(cur.vao, vn.gio, ca.gio_cong || 8), now, cur.id).run()
    }
    const item = await one(env, 'SELECT * FROM sx_cham_cong WHERE tenant_id=? AND nhan_vien_id=? AND ngay=?', tid, nv.id, vn.ngay); await nhatKy(env, ctx, 'cham-cong', item.id, kieu === 'vao' ? 'vao-ca' : 'tan-ca', null, item)
    return J(req, { item, co }, 201)
  }
  if (m === 'POST' && sub === 'giao-viec') {
    const tt = body.trang_thai; if (!['dang-lam', 'xong'].includes(tt)) return E(req, 'Trạng thái không hợp lệ')
    const r = await env.DB.prepare('UPDATE sx_giao_viec SET trang_thai=?, updated_at=? WHERE tenant_id=? AND id=? AND nhan_vien_id=? AND deleted=0').bind(tt, now, tid, String(body.id || ''), nv.id).run()
    return r.meta.changes ? J(req, { ok: true }) : E(req, 'Không tìm thấy việc của bạn', 404)
  }
  if (m === 'POST' && sub === 'san-luong') {
    let gv = null
    if (body.giao_viec_id) { gv = await one(env, 'SELECT * FROM sx_giao_viec WHERE tenant_id=? AND id=? AND nhan_vien_id=? AND deleted=0', tid, String(body.giao_viec_id), nv.id); if (!gv) return E(req, 'Không tìm thấy việc của bạn', 404) }
    const lenhId = gv?.lenh_id || body.lenh_id; if (!lenhId) return E(req, 'Chọn lệnh sản xuất')
    if (await thangDaChot(env, tid, { ngay: vn.ngay })) return E(req, 'Tháng đã chốt lương', 409)
    const r = await baoSanLuong(env, ctx, { lenh_id: lenhId, cong_doan_id: body.cong_doan_id || gv?.cong_doan_id || null, ngay: vn.ngay, ca: str(body.ca, 20), sl_dat: body.sl_dat, sl_loi: body.sl_loi, kg_can: body.kg_can, ghi_chu: body.ghi_chu, nhan_vien_id: nv.id, giao_viec_id: gv?.id || null, may_id: body.may_id || null, gio_lam: body.gio_lam })
    if (r.err) return E(req, r.err, r.status || 400)
    await nhatKy(env, ctx, 'san-luong', r.item?.id, 'tao', null, r.item)
    if (gv && gv.trang_thai === 'giao') await env.DB.prepare("UPDATE sx_giao_viec SET trang_thai='dang-lam', updated_at=? WHERE id=?").bind(now, gv.id).run()
    return J(req, r, 201)
  }
  if (m === 'GET' && sub === 'luong') {
    const th = url.searchParams.get('thang') || vn.thang; if (!/^\d{4}-\d{2}$/.test(th)) return E(req, 'Tháng dạng YYYY-MM')
    const l = await luongThang(env, tid, nv, th, cfg)
    // Phiếu lương đã chốt (bản chụp) nếu kỳ đã chốt — nhân viên chỉ xem phiếu của chính mình
    const phieu = await one(env, 'SELECT thang, cong, tien_cong, tien_sl, phu_cap, thuong, phat, ung, bhxh, thuc_linh, luong_co_ban, hoa_hong, doanh_so, da_chi FROM sx_bang_luong WHERE tenant_id=? AND nhan_vien_id=? AND thang=? AND deleted=0', tid, nv.id, th)
    return J(req, { thang: th, phieu, ...l, dong_sl: l.dong_sl.map((x) => ({ ngay: x.ngay, sl_dat: x.sl_dat, kg_can: x.kg_can, don_vi: x.don_vi, don_gia: x.don_gia, tien: x.tien })) })
  }
  if (sub === 'ung') {
    if (m === 'GET') return J(req, { items: await all(env, 'SELECT id, ngay, so_tien, ly_do, trang_thai, thang_tru, ghi_chu_duyet FROM sx_ung_tien WHERE tenant_id=? AND nhan_vien_id=? AND deleted=0 ORDER BY ngay DESC LIMIT 50', tid, nv.id) })
    if (m === 'POST') {
      const tien = Math.round(Number(body.so_tien)); if (!(tien > 0) || tien > 100_000_000) return E(req, 'Số tiền không hợp lệ')
      const cho = await one(env, "SELECT COUNT(*) AS n FROM sx_ung_tien WHERE tenant_id=? AND nhan_vien_id=? AND trang_thai='cho' AND deleted=0", tid, nv.id)
      if (cho.n >= 3) return E(req, 'Bạn đang có 3 yêu cầu chờ duyệt', 409)
      const nid = rid(); await nhatKy(env, ctx, 'ung-tien', nid, 'tao', null, { so_tien: tien })
      await env.DB.prepare("INSERT INTO sx_ung_tien(id,tenant_id,nhan_vien_id,ngay,so_tien,ly_do,trang_thai,thang_tru,nguoi_tao,updated_at) VALUES(?,?,?,?,?,?,'cho',?,?,?)").bind(nid, tid, nv.id, vn.ngay, tien, str(body.ly_do, 200), vn.thang, me.id, now).run()
      await taoDuyet(env, ctx, 'ung-luong', 'ung-tien', nid, tien, str(body.ly_do, 200))
      return J(req, { item: await one(env, 'SELECT * FROM sx_ung_tien WHERE id=?', nid) }, 201)
    }
  }
  // Lệnh đang chạy kèm SẢN PHẨM (để công nhân thấy làm cho sản phẩm nào) + danh mục công đoạn, máy để chọn khi báo sản lượng
  if (m === 'GET' && sub === 'lenh') return J(req, {
    items: await all(env, "SELECT l.id, l.so, l.so_luong, l.dvt, l.nganh_id, l.san_pham_id, sp.ma AS sp_ma, sp.ten AS sp_ten FROM sx_lenh l LEFT JOIN sx_san_pham sp ON sp.id=l.san_pham_id WHERE l.tenant_id=? AND l.deleted=0 AND l.trang_thai IN ('moi','da-duyet','dang-sx') ORDER BY l.updated_at DESC LIMIT 100", tid),
    cong_doan: await all(env, 'SELECT id, ten, nganh_id FROM sx_cong_doan WHERE tenant_id=? AND deleted=0 AND active=1 ORDER BY thu_tu, ten', tid),
    may: await all(env, "SELECT id, ma, ten, nganh_id, cong_doan_id FROM sx_may WHERE tenant_id=? AND deleted=0 AND COALESCE(trang_thai,'')<>'thanh-ly' ORDER BY ma", tid),
  })
  return E(req, 'Không hỗ trợ', 404)
}
