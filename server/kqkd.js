// Kết quả kinh doanh tháng: toàn công ty + từng hạng mục (theo LAI_LO Excel), quản lý đầu tư (khấu hao, ROI, hoàn vốn).
// Số thật từ phiếu kho TP, sản lượng, thu chi, bảng lương đã chốt, hạng mục đầu tư. Không có dữ liệu → 0.
import { tinhKqkd, congKqkd, NHOM_HM, khauHaoThang, danhGiaDauTu, phanBoChung, conLaiTaiSan } from '../shared/kqkd.js'
import { tyLeViec, tyLeNv } from './gia-thanh.js'
import { NGANH, MAC_DINH, hangMucBat } from '../shared/nganh/index.js'
import { moDunKqkd } from './mo-dun/index.js'
import { all } from './db.js'
import { docCauHinh } from './nhan-su.js'

export const T_KQ = {
  'dau-tu': { t: 'sx_dau_tu', req: ['ma', 'ten', 'von', 'ngay_bat_dau'], w: [], cols: { ma: 's', ten: 's', loai: 's', mang: 's', von: 'i', ngay_bat_dau: 'd', so_thang_khau_hao: 'i', gia_tri_thu_hoi: 'i', may_id: 's', trang_thai: 's', ghi_chu: 's' }, order: 'ngay_bat_dau DESC', enums: { loai: ['may', 'nha-xuong', 'xe', 'lo-hang', 'khac'], trang_thai: ['dang-chay', 'tam-dung', 'thanh-ly'] } },
  'dau-tu-thang': { t: 'sx_dau_tu_thang', req: ['dau_tu_id', 'thang'], w: [], cols: { dau_tu_id: 's', thang: 'm', doanh_thu: 'i', chi_phi: 'i', ghi_chu: 's' }, order: 'thang DESC' },
}
const MANG = [...Object.keys(NGANH), 'chung']
const cuoi = (th) => th + '-31'

/**
 * Giá vốn ĐƠN VỊ từng mã hàng tính đến ngày `den` — dùng chung KQKD + lãi gộp. Khoá `<sp>|1` = hàng gia công, `<sp>|0` = hàng bán.
 * Tự SX: giá vốn ĐM ÷ SL đạt (luỹ kế). Nhập khẩu + MUA VỀ BÁN LẠI: bình quân phiếu nhập kho không từ lệnh có giá vốn. Thiếu cả hai → giá vốn nhập tay ở danh mục.
 */
export async function giaVonDv(env, tid, den) {
  const gv = {}, v = {}, n = {}, cong = (k, a, b) => { v[k] = (v[k] || 0) + a; n[k] = (n[k] || 0) + b }
  for (const r of await all(env, 'SELECT l.san_pham_id AS sp, l.gia_cong AS gc, SUM(s.gia_von_dm) AS v, SUM(s.sl_dat) AS n FROM sx_san_luong s JOIN sx_lenh l ON l.id=s.lenh_id WHERE s.tenant_id=? AND s.deleted=0 AND s.ngay<=? AND l.san_pham_id IS NOT NULL GROUP BY l.san_pham_id, l.gia_cong', tid, den)) cong(r.sp + '|' + (r.gc ? 1 : 0), r.v, r.n)
  // Hàng vừa tự SX vừa mua về bán lại: giá vốn bình quân gộp cả hai nguồn (giá mua không đè giá thành SX)
  for (const r of await all(env, "SELECT san_pham_id AS sp, SUM(so_luong*gia_von) AS v, SUM(so_luong) AS n FROM sx_kho_tp_phieu WHERE tenant_id=? AND deleted=0 AND loai='nhap' AND lenh_id IS NULL AND gia_von IS NOT NULL AND ngay<=? GROUP BY san_pham_id", tid, den)) cong(r.sp + '|0', r.v, r.n)
  for (const k of Object.keys(n)) if (n[k]) gv[k] = v[k] / n[k]
  for (const r of await all(env, 'SELECT id, gia_von FROM sx_san_pham WHERE tenant_id=? AND deleted=0 AND gia_von IS NOT NULL AND gia_von>0', tid)) if (gv[r.id + '|0'] == null) gv[r.id + '|0'] = r.gia_von
  return gv
}
/** Đầu vào KQKD theo từng hạng mục cho tháng th. */
async function dauVao(env, tid, th) {
  const x = Object.fromEntries(MANG.map((k) => [k, { dt_ban: 0, dt_gc: 0, gia_von: 0, dm_luong_dien: 0, dm_khac: 0, luong_sx: 0, luong_ban: 0, luong_ql: 0, chi: {}, thu_khac: 0, khau_hao: 0 }]))
  const B = (ng) => x[ng && x[ng] ? ng : 'chung']
  const gv = await giaVonDv(env, tid, cuoi(th))
  // ĐM lương + điện theo nhóm SP: cũng dùng làm giá vốn gia công khi chưa có lệnh gia công (Excel: kg trả × ĐM)
  const dm = await all(env, 'SELECT * FROM sx_dinh_muc_cp WHERE tenant_id=? AND deleted=0 AND tu_thang<=? ORDER BY tu_thang DESC', tid, th)
  const dmCua = (nhom) => dm.find((d) => d.nhom_sp === nhom) || dm.find((d) => !d.nhom_sp) || null
  for (const r of await all(env, "SELECT p.nganh_id, p.loai, p.san_pham_id, SUM(p.so_luong) AS n, SUM(ROUND(p.so_luong*COALESCE(p.don_gia,0))) AS dt, SUM(COALESCE(p.kg_can,0)) AS kg, sp.nhom FROM sx_kho_tp_phieu p LEFT JOIN sx_san_pham sp ON sp.id=p.san_pham_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai IN ('xuat','tra-gc') AND substr(p.ngay,1,7)=? GROUP BY p.nganh_id, p.loai, p.san_pham_id", tid, th)) {
    const b = B(r.nganh_id), gc = r.loai === 'tra-gc'
    if (gc) b.dt_gc += r.dt; else b.dt_ban += r.dt
    const don = gv[r.san_pham_id + '|' + (gc ? 1 : 0)]
    if (don != null) b.gia_von += r.n * don
    else if (gc) { const d = dmCua(r.nhom); if (d) b.gia_von += r.kg * ((d.luong_dkg || 0) + (d.dien_dkg || 0) + (d.khac_dkg || 0)) }
  }
  // Định mức lương + điện / CP khác đã tính vào giá vốn trong tháng (theo nhóm SP)
  for (const r of await all(env, 'SELECT s.nganh_id, SUM(COALESCE(s.kg_can,0)) AS kg, sp.nhom FROM sx_san_luong s JOIN sx_lenh l ON l.id=s.lenh_id LEFT JOIN sx_san_pham sp ON sp.id=l.san_pham_id WHERE s.tenant_id=? AND s.deleted=0 AND substr(s.ngay,1,7)=? GROUP BY s.nganh_id, sp.nhom', tid, th)) {
    const d = dmCua(r.nhom); if (!d) continue; const b = B(r.nganh_id)
    b.dm_luong_dien += r.kg * ((d.luong_dkg || 0) + (d.dien_dkg || 0)); b.dm_khac += r.kg * (d.khac_dkg || 0)
  }
  for (const r of await all(env, 'SELECT nganh_id, hang_muc, SUM(so_tien) AS v FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,7)=? GROUP BY nganh_id, hang_muc', tid, th)) {
    const n = NHOM_HM[r.hang_muc], b = B(r.nganh_id); if (!n || n === 'khong') continue
    if (n === 'thu-khac') b.thu_khac += r.v; else b.chi[n] = (b.chi[n] || 0) + r.v
  }
  // Module cắm thêm (server/mo-dun) tự góp dòng KQKD
  for (const d of await moDunKqkd(env, tid, th)) { const b = B(d.mang), v = Number(d.so_tien) || 0; if (String(d.dong).startsWith('chi:')) { const n = d.dong.slice(4); b.chi[n] = (b.chi[n] || 0) + v } else if (d.dong in b) b[d.dong] += v }
  // Lương: bảng lương đã chốt (dồn tích), chia theo hạng mục của từng người theo tỷ lệ (["a","b"] chia đều, {"a":60,"b":40} theo %)
  const ghi = [], ky = (await all(env, 'SELECT trang_thai FROM sx_ky_luong WHERE tenant_id=? AND thang=?', tid, th))[0]
  if (ky?.trang_thai === 'chot') {
    const viec = await tyLeViec(env, tid, th)   // người làm nhiều hạng mục: chia theo việc thật (giờ báo sản lượng); không có báo việc → hạng mục chính
    for (const r of await all(env, 'SELECT b.nhan_vien_id, b.kieu_luong, b.chi_tiet, n.mang FROM sx_bang_luong b JOIN sx_nhan_vien n ON n.id=b.nhan_vien_id WHERE b.tenant_id=? AND b.thang=? AND b.deleted=0', tid, th)) {
      let tong = 0; try { tong = JSON.parse(r.chi_tiet || '{}').tong_thu_nhap || 0 } catch { /* bỏ qua */ }
      const k = r.kieu_luong === 'sx' ? 'luong_sx' : r.kieu_luong === 'sale' ? 'luong_ban' : 'luong_ql', ms = tyLeNv(viec, r.nhan_vien_id, r.mang)
      for (const [mg, ty] of ms.length ? ms : [[k === 'luong_sx' ? MAC_DINH : 'chung', 1]]) x[mg][k] += tong * ty
    }
  } else {
    const cp = (await all(env, 'SELECT luong FROM sx_chi_phi_thang WHERE tenant_id=? AND thang=? AND deleted=0', tid, th))[0]
    if (cp?.luong) x[MAC_DINH].luong_sx += cp.luong
    ghi.push(cp?.luong ? 'Chưa chốt lương: lương SX lấy theo số nhập ở Chi phí tháng.' : 'Chưa chốt lương tháng này: chi phí lương đang tính 0.')
  }
  for (const d of await all(env, 'SELECT * FROM sx_dau_tu WHERE tenant_id=? AND deleted=0', tid)) {
    B(d.mang).khau_hao += khauHaoThang(d, th)
    if (d.trang_thai === 'thanh-ly' && String(d.ngay_thanh_ly || '').slice(0, 7) === th) B(d.mang).thu_khac += conLaiTaiSan(d, th).lai_thanh_ly || 0   // lãi (lỗ) thanh lý tài sản
  }
  return { x, ghi }
}
/**
 * KQKD tháng của 1 công ty (tid). Chi phí chung ('chung': văn phòng, điện, xe…) phân bổ cho từng hạng mục theo % Cài đặt › Hạng mục kinh doanh.
 * pv = phạm vi hạng mục người xem (null = chủ, thấy cả công ty).
 */
export async function kqkdThang(env, tid, th, pv = null) {
  const { x, ghi } = await dauVao(env, tid, th), cfg = await docCauHinh(env, tid), thue = cfg['tham-so'].thueTndn ?? 20
  const { theoMang, conLaiPct } = phanBoChung(tinhKqkd(x.chung, 0).lntt, cfg.mang.phanBo)
  let daPb = 0; for (const k of Object.keys(NGANH)) { x[k].cp_chung_pb = theoMang[k] || 0; daPb += x[k].cp_chung_pb }
  x.chung.cp_chung_pb = -daPb
  const tong = { chi: {} }
  for (const v of Object.values(x)) for (const [k, n] of Object.entries(v)) { if (k === 'chi') { for (const [a, b] of Object.entries(n)) tong.chi[a] = (tong.chi[a] || 0) + b } else tong[k] = (tong[k] || 0) + n }
  const ten = (k) => (k === 'chung' ? `Chung toàn công ty (còn ${conLaiPct}% chưa phân bổ)` : NGANH[k].ten)
  let mang = MANG.map((k) => ({ id: k, ten: ten(k), ...tinhKqkd(x[k], k === 'chung' ? 0 : thue) }))
  const bat = new Set([...hangMucBat(cfg.mang).map((h) => h.id), 'chung'])   // hạng mục tắt ở công ty này: ẩn nếu không có số liệu
  mang = mang.filter((r) => bat.has(r.id) || r.dt || r.lntt || r.lai_gop)
  let cong_ty = tinhKqkd(tong, thue)
  const ghiChu = [...ghi, `Thuế TNDN tạm tính ${thue}% (toàn công ty tính trên tổng; từng hạng mục tính riêng để xem lãi hạng mục – chưa bù lỗ luỹ kế).`]
  if (pv) { mang = mang.filter((r) => pv.includes(r.id)); cong_ty = congKqkd(mang); ghiChu.push('Bạn chỉ xem được hạng mục: ' + mang.map((r) => r.ten).join(', ') + '.') }
  return { thang: th, cong_ty, mang, phan_bo: { ...theoMang, con_lai_pct: conLaiPct }, ghi_chu: ghiChu }
}
/** Đầu tư: lợi nhuận trước khấu hao từng tháng = (doanh thu − chi phí ghi tay) + (thu − chi gắn hạng mục, trừ chính khoản mua). */
export async function dauTuTongHop(env, tid, th, pv = null) {
  const cfg = (await docCauHinh(env, tid))['tham-so'], dts = (await all(env, 'SELECT * FROM sx_dau_tu WHERE tenant_id=? AND deleted=0 ORDER BY ngay_bat_dau DESC', tid)).filter((d) => !pv || pv.includes(d.mang))
  const tay = await all(env, 'SELECT dau_tu_id, thang, doanh_thu - chi_phi AS ln FROM sx_dau_tu_thang WHERE tenant_id=? AND deleted=0', tid)
  const tc = await all(env, "SELECT dau_tu_id, substr(ngay,1,7) AS thang, SUM(CASE loai WHEN 'thu' THEN so_tien ELSE -so_tien END) AS ln FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND dau_tu_id IS NOT NULL AND hang_muc<>'chi-dau-tu' GROUP BY dau_tu_id, substr(ngay,1,7)", tid)
  const items = dts.map((d) => ({ ...d, ...danhGiaDauTu(d, [...tay, ...tc].filter((r) => r.dau_tu_id === d.id), th, { xanhPct: cfg.dauTuXanh ?? 100, vangPct: cfg.dauTuVang ?? 60 }) }))
  const sum = (k) => items.reduce((a, r) => a + (r[k] || 0), 0)
  return { thang: th, items, tong: { von: sum('von'), khau_hao_thang: sum('khau_hao_thang'), ln_luy_ke: sum('ln_luy_ke'), gia_tri_con_lai: sum('gia_tri_con_lai') } }
}
