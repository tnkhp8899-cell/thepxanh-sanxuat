// Khớp file Excel nghiệp vụ QT_SANXUAT_GIACONG_BANHANG_TX: phiếu nhập liệu còn thiếu + sổ công nợ theo tuổi nợ.
//   CRUD /sx/can-tru (CAN_TRU) · /sx/phe-lieu (PHE_LIEU) · /sx/kiem-ke (KIEM_KE) · /sx/phan-bo-cp (PHAN_BO_CP) · /sx/vay (VAY_NH)
//   POST /sx/hao-hut (XUAT_HAO_HUT: tự trừ / cộng KHO + giá trị → lãi lỗ) · POST /sx/kiem-ke/<id>/dieu-chinh (lập xuất hao hụt từ chênh lệch)
//   GET  /sx/cong-no-tuoi?loai=khach|ncc (CONG_NO + DM_KHACH/DM_NCC K:U + CT_NO) · /sx/vay-tinh · /sx/phan-bo-tinh?thang · /sx/phe-lieu-thang?nam
// Công thức: ../shared/so-excel.js. tenant_id từ phiên; chỉ prepared statement.
import { rid, one, all, str } from './db.js'
import { nhatKy } from './audit.js'
import { docCauHinh, gioVN } from './nhan-su.js'
import { ghiKhoDay } from './kho.js'
import { capSo } from './ma-so.js'
import { soDaKhoa } from './khoa-so.js'
import { congNoDong } from './thu-chi.js'
import { giaVonDv } from './kqkd.js'
import { CAN_TRU_LOAI, tuoiNo, vayKyToi, daPhanBo, phanBoThang, tyLePhe, tienBanPhe, kiemKeDong } from '../shared/so-excel.js'

const KT = ['owner', 'manager', 'accountant'], KHO = ['owner', 'manager', 'accountant']
export const T_SE = {
  'can-tru': { t: 'sx_can_tru', ng: 1, req: ['ngay', 'loai', 'so_tien'], w: KT, dau: 'nguoi_lap', cols: { so: 's', ngay: 'd', loai: 's', khach_id: 's', ncc_id: 's', so_tien: 'i', nguoi_duyet: 's', ghi_chu: 's' }, enums: { loai: CAN_TRU_LOAI.map((x) => x[0]) }, order: 'ngay DESC, updated_at DESC' },
  'hao-hut': { t: 'sx_hao_hut', ng: 1, ro: true, order: 'ngay DESC, updated_at DESC' },
  'phe-lieu': { t: 'sx_phe_lieu', ng: 1, req: ['ngay', 'loai', 'kg'], w: KHO, cols: { ngay: 'd', loai: 's', loai_ma: 's', san_pham_id: 's', so_luong: 'n', kg: 'n', nguyen_nhan: 's', cach_xu_ly: 's', gia_ban: 'i', ghi_chu: 's' }, enums: { loai: ['phe-sx', 'loi-lam-lai', 'loi-huy', 'khach-tra-loi'], cach_xu_ly: ['ban', 'lam-lai', 'huy', 'luu-kho'] }, order: 'ngay DESC, updated_at DESC' },
  'kiem-ke': { t: 'sx_kiem_ke', ng: 1, req: ['ngay', 'ma_day_id', 'can_kg'], w: KHO, cols: { so: 's', ngay: 'd', ma_day_id: 's', can_kg: 'n', nguoi_kiem: 's', nguoi_duyet: 's', ghi_chu: 's' }, order: 'ngay DESC, updated_at DESC' },
  'phan-bo-cp': { t: 'sx_phan_bo_cp', ng: 1, req: ['ten', 'thang_bat_dau', 'so_tien', 'so_thang'], w: KT, cols: { ten: 's', thang_bat_dau: 'm', so_tien: 'i', thu_hoi: 'i', so_thang: 'i', thu_chi_id: 's', nhom: 's', ghi_chu: 's' }, enums: { nhom: ['sx-khac', 'luong-dien', 'ban-hang', 'quan-ly', 'tai-chinh'] }, order: 'thang_bat_dau DESC' },
  vay: { t: 'sx_vay', req: ['ma', 'ben_cho_vay', 'so_tien'], w: KT, cols: { ma: 's', ben_cho_vay: 's', ngay_giai_ngan: 'd', so_tien: 'i', lai_suat: 'n', ky_han: 'i', cach_tra: 's', ngay_tra: 'i', ghi_chu: 's' }, enums: { cach_tra: ['deu', 'cuoi-ky'] }, order: 'ma' },
}
const ngayOk = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)

/** Ghi 1 dòng xuất hao hụt: dây → phiếu kho dây (xuất / điều chỉnh âm-dương, giá BQ); thành phẩm → phiếu kho TP. Trả dòng đã ghi. */
export async function ghiHaoHut(env, ctx, b) {
  const { tid, me, now, ng } = ctx, sl = Number(b.so_luong)
  if (!ngayOk(b.ngay)) return { err: 'Ngày dạng YYYY-MM-DD' }
  if (!Number.isFinite(sl) || sl === 0) return { err: 'Nhập số lượng (thừa ghi âm)' }
  const ks = await soDaKhoa(env, tid, b.ngay); if (ks) return { err: ks, status: 409 }
  const so = await capSo(env, tid, 'HH' + b.ngay.slice(2, 4) + b.ngay.slice(5, 7) + '-', 'sx_hao_hut', 'so'), nid = rid()
  let kg = null, dg = null, gt = null, phieu = null, maDay = null, sp = null
  if (b.loai_hang === 'day') {
    const d = await one(env, 'SELECT id, ma, gia_bq FROM sx_ma_day WHERE tenant_id=? AND id=? AND deleted=0', tid, String(b.ma_day_id || '')); if (!d) return { err: 'Không tìm thấy mã dây', status: 404 }
    const r = await ghiKhoDay(env, me, { ngay: b.ngay, loai: sl > 0 ? 'xuat' : 'dieu-chinh', ma_day_id: d.id, kg: Math.abs(sl), don_gia: null, ghi_chu: 'Hao hụt ' + so + (b.ly_do ? ' – ' + str(b.ly_do, 120) : ''), nganh_id: ng }, 'hao-hut')
    if (r.err) return r
    kg = sl; dg = Math.round(d.gia_bq || 0); gt = Math.round(sl * dg); phieu = r.item?.id; maDay = d.id
  } else if (b.loai_hang === 'tp') {
    const s = await one(env, 'SELECT id, ma, kg_dv FROM sx_san_pham WHERE tenant_id=? AND id=? AND deleted=0', tid, String(b.san_pham_id || '')); if (!s) return { err: 'Không tìm thấy sản phẩm', status: 404 }
    const gv = (await giaVonDv(env, tid, b.ngay))[s.id + '|0'] ?? null
    phieu = rid()
    await env.DB.prepare('INSERT INTO sx_kho_tp_phieu(id,tenant_id,so,ngay,loai,san_pham_id,so_luong,kg_can,ghi_chu,nguoi_lap,nganh_id,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(phieu, tid, so, b.ngay, sl > 0 ? 'xuat' : 'nhap', s.id, Math.abs(sl), s.kg_dv ? Math.abs(sl) * s.kg_dv : null, 'Hao hụt / kiểm kê ' + so, me.id, ng, now).run()
    kg = s.kg_dv ? sl * s.kg_dv : null; dg = gv == null ? null : Math.round(gv); gt = gv == null ? null : Math.round(sl * gv); sp = s.id
  } else return { err: 'Chọn loại hàng: dây hoặc thành phẩm' }
  await env.DB.prepare('INSERT INTO sx_hao_hut(id,tenant_id,nganh_id,so,ngay,loai_hang,ma_day_id,san_pham_id,so_luong,ly_do,nguoi_duyet,ghi_chu,kg,don_gia,gia_tri,phieu_id,nguoi_lap,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(nid, tid, ng, so, b.ngay, b.loai_hang, maDay, sp, sl, str(b.ly_do, 200), str(b.nguoi_duyet, 80), str(b.ghi_chu, 300), kg, dg, gt, phieu, me.id, now).run()
  const item = await one(env, 'SELECT * FROM sx_hao_hut WHERE id=?', nid); await nhatKy(env, ctx, 'hao-hut', nid, 'tao', null, item)
  return { item }
}

/** Sổ công nợ theo tuổi nợ (CONG_NO + DM_KHACH/DM_NCC + CT_NO): nợ đầu kỳ, phát sinh, đã thu/trả, cấn trừ, nhóm tuổi, hạn mức, cảnh báo. */
export async function congNoTuoi(env, ctx, loai, pv) {
  const { tid, now } = ctx, ts = (await docCauHinh(env, tid))['tham-so'], homNay = gioVN(now).ngay
  const kh = loai === 'khach', hanMd = Number(kh ? ts.hanTtKhach : ts.hanTtNcc) || 0
  const ds = await all(env, `SELECT id, ma, ten, han_tt_ngay, no_dau_ky${kh ? ', han_muc_no' : ''} FROM ${kh ? 'sx_khach' : 'sx_ncc'} WHERE tenant_id=? AND deleted=0 ORDER BY ma`, tid)
  const dong = await congNoDong(env, tid, loai, null, pv), by = {}
  for (const d of dong) (by[d.doi_tac_id] ||= []).push(d)
  const items = ds.map((k) => {
    const ds1 = by[k.id] || [], sum = (f) => ds1.filter(f).reduce((a, d) => a + d.so_tien, 0)
    const ps = ds1.filter((d) => d.kieu === 'ps' && d.nguon !== 'dau-ky'), thu = sum((d) => d.kieu === 'tt' && d.nguon !== 'can-tru'), ct = sum((d) => d.nguon === 'can-tru')
    const dau = pv ? 0 : Number(k.no_dau_ky) || 0
    const t = tuoiNo({ ps, daTra: thu + ct, noDauKy: dau, hanNgay: k.han_tt_ngay ?? hanMd, homNay })
    const coSo = dau || ps.length || thu || ct
    const ngayThu = ds1.filter((d) => d.kieu === 'tt' && d.nguon !== 'can-tru').map((d) => d.ngay).sort().pop() || null
    const vuotHm = kh && k.han_muc_no && t.con_no > k.han_muc_no
    const canh = !coSo ? null : t.con_no < 0 ? 'tra-du' : t.qua_han > 0 ? 'qua-han' : vuotHm ? 'vuot-han-muc' : Math.abs(t.con_no) > 0 && Math.abs(t.con_no) < (ts.congNoLe ?? 0) ? 'no-le' : t.con_no > 0 ? 'trong-han' : 'het-no'
    return { id: k.id, ma: k.ma, ten: k.ten, co_so: !!coSo, han_ngay: k.han_tt_ngay ?? hanMd, han_muc: kh ? k.han_muc_no ?? null : undefined, no_dau_ky: dau || null, phat_sinh: ps.reduce((a, d) => a + d.so_tien, 0), da_tra: thu, can_tru: ct, con_no: t.con_no, qua_han: t.qua_han, nhom: t.nhom, dau_ky_con: t.dau_ky_con, han_gan_nhat: t.han_gan_nhat, ngay_tra_gan: ngayThu, canh_bao: canh, dong: t.dong }
  })
  return { hom_nay: homNay, han_mac_dinh: hanMd, items }
}

export async function soExcelRoute(req, env, ctx, m, name, id, act, body, url, J, E) {
  const { tid, now } = ctx
  if (name === 'hao-hut' && m === 'POST' && !id) { const r = await ghiHaoHut(env, ctx, body || {}); return r.err ? E(req, r.err, r.status || 400) : J(req, r, 201) }
  if (name === 'can-tru' && (m === 'POST' || m === 'PATCH')) {   // kiểm đối tượng đúng bên giảm nợ (THAM_SO cột C) rồi để CRUD chung ghi
    const cu = id ? await one(env, 'SELECT * FROM sx_can_tru WHERE tenant_id=? AND id=? AND deleted=0', tid, id) : null, v = { ...(cu || {}), ...body }
    const l = CAN_TRU_LOAI.find((x) => x[0] === v.loai); if (!l) return E(req, 'Chọn loại điều chỉnh')
    if ((l[2] === 'kh' || l[2] === 'ca-hai') && !v.khach_id) return E(req, 'Chọn khách hàng')
    if ((l[2] === 'ncc' || l[2] === 'ca-hai') && !v.ncc_id) return E(req, 'Chọn nhà cung cấp')
    if (l[2] === 'kh') body.ncc_id = null; if (l[2] === 'ncc') body.khach_id = null
    if (!id && !body.so && ngayOk(body.ngay || '')) body.so = await capSo(env, tid, 'CT' + body.ngay.slice(2, 4) + body.ngay.slice(5, 7) + '-', 'sx_can_tru', 'so')
    if (body.so_tien != null) body.so_tien = Math.abs(Math.round(Number(body.so_tien)))
    return null
  }
  if (name === 'kiem-ke' && m === 'POST' && !id) {   // sổ sách + giá BQ chụp lại lúc kiểm kê (KIEM_KE C, G)
    const d = await one(env, 'SELECT ton_kg, gia_bq FROM sx_ma_day WHERE tenant_id=? AND id=? AND deleted=0', tid, String(body.ma_day_id || '')); if (!d) return E(req, 'Không tìm thấy mã dây', 404)
    const nid = rid(), ngay = ngayOk(body.ngay) ? body.ngay : gioVN(now).ngay, can = Number(body.can_kg); if (!Number.isFinite(can) || can < 0) return E(req, 'Nhập kg cân thực tế')
    const so = await capSo(env, tid, 'KK' + ngay.slice(2, 4) + ngay.slice(5, 7) + '-', 'sx_kiem_ke', 'so')
    await env.DB.prepare('INSERT INTO sx_kiem_ke(id,tenant_id,nganh_id,so,ngay,ma_day_id,so_sach_kg,can_kg,gia_bq,nguoi_kiem,nguoi_duyet,ghi_chu,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(nid, tid, ctx.ng, so, ngay, String(body.ma_day_id), d.ton_kg, can, Math.round(d.gia_bq || 0), str(body.nguoi_kiem, 80), str(body.nguoi_duyet, 80), str(body.ghi_chu, 300), now).run()
    const item = await one(env, 'SELECT * FROM sx_kiem_ke WHERE id=?', nid); await nhatKy(env, ctx, 'kiem-ke', nid, 'tao', null, item); return J(req, { item }, 201)
  }
  if (name === 'kiem-ke' && m === 'POST' && id && act === 'dieu-chinh') {
    const k = await one(env, 'SELECT * FROM sx_kiem_ke WHERE tenant_id=? AND id=? AND deleted=0', tid, id); if (!k) return E(req, 'Không tìm thấy phiếu kiểm kê', 404)
    if (k.hao_hut_id) return E(req, 'Phiếu này đã điều chỉnh kho', 409)
    const cl = kiemKeDong(k.so_sach_kg, k.can_kg, k.gia_bq, 0); if (!cl.chenh) return E(req, 'Không có chênh lệch', 409)
    const r = await ghiHaoHut(env, ctx, { ngay: k.ngay, loai_hang: 'day', ma_day_id: k.ma_day_id, so_luong: -cl.chenh, ly_do: 'Kiểm kê ' + (k.so || ''), nguoi_duyet: k.nguoi_duyet })
    if (r.err) return E(req, r.err, r.status || 400)
    await env.DB.prepare('UPDATE sx_kiem_ke SET hao_hut_id=?, updated_at=? WHERE id=?').bind(r.item.id, now, id).run()
    return J(req, r, 201)
  }
  if (name === 'cong-no-tuoi' && m === 'GET') return J(req, await congNoTuoi(env, ctx, url.searchParams.get('loai') === 'ncc' ? 'ncc' : 'khach', ctx.pv))
  if (name === 'vay-tinh' && m === 'GET') {
    const homNay = gioVN(now).ngay, vs = await all(env, 'SELECT * FROM sx_vay WHERE tenant_id=? AND deleted=0 ORDER BY ma', tid)
    const tc = await all(env, "SELECT vay_id, hang_muc, SUM(so_tien) AS v FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND vay_id IS NOT NULL AND ngay<=? GROUP BY vay_id, hang_muc", tid, homNay)
    const s = (v, hm) => tc.filter((r) => r.vay_id === v && r.hang_muc === hm).reduce((a, r) => a + r.v, 0)
    return J(req, { items: vs.map((v) => ({ ...v, ...vayKyToi(v, s(v.id, 'chi-tra-vay'), s(v.id, 'chi-tai-chinh'), homNay) })) })
  }
  if (name === 'phan-bo-tinh' && m === 'GET') {
    const th = /^\d{4}-\d{2}$/.test(url.searchParams.get('thang') || '') ? url.searchParams.get('thang') : gioVN(now).thang
    const ks = await all(env, 'SELECT * FROM sx_phan_bo_cp WHERE tenant_id=? AND deleted=0 ORDER BY thang_bat_dau DESC', tid)
    return J(req, { thang: th, items: ks.map((k) => ({ ...k, thang_nay: Math.round(phanBoThang(k, th)), ...daPhanBo(k, th) })) })
  }
  if (name === 'phe-lieu-thang' && m === 'GET') {
    const nam = /^\d{4}$/.test(url.searchParams.get('nam') || '') ? url.searchParams.get('nam') : gioVN(now).ngay.slice(0, 4)
    const pl = await all(env, "SELECT substr(ngay,1,7) AS th, loai, cach_xu_ly, kg, gia_ban FROM sx_phe_lieu WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,4)=?", tid, nam)
    const sx = await all(env, "SELECT substr(ngay,1,7) AS th, SUM(COALESCE(kg_can,0)) AS kg FROM sx_san_luong WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,4)=? GROUP BY th", tid, nam)
    const items = Array.from({ length: 12 }, (_, i) => {
      const th = `${nam}-${String(i + 1).padStart(2, '0')}`, r = pl.filter((x) => x.th === th), k = (f) => r.filter(f).reduce((a, x) => a + (x.kg || 0), 0)
      const phe = k((x) => x.loai === 'phe-sx'), loi = k((x) => x.loai.startsWith('loi-')), tra = k((x) => x.loai === 'khach-tra-loi'), kgSx = sx.find((x) => x.th === th)?.kg || 0
      return { thang: th, phe, loi, khach_tra: tra, kg_sx: kgSx, ty_le: tyLePhe(phe, loi, kgSx), tien_ban: r.reduce((a, x) => a + (tienBanPhe(x) || 0), 0), co_so: r.length > 0 }
    })
    return J(req, { nam, items })
  }
  return null
}
