// Tổng kết kỳ (Từ ngày → Đến ngày) cho PDF: GET /sx/tong-ket?tu=YYYY-MM-DD&den=YYYY-MM-DD. Số thật của công ty đang chọn, lọc hạng mục theo quyền.
// Phần tiền / giá vốn / lương chỉ có khi người xem có quyền tương ứng (giống màn hình).
import { coQuyen, coDacBiet } from '../shared/quyen.js'
import { HANG_MUC } from '../shared/kqkd.js'
import { NGANH } from '../shared/nganh/index.js'
import { one, all } from './db.js'
import { kqkdThang } from './kqkd.js'
import { sqlCot, sqlQuaNv } from './pham-vi.js'
import { sqlNvMang } from './quyen.js'

const TEN_KM = Object.fromEntries([...HANG_MUC.thu, ...HANG_MUC.chi].map(([k, t]) => [k, t]))
const thangTrong = (tu, den) => { const out = []; let [y, m] = tu.slice(0, 7).split('-').map(Number); const [y2, m2] = den.slice(0, 7).split('-').map(Number)
  while (y < y2 || (y === y2 && m <= m2)) { out.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++ } } return out }

export async function tongKet(env, ctx, q, tu, den) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tu) || !/^\d{4}-\d{2}-\d{2}$/.test(den) || tu > den) return { err: 'Chọn Từ ngày ≤ Đến ngày (YYYY-MM-DD)' }
  if ((Date.parse(den) - Date.parse(tu)) / 864e5 > 400) return { err: 'Kỳ tổng kết tối đa 13 tháng' }
  const { tid, pv } = ctx, [fn, an] = sqlCot(pv, 'nganh_id'), out = { tu, den, muc: {} }
  const ten = (ng) => NGANH[ng]?.ten || (ng ? ng : 'Chung')
  if (coQuyen(q, 'thanh-pham') || coQuyen(q, 'don-hang')) {
    const ban = await all(env, `SELECT p.nganh_id, p.loai, COALESCE(sp.nhom,'Khác') AS nhom, SUM(p.so_luong) AS sl, SUM(COALESCE(p.kg_can,0)) AS kg, SUM(ROUND(p.so_luong*COALESCE(p.don_gia,0))) AS dt FROM sx_kho_tp_phieu p LEFT JOIN sx_san_pham sp ON sp.id=p.san_pham_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai IN ('xuat','tra-gc') AND p.ngay BETWEEN ? AND ?${fn.replace('nganh_id', 'p.nganh_id')} GROUP BY p.nganh_id, p.loai, nhom`, tid, tu, den, ...an)
    out.muc.ban = ban.map((r) => ({ hang_muc: ten(r.nganh_id), loai: r.loai === 'tra-gc' ? 'Gia công' : 'Bán', nhom: r.nhom, sl: r.sl, kg: r.kg, dt: r.dt }))
    out.muc.khach = await all(env, `SELECT COALESCE(k.ten,'(không rõ khách)') AS ten, SUM(ROUND(p.so_luong*COALESCE(p.don_gia,0))) AS dt, COUNT(*) AS phieu FROM sx_kho_tp_phieu p LEFT JOIN sx_khach k ON k.id=p.khach_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai IN ('xuat','tra-gc') AND p.ngay BETWEEN ? AND ?${fn.replace('nganh_id', 'p.nganh_id')} GROUP BY p.khach_id ORDER BY dt DESC LIMIT 10`, tid, tu, den, ...an)
    const d = await one(env, `SELECT COUNT(*) AS n FROM sx_don_hang WHERE tenant_id=? AND deleted=0 AND trang_thai NOT IN ('huy','bao-gia') AND ngay BETWEEN ? AND ?${fn}`, tid, tu, den, ...an)
    out.muc.don = d?.n || 0
  }
  if (coQuyen(q, 'thu-chi')) {
    out.muc.thu_chi = (await all(env, `SELECT nganh_id, loai, hang_muc, SUM(so_tien) AS v, COUNT(*) AS n FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND ngay BETWEEN ? AND ?${fn} GROUP BY nganh_id, loai, hang_muc ORDER BY loai DESC, v DESC`, tid, tu, den, ...an))
      .map((r) => ({ hang_muc: ten(r.nganh_id), loai: r.loai, khoan_muc: TEN_KM[r.hang_muc] || r.hang_muc, v: r.v, n: r.n }))
  }
  if (coQuyen(q, 'lenh-sx')) {
    out.muc.san_xuat = await all(env, `SELECT nganh_id, SUM(sl_dat) AS sl, SUM(COALESCE(kg_can,0)) AS kg, COUNT(DISTINCT lenh_id) AS lenh FROM sx_san_luong WHERE tenant_id=? AND deleted=0 AND ngay BETWEEN ? AND ?${fn} GROUP BY nganh_id`, tid, tu, den, ...an)
    out.muc.san_xuat = out.muc.san_xuat.map((r) => ({ ...r, hang_muc: ten(r.nganh_id) }))
  }
  if (coQuyen(q, 'kho-day')) out.muc.day = await one(env, `SELECT COALESCE(SUM(CASE WHEN loai='nhap' THEN kg END),0) AS nhap, COALESCE(SUM(CASE WHEN loai='xuat' THEN kg END),0) AS xuat${coDacBiet(q, 'xem-gia-von') ? ", COALESCE(SUM(CASE WHEN loai='nhap' THEN COALESCE(tri_gia, kg*COALESCE(don_gia,0)) END),0) AS tien_nhap" : ''} FROM sx_kho_day_phieu WHERE tenant_id=? AND deleted=0 AND ngay BETWEEN ? AND ?${fn}`, tid, tu, den, ...an)
  if (coQuyen(q, 'cham-cong') || coQuyen(q, 'nhan-vien')) {
    const [fc, ac] = sqlQuaNv(pv, 'nhan_vien_id'), [fv, av] = pv ? sqlNvMang(pv, 'sx_nhan_vien') : ['1=1', []]
    const nv = await one(env, `SELECT COUNT(*) AS n FROM sx_nhan_vien WHERE tenant_id=? AND deleted=0 AND active=1 AND ${fv}`, tid, ...av)
    const cc = await one(env, `SELECT COALESCE(SUM(cong),0) AS cong, COUNT(DISTINCT nhan_vien_id) AS nguoi, SUM(co_vao LIKE '%muon%') AS muon FROM sx_cham_cong WHERE tenant_id=? AND deleted=0 AND ngay BETWEEN ? AND ?${fc}`, tid, tu, den, ...ac)
    out.muc.nhan_su = { nv: nv?.n || 0, ...cc }
    if (coDacBiet(q, 'xem-luong')) out.muc.nhan_su.luong = (await all(env, `SELECT thang, COUNT(*) AS n, SUM(thuc_linh) AS v FROM sx_bang_luong WHERE tenant_id=? AND deleted=0 AND thang BETWEEN ? AND ?${fc} GROUP BY thang ORDER BY thang`, tid, tu.slice(0, 7), den.slice(0, 7), ...ac))
  }
  if (coDacBiet(q, 'xem-gia-von') && coQuyen(q, 'tong-quan')) {
    out.muc.kqkd = []
    for (const th of thangTrong(tu, den)) { const k = await kqkdThang(env, tid, th, pv); out.muc.kqkd.push({ thang: th, ...k.cong_ty }) }
  }
  return out
}
