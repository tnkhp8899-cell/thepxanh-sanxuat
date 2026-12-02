// Giá thành THẬT theo lệnh / sản phẩm / hạng mục + "Ai làm gì". Dựa trên báo sản lượng có gán người, lệnh, công đoạn, máy, giờ làm.
// Lương: tiền sản lượng của từng lần báo vào thẳng lệnh đó; phần còn lại (tiền công, lương cố định, phụ cấp, thưởng/phạt) chia theo GIỜ LÀM
// (lần báo không nhập giờ = 8 giờ chia đều các lần báo trong ngày). Người làm nhiều hạng mục: chia theo việc thật; hạng mục chính chỉ dùng khi không có báo việc.
import { all, one } from './db.js'
import { docCauHinh, luongThang } from './nhan-su.js'
import { sqlCot, sqlQuaNv } from './pham-vi.js'
import { tyLeMang } from '../shared/quyen.js'
import { NGANH } from '../shared/nganh/index.js'

/** Trọng số giờ của từng lần báo của 1 NV trong tháng. */
function trongSo(rows) {
  const theoNgay = {}; for (const r of rows) theoNgay[r.ngay] = (theoNgay[r.ngay] || 0) + 1
  return rows.map((r) => (r.gio_lam > 0 ? r.gio_lam : 8 / theoNgay[r.ngay]))
}
/** Tỷ lệ hạng mục theo VIỆC THẬT của từng NV trong tháng: { nv_id: [[nganh, tyLe], ...] } (chỉ NV có báo sản lượng). */
export async function tyLeViec(env, tid, th) {
  const rows = await all(env, 'SELECT nhan_vien_id AS nv, nganh_id, ngay, gio_lam FROM sx_san_luong WHERE tenant_id=? AND deleted=0 AND nhan_vien_id IS NOT NULL AND substr(ngay,1,7)=?', tid, th)
  const by = {}; for (const r of rows) (by[r.nv] ||= []).push(r)
  const out = {}
  for (const [nv, rs] of Object.entries(by)) {
    const w = trongSo(rs), tong = w.reduce((a, b) => a + b, 0), m = {}
    rs.forEach((r, i) => { m[r.nganh_id] = (m[r.nganh_id] || 0) + w[i] })
    out[nv] = Object.entries(m).map(([k, v]) => [k, tong ? v / tong : 0])
  }
  return out
}
/** Tỷ lệ hạng mục dùng khi phân bổ lương 1 NV: việc thật nếu có, không thì hạng mục chính (hồ sơ). */
export const tyLeNv = (viec, nv, mang) => viec[nv] || tyLeMang(mang, Object.keys(NGANH))

/** Lương thực tế quy vào từng lệnh trong tháng: { lenh_id: { luong, gio } } + tổng lương chưa quy được (NV không có báo việc). */
export async function luongTheoLenh(env, tid, th) {
  const cfg = await docCauHinh(env, tid), out = {}, chot = await one(env, "SELECT 1 FROM sx_ky_luong WHERE tenant_id=? AND thang=? AND trang_thai='chot'", tid, th)
  const nvs = await all(env, 'SELECT DISTINCT n.* FROM sx_nhan_vien n JOIN sx_san_luong s ON s.nhan_vien_id=n.id AND s.deleted=0 AND substr(s.ngay,1,7)=? WHERE n.tenant_id=? AND n.deleted=0', th, tid)
  for (const nv of nvs) {
    const l = await luongThang(env, tid, nv, th, cfg)
    let tong = l.tong_thu_nhap || 0
    if (chot) { const b = await one(env, 'SELECT chi_tiet FROM sx_bang_luong WHERE tenant_id=? AND thang=? AND nhan_vien_id=? AND deleted=0', tid, th, nv.id); try { tong = JSON.parse(b?.chi_tiet || '{}').tong_thu_nhap ?? tong } catch { /* giữ tạm tính */ } }
    const rows = await all(env, 'SELECT id, lenh_id, ngay, gio_lam FROM sx_san_luong WHERE tenant_id=? AND nhan_vien_id=? AND deleted=0 AND substr(ngay,1,7)=?', tid, nv.id, th)
    const tienSl = Object.fromEntries((l.dong_sl || []).map((x) => [x.id, x.tien || 0])), slTong = rows.reduce((a, r) => a + (tienSl[r.id] || 0), 0)
    const w = trongSo(rows), wT = w.reduce((a, b) => a + b, 0), conLai = Math.max(0, tong - slTong)
    rows.forEach((r, i) => { const o = (out[r.lenh_id] ||= { luong: 0, gio: 0 }); o.luong += (tienSl[r.id] || 0) + (wT ? conLai * w[i] / wT : 0); o.gio += w[i] })
  }
  return { theoLenh: out, da_chot: !!chot }
}
const mauLech = (pct) => (pct == null ? 'xam' : pct <= 3 ? 'xanh' : pct <= 10 ? 'vang' : 'do')

/** GET /sx/gia-thanh?thang&theo=lenh|san-pham|hang-muc — thực tế so với định mức. */
export async function giaThanh(env, ctx, th, theo = 'lenh') {
  if (!/^\d{4}-\d{2}$/.test(th)) return { err: 'Chọn tháng (YYYY-MM)' }
  if (!['lenh', 'san-pham', 'hang-muc'].includes(theo)) return { err: 'Kiểu xem không hợp lệ' }
  const { tid, pv } = ctx, [f, a] = sqlCot(pv, 's.nganh_id')
  const rows = await all(env, `SELECT s.id, s.lenh_id, s.nganh_id, s.sl_dat, s.sl_loi, COALESCE(s.kg_can,0) AS kg, s.gia_von_dm, s.gio_lam, s.may_id, s.nhan_vien_id, l.so, l.san_pham_id, l.so_luong AS sl_lenh, l.gia_cong, sp.ma AS sp_ma, sp.ten AS sp_ten, sp.nhom, m.chi_phi_gio
    FROM sx_san_luong s JOIN sx_lenh l ON l.id=s.lenh_id LEFT JOIN sx_san_pham sp ON sp.id=l.san_pham_id LEFT JOIN sx_may m ON m.id=s.may_id WHERE s.tenant_id=? AND s.deleted=0 AND substr(s.ngay,1,7)=?${f}`, tid, th, ...a)
  const dm = await all(env, 'SELECT * FROM sx_dinh_muc_cp WHERE tenant_id=? AND deleted=0 AND tu_thang<=? ORDER BY tu_thang DESC', tid, th)
  const dmCua = (nhom) => dm.find((d) => d.nhom_sp === nhom) || dm.find((d) => !d.nhom_sp) || { luong_dkg: 0, dien_dkg: 0, khac_dkg: 0 }
  const day = Object.fromEntries((await all(env, "SELECT substr(nguon,11) AS sl, SUM(tri_gia) AS v FROM sx_kho_day_phieu WHERE tenant_id=? AND deleted=0 AND nguon LIKE 'san-luong:%' AND substr(ngay,1,7)=? GROUP BY nguon", tid, th)).map((r) => [r.sl, r.v || 0]))
  const { theoLenh, da_chot } = await luongTheoLenh(env, tid, th)
  const cp = await one(env, 'SELECT dien FROM sx_chi_phi_thang WHERE tenant_id=? AND thang=? AND deleted=0', tid, th), kgTong = (await one(env, 'SELECT COALESCE(SUM(kg_can),0) AS kg FROM sx_san_luong WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,7)=?', tid, th)).kg
  const dienThat = cp?.dien > 0 && kgTong > 0 ? cp.dien / kgTong : null   // tiền điện thực tế/kg tháng (nhập ở Chi phí tháng)
  const lenh = new Map(), luongLenhDaCong = new Set()
  for (const r of rows) {
    const d = dmCua(r.nhom), tinh = r.gia_von_dm > 0
    const dmL = tinh ? r.kg * (d.luong_dkg || 0) : 0, dmD = tinh ? r.kg * (d.dien_dkg || 0) : 0, dmK = tinh ? r.kg * (d.khac_dkg || 0) : 0, dmDay = tinh ? Math.max(0, r.gia_von_dm - dmL - dmD - dmK) : 0
    const o = lenh.get(r.lenh_id) || { key: r.lenh_id, lenh: r.so, san_pham_id: r.san_pham_id, san_pham: r.sp_ma ? `${r.sp_ma} – ${r.sp_ten}` : '(không gắn sản phẩm)', nganh_id: r.nganh_id, gia_cong: !!r.gia_cong, sl: 0, sl_loi: 0, kg: 0, gio: 0, nguoi: new Set(),
      dm_day: 0, dm_luong: 0, dm_dien: 0, dm_khac: 0, tt_day: 0, tt_luong: 0, tt_dien: 0, tt_may: 0, tt_khac: 0, dien_theo_dm: dienThat == null }
    o.sl += r.sl_dat; o.sl_loi += r.sl_loi; o.kg += r.kg; if (r.nhan_vien_id) o.nguoi.add(r.nhan_vien_id)
    o.dm_day += dmDay; o.dm_luong += dmL; o.dm_dien += dmD; o.dm_khac += dmK
    o.tt_day += r.gia_cong ? 0 : (day[r.id] ?? dmDay); o.tt_dien += dienThat == null ? dmD : r.kg * dienThat; o.tt_khac += dmK
    o.tt_may += (r.gio_lam || 0) * (r.chi_phi_gio || 0)
    if (!luongLenhDaCong.has(r.lenh_id)) { luongLenhDaCong.add(r.lenh_id); o.tt_luong = theoLenh[r.lenh_id]?.luong || 0; o.gio = theoLenh[r.lenh_id]?.gio || 0 }
    lenh.set(r.lenh_id, o)
  }
  const gop = (items, keyOf, tenOf) => { const m = new Map(); for (const o of items) { const k = keyOf(o), g = m.get(k) || { key: k, ten: tenOf(o), so_lenh: 0, sl: 0, sl_loi: 0, kg: 0, gio: 0, nguoi: new Set(), dm_day: 0, dm_luong: 0, dm_dien: 0, dm_khac: 0, tt_day: 0, tt_luong: 0, tt_dien: 0, tt_may: 0, tt_khac: 0 }
    g.so_lenh++; for (const f of ['sl', 'sl_loi', 'kg', 'gio', 'dm_day', 'dm_luong', 'dm_dien', 'dm_khac', 'tt_day', 'tt_luong', 'tt_dien', 'tt_may', 'tt_khac']) g[f] += o[f]; o.nguoi.forEach((x) => g.nguoi.add(x)); m.set(k, g) } return [...m.values()] }
  let items = [...lenh.values()].map((o) => ({ ...o, ten: `${o.lenh} · ${o.san_pham}` }))
  if (theo === 'san-pham') items = gop(items, (o) => o.san_pham_id || '-', (o) => o.san_pham)
  if (theo === 'hang-muc') items = gop(items, (o) => o.nganh_id, (o) => NGANH[o.nganh_id]?.ten || o.nganh_id)
  const xong = (o) => { const dm = Math.round(o.dm_day + o.dm_luong + o.dm_dien + o.dm_khac), tt = Math.round(o.tt_day + o.tt_luong + o.tt_dien + o.tt_may + o.tt_khac), lech = dm ? Math.round(((tt - dm) / dm) * 1000) / 10 : null
    return { ...o, nguoi: o.nguoi.size, dinh_muc: dm, thuc_te: tt, lech_pct: lech, mau: mauLech(lech), gia_dv: o.sl ? Math.round(tt / o.sl) : null, gia_kg: o.kg ? Math.round(tt / o.kg) : null,
      dm_day: Math.round(o.dm_day), dm_luong: Math.round(o.dm_luong), dm_dien: Math.round(o.dm_dien), dm_khac: Math.round(o.dm_khac), tt_day: Math.round(o.tt_day), tt_luong: Math.round(o.tt_luong), tt_dien: Math.round(o.tt_dien), tt_may: Math.round(o.tt_may), tt_khac: Math.round(o.tt_khac) } }
  items = items.map(xong).sort((x, y) => (y.lech_pct ?? -1e9) - (x.lech_pct ?? -1e9))
  const t = items.reduce((s, o) => ({ dm: s.dm + o.dinh_muc, tt: s.tt + o.thuc_te, kg: s.kg + o.kg, sl: s.sl + o.sl }), { dm: 0, tt: 0, kg: 0, sl: 0 })
  const ghi = [da_chot ? 'Lương theo bảng lương đã chốt.' : 'Lương tháng chưa chốt: dùng lương tạm tính.', dienThat == null ? 'Chưa nhập tiền điện tháng (Chi phí tháng): điện đang lấy theo định mức.' : 'Điện thực tế chia theo kg thành phẩm.', 'Máy: giờ làm × chi phí/giờ của máy (nhập ở Máy móc).']
  return { thang: th, theo, items, tong: { ...t, lech_pct: t.dm ? Math.round(((t.tt - t.dm) / t.dm) * 1000) / 10 : null, mau: mauLech(t.dm ? ((t.tt - t.dm) / t.dm) * 100 : null), do: items.filter((o) => o.mau === 'do').length, vang: items.filter((o) => o.mau === 'vang').length }, ghi_chu: ghi }
}

/** GET /sx/ai-lam-gi?tu&den[&nv] — từng lần báo: ai, lệnh, sản phẩm, công đoạn, máy, SL, kg, giờ. Không có số tiền. */
export async function aiLamGi(env, ctx, tu, den, nv) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tu) || !/^\d{4}-\d{2}-\d{2}$/.test(den) || tu > den) return { err: 'Chọn Từ ngày ≤ Đến ngày' }
  const { tid, pv } = ctx, [f, a] = sqlQuaNv(pv, 's.nhan_vien_id'), [fc, ac] = sqlCot(pv, 's.nganh_id')
  const items = await all(env, `SELECT s.id, s.ngay, s.nhan_vien_id, n.ma AS nv_ma, n.ten AS nv_ten, l.so AS lenh, sp.ma AS sp_ma, sp.ten AS sp_ten, cd.ten AS cong_doan, m.ma AS may, s.sl_dat, s.sl_loi, s.kg_can, s.gio_lam, s.nganh_id
    FROM sx_san_luong s JOIN sx_lenh l ON l.id=s.lenh_id LEFT JOIN sx_nhan_vien n ON n.id=s.nhan_vien_id LEFT JOIN sx_san_pham sp ON sp.id=l.san_pham_id LEFT JOIN sx_cong_doan cd ON cd.id=s.cong_doan_id LEFT JOIN sx_may m ON m.id=s.may_id
    WHERE s.tenant_id=? AND s.deleted=0 AND s.ngay BETWEEN ? AND ?${nv ? ' AND s.nhan_vien_id=?' : ''}${f}${fc} ORDER BY s.ngay DESC, n.ma LIMIT 3000`, tid, tu, den, ...(nv ? [nv] : []), ...a, ...ac)
  const nguoi = new Map()
  for (const r of items) { const k = r.nhan_vien_id || '-', o = nguoi.get(k) || { key: k, ten: r.nv_ma ? `${r.nv_ma} – ${r.nv_ten}` : '(quản lý báo, chưa gán người)', lan: 0, sl: 0, kg: 0, gio: 0, lenh: new Set(), ngay: new Set() }
    o.lan++; o.sl += r.sl_dat; o.kg += r.kg_can || 0; o.gio += r.gio_lam || 0; o.lenh.add(r.lenh); o.ngay.add(r.ngay); nguoi.set(k, o) }
  const tong = [...nguoi.values()].map((o) => ({ ...o, lenh: o.lenh.size, ngay: o.ngay.size })).sort((x, y) => y.kg - x.kg)
  return { tu, den, items, theo_nguoi: tong, khong_gan: items.filter((r) => !r.nhan_vien_id).length, thieu_may: items.filter((r) => !r.may).length, thieu_gio: items.filter((r) => !r.gio_lam).length }
}
