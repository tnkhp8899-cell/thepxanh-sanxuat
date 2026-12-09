// Báo cáo theo file Excel nghiệp vụ (v2): tính hoàn toàn từ số đã nhập, không bịa số. Ô thiếu dữ liệu trả null (giao diện «—»).
//   GET /sx/bao-cao-ngay?ngay        BAO_CAO_NGAY     GET /sx/kqkd-so-sanh?thang   BAO_CAO_KQKD_SO_SANH
//   GET /sx/bc-tai-chinh?nam         BC_CDKT + BC_LCTT + PHAN_TICH_TC + DU_BAO_DONG_TIEN (bản tối thiểu)
//   GET /sx/bang-gia                 BANG_GIA         GET /sx/ke-hoach-sx           KE_HOACH_SX (A: mua dây theo loại mạ, B: theo mã SP)
//   GET /sx/tong-hop-kho             TONG_HOP_KHO (dây theo loại mạ, TP tự SX, TP mua ngoài)
import { all, one } from './db.js'
import { docCauHinh, gioVN } from './nhan-su.js'
import { kqkdThang, giaVonDv } from './kqkd.js'
import { congKqkd, conLaiTaiSan } from '../shared/kqkd.js'
import { congNoTuoi } from './so-excel.js'
import { bangGiaDong, keHoachSp, canMuaDay, daPhanBo, PTTC, chia, congNgay } from '../shared/so-excel.js'
import { LOAI_MA } from '../shared/sx-logic.js'

const thOk = (s) => /^\d{4}-\d{2}$/.test(s || ''), ngOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '')
const thTruoc = (th) => { const [y, m] = th.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}` }
const sum = (rows, k) => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0)

/** Tồn dây theo loại mạ (KHO A) + thành phẩm tự SX / mua ngoài (KHO B, TONG_HOP_KHO). */
async function tonKho(env, tid, ng, den) {
  const day = await all(env, 'SELECT loai_ma, SUM(ton_kg) AS kg, SUM(ton_kg*gia_bq) AS gt FROM sx_ma_day WHERE tenant_id=? AND nganh_id=? AND deleted=0 GROUP BY loai_ma', tid, ng)
  const tp = await all(env, "SELECT sp.id, sp.ma, sp.ten, sp.loai_ma, sp.nguon, sp.kg_dv, COALESCE(SUM(CASE p.loai WHEN 'nhap' THEN p.so_luong ELSE -p.so_luong END),0) AS ton, COALESCE(SUM(CASE p.loai WHEN 'nhap' THEN COALESCE(p.kg_can,0) ELSE -COALESCE(p.kg_can,0) END),0) AS ton_kg FROM sx_san_pham sp LEFT JOIN sx_kho_tp_phieu p ON p.san_pham_id=sp.id AND p.deleted=0 AND p.tenant_id=sp.tenant_id AND p.ngay<=? WHERE sp.tenant_id=? AND sp.nganh_id=? AND sp.deleted=0 GROUP BY sp.id", den, tid, ng)
  const gv = await giaVonDv(env, tid, den), muaNgoai = (r) => r.nguon === 'mua-ban' || r.nguon === 'nhap-khau'
  const tpRow = (f) => { const rs = tp.filter(f); return { kg: sum(rs, 'ton_kg'), gt: Math.round(rs.reduce((a, r) => a + r.ton * (gv[r.id + '|0'] || 0), 0)), so_ma: rs.filter((r) => r.ton).length, am: rs.filter((r) => r.ton < 0).length } }
  return { day, tp, tuSx: tpRow((r) => !muaNgoai(r)), mua: tpRow(muaNgoai) }
}
async function tienQuy(env, tid, den) {
  const q = await one(env, 'SELECT COALESCE(SUM(so_du_dau),0) AS d FROM sx_quy WHERE tenant_id=? AND deleted=0', tid)
  const t = await one(env, "SELECT COALESCE(SUM(CASE loai WHEN 'thu' THEN so_tien ELSE -so_tien END),0) AS v FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND ngay<=?", tid, den)
  return (q?.d || 0) + (t?.v || 0)
}

export async function baoCaoExcelRoute(req, env, ctx, m, name, url, J, E) {
  if (m !== 'GET') return null
  const { tid, now, ng, pv } = ctx, sp = (k) => url.searchParams.get(k) || '', hom = gioVN(now).ngay
  if (name === 'bao-cao-ngay') {
    const ngay = ngOk(sp('ngay')) ? sp('ngay') : hom, th = ngay.slice(0, 7)
    const q1 = (sql, ...a) => one(env, sql, ...a).then((r) => r || {})
    const sx = await q1("SELECT SUM(CASE WHEN ngay=? THEN COALESCE(kg_can,0) END) AS ngay, SUM(COALESCE(kg_can,0)) AS thang FROM sx_san_luong WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND substr(ngay,1,7)=? AND ngay<=?", ngay, tid, ng, th, ngay)
    const ban = await q1("SELECT SUM(CASE WHEN ngay=? AND loai='xuat' THEN ROUND(so_luong*COALESCE(don_gia,0)) END) AS dt, SUM(CASE WHEN ngay=? AND loai='xuat' THEN COALESCE(kg_can,0) END) AS kg, SUM(CASE WHEN loai='xuat' THEN ROUND(so_luong*COALESCE(don_gia,0)) END) AS dt_thang, SUM(CASE WHEN ngay=? AND loai='tra-gc' THEN COALESCE(kg_can,0) END) AS gc_kg, SUM(CASE WHEN loai='tra-gc' THEN ROUND(so_luong*COALESCE(don_gia,0)) END) AS gc_dt_thang FROM sx_kho_tp_phieu WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND substr(ngay,1,7)=? AND ngay<=?", ngay, ngay, ngay, tid, ng, th, ngay)
    const day = await q1("SELECT SUM(CASE WHEN ngay=? THEN kg END) AS kg, SUM(CASE WHEN ngay=? THEN tri_gia END) AS tien, SUM(kg) AS kg_thang FROM sx_kho_day_phieu WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND loai='nhap' AND substr(ngay,1,7)=? AND ngay<=?", ngay, ngay, tid, ng, th, ngay)
    const tc = await q1("SELECT SUM(CASE WHEN loai='thu' THEN so_tien END) AS thu, SUM(CASE WHEN loai='chi' THEN so_tien END) AS chi FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND ngay=?", tid, ngay)
    const phieu = await all(env, "SELECT p.so, k.ten AS khach, s.ma AS ma_sp, p.so_luong, p.kg_can, ROUND(p.so_luong*COALESCE(p.don_gia,0)) AS thanh_tien FROM sx_kho_tp_phieu p JOIN sx_san_pham s ON s.id=p.san_pham_id LEFT JOIN sx_khach k ON k.id=p.khach_id WHERE p.tenant_id=? AND p.nganh_id=? AND p.deleted=0 AND p.loai='xuat' AND p.ngay=? ORDER BY p.so", tid, ng, ngay)
    const thuChi = await all(env, "SELECT t.so, t.loai, t.hang_muc, t.noi_dung, t.so_tien, q.ten AS quy FROM sx_thu_chi t LEFT JOIN sx_quy q ON q.id=t.quy_id WHERE t.tenant_id=? AND t.deleted=0 AND t.ngay=? ORDER BY t.so", tid, ngay)
    return J(req, { ngay, the: { sx_kg: sx.ngay ?? null, sx_kg_thang: sx.thang ?? null, dt: ban.dt ?? null, kg_ban: ban.kg ?? null, dt_thang: ban.dt_thang ?? null, gc_kg: ban.gc_kg ?? null, gc_dt_thang: ban.gc_dt_thang ?? null, nhap_kg: day.kg ?? null, nhap_tien: day.tien ?? null, nhap_kg_thang: day.kg_thang ?? null, thu: tc.thu ?? null, chi: tc.chi ?? null, ton_quy: await tienQuy(env, tid, ngay) }, phieu, thu_chi: thuChi })
  }
  if (name === 'kqkd-so-sanh') {
    const th = thOk(sp('thang')) ? sp('thang') : gioVN(now).thang, nam = th.slice(0, 4), truoc = thTruoc(th)
    const [a, b] = [await kqkdThang(env, tid, th, pv), await kqkdThang(env, tid, truoc, pv)]
    const luy = []; for (let i = 1; i <= Number(th.slice(5)); i++) luy.push((await kqkdThang(env, tid, `${nam}-${String(i).padStart(2, '0')}`, pv)).cong_ty)
    const kg = async (t1, t2) => ({
      sx: (await one(env, 'SELECT SUM(COALESCE(kg_can,0)) AS v FROM sx_san_luong WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,7) BETWEEN ? AND ?', tid, t1, t2))?.v ?? null,
      ban: (await one(env, "SELECT SUM(COALESCE(kg_can,0)) AS v FROM sx_kho_tp_phieu WHERE tenant_id=? AND deleted=0 AND loai='xuat' AND substr(ngay,1,7) BETWEEN ? AND ?", tid, t1, t2))?.v ?? null,
      gc: (await one(env, "SELECT SUM(COALESCE(kg_can,0)) AS v FROM sx_kho_tp_phieu WHERE tenant_id=? AND deleted=0 AND loai='tra-gc' AND substr(ngay,1,7) BETWEEN ? AND ?", tid, t1, t2))?.v ?? null,
      thu: (await one(env, "SELECT SUM(CASE hang_muc WHEN 'thu-khach' THEN so_tien ELSE -so_tien END) AS v FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND hang_muc IN ('thu-khach','chi-tra-khach') AND substr(ngay,1,7) BETWEEN ? AND ?", tid, t1, t2))?.v ?? null,
      chi: (await one(env, "SELECT SUM(so_tien) AS v FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND loai='chi' AND substr(ngay,1,7) BETWEEN ? AND ?", tid, t1, t2))?.v ?? null,
    })
    const cot = (k, x) => ({ ...k, kg_sx: x.sx, kg_ban: x.ban, kg_gc: x.gc, tien_thu: x.thu, tien_chi: x.chi, gia_ban_bq: chia(k.dt_ban, x.ban), gia_von_bq: chia(k.gia_von, x.ban), bien: chia(k.lai_gop, k.dt) })
    const kh = await congNoTuoi(env, ctx, 'khach', pv), ncc = await congNoTuoi(env, ctx, 'ncc', pv), tk = await tonKho(env, tid, ng, hom)
    const pos = (rs, f) => rs.filter(f).reduce((s, r) => s + r.con_no, 0)
    return J(req, { thang: th, truoc, cot: { chon: cot(a.cong_ty, await kg(th, th)), truoc: cot(b.cong_ty, await kg(truoc, truoc)), luy_ke: cot(congKqkd(luy), await kg(nam + '-01', th)) },
      tinh_hinh: { phai_thu: pos(kh.items, (r) => r.con_no > 0), qua_han: kh.items.reduce((s, r) => s + r.qua_han, 0), khach_tra_du: -pos(kh.items, (r) => r.con_no < 0), phai_tra: pos(ncc.items, (r) => r.con_no > 0), tra_truoc_ncc: -pos(ncc.items, (r) => r.con_no < 0), tien_quy: await tienQuy(env, tid, hom), ton_day_kg: sum(tk.day, 'kg'), ton_day_gt: Math.round(sum(tk.day, 'gt')), ton_tp_kg: tk.tuSx.kg + tk.mua.kg, ton_tp_gt: tk.tuSx.gt + tk.mua.gt } })
  }
  if (name === 'tong-hop-kho') {
    const tk = await tonKho(env, tid, ng, hom), lm = [...new Set([...tk.day.map((r) => r.loai_ma), ...tk.tp.map((r) => r.loai_ma)])]
    const gv = await giaVonDv(env, tid, hom)
    const items = lm.map((l) => { const d = tk.day.find((r) => r.loai_ma === l), t = tk.tp.filter((r) => r.loai_ma === l), tu = t.filter((r) => r.nguon !== 'mua-ban' && r.nguon !== 'nhap-khau'), mua = t.filter((r) => !tu.includes(r))
      const kgDay = d ? d.kg : null, kgTu = tu.length ? sum(tu, 'ton_kg') : null, kgMua = mua.length ? sum(mua, 'ton_kg') : null
      return { loai_ma: l, ten: LOAI_MA[l] || l || 'Chưa ghi', day_kg: kgDay, tp_tu_sx_kg: kgTu, tp_mua_kg: kgMua, tong_kg: (kgDay || 0) + (kgTu || 0) + (kgMua || 0), gia_tri: Math.round((d?.gt || 0) + t.reduce((a, r) => a + r.ton * (gv[r.id + '|0'] || 0), 0)), canh: (kgDay ?? 0) < 0 || t.some((r) => r.ton < 0) ? 'am' : '' } })
    return J(req, { items })
  }
  if (name === 'bang-gia') {
    const ts = (await docCauHinh(env, tid))['tham-so'], soNgay = Number(ts.bangGiaSoNgay) || 90, bien = (Number(ts.bangGiaBienMin) || 0) / 100, tu = congNgay(hom, -soNgay)
    const giaLm = Object.fromEntries((await all(env, 'SELECT loai_ma, SUM(ton_kg*gia_bq) AS gt, SUM(ton_kg) AS kg FROM sx_ma_day WHERE tenant_id=? AND nganh_id=? AND deleted=0 GROUP BY loai_ma', tid, ng)).map((r) => [r.loai_ma, r.kg > 0 ? r.gt / r.kg : null]))
    const ganNhat = Object.fromEntries((await all(env, "SELECT d.loai_ma, p.don_gia FROM sx_kho_day_phieu p JOIN sx_ma_day d ON d.id=p.ma_day_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai='nhap' AND p.don_gia>0 ORDER BY p.ngay, p.updated_at", tid)).map((r) => [r.loai_ma, r.don_gia]))
    const dm = await all(env, 'SELECT * FROM sx_dinh_muc_cp WHERE tenant_id=? AND deleted=0 AND tu_thang<=? ORDER BY tu_thang DESC', tid, hom.slice(0, 7))
    const sps = await all(env, "SELECT id, ma, ten, nhom, loai_ma, hao_hut_pct, gia_ban FROM sx_san_pham WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND COALESCE(nguon,'tu-sx')='tu-sx' AND COALESCE(active,1)=1 ORDER BY ma", tid, ng)
    const ban = await all(env, "SELECT san_pham_id, so_luong*COALESCE(don_gia,0) AS dt, kg_can AS kg FROM sx_kho_tp_phieu WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND loai='xuat' AND kg_can>0 AND don_gia>0 AND ngay>?", tid, ng, tu)
    const items = sps.map((s) => { const d = dm.find((x) => x.nhom_sp === s.nhom) || dm.find((x) => !x.nhom_sp), b = ban.filter((x) => x.san_pham_id === s.id).map((x) => ({ ...x, dg_kg: x.dt / x.kg }))
      return { ...s, ...bangGiaDong({ giaDayBq: giaLm[s.loai_ma] ?? ganNhat[s.loai_ma] ?? null, haoHutPct: s.hao_hut_pct, dmLuongDien: d ? (d.luong_dkg || 0) + (d.dien_dkg || 0) : 0, giaNiemYet: s.gia_ban, bienMin: bien, ban: b }), co_dm: !!d } })
    return J(req, { so_ngay: soNgay, bien_min: bien, items })
  }
  if (name === 'ke-hoach-sx') {
    const ts = (await docCauHinh(env, tid))['tham-so'], nAn = Number(ts.khAnToanNgay) || 0, nDt = Number(ts.khDuTruDayNgay) || 0, nBq = Number(ts.khSoNgayBq) || 30, tu = congNgay(hom, -nBq)
    const tk = await tonKho(env, tid, ng, hom)
    const dat = await all(env, "SELECT dd.san_pham_id, SUM(dd.so_luong) AS v FROM sx_don_hang_dong dd JOIN sx_don_hang d ON d.id=dd.don_id AND d.deleted=0 WHERE dd.tenant_id=? AND dd.deleted=0 AND d.nganh_id=? AND d.trang_thai NOT IN ('bao-gia','huy','hoan-thanh') GROUP BY dd.san_pham_id", tid, ng)
    const giao = await all(env, "SELECT p.san_pham_id, SUM(p.so_luong) AS v FROM sx_kho_tp_phieu p JOIN sx_don_hang d ON d.id=p.don_id AND d.deleted=0 WHERE p.tenant_id=? AND p.deleted=0 AND p.loai='xuat' AND d.trang_thai NOT IN ('bao-gia','huy','hoan-thanh') GROUP BY p.san_pham_id", tid)
    const ban = await all(env, "SELECT san_pham_id, SUM(so_luong) AS v FROM sx_kho_tp_phieu WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND loai='xuat' AND ngay>? AND ngay<=? GROUP BY san_pham_id", tid, ng, tu, hom)
    const v = (rs, id) => rs.find((r) => r.san_pham_id === id)?.v || 0
    const spRows = await all(env, "SELECT id, ma, ten, loai_ma, kg_dv, hao_hut_pct FROM sx_san_pham WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND COALESCE(nguon,'tu-sx')='tu-sx' AND COALESCE(active,1)=1 ORDER BY ma", tid, ng)
    const sanPham = spRows.map((s) => ({ ...s, ton: tk.tp.find((r) => r.id === s.id)?.ton ?? 0, don_chua_giao: Math.max(0, v(dat, s.id) - v(giao, s.id)), ban_bq_ngay: v(ban, s.id) / nBq,
      ...keHoachSp({ ton: tk.tp.find((r) => r.id === s.id)?.ton ?? 0, donChuaGiao: Math.max(0, v(dat, s.id) - v(giao, s.id)), banBqNgay: v(ban, s.id) / nBq, ngayAnToan: nAn, toiThieu: 0, kgSp: s.kg_dv, haoHutPct: s.hao_hut_pct, ngayTinh: nBq }) }))
    const dung = await all(env, "SELECT d.loai_ma, SUM(p.kg) AS kg FROM sx_kho_day_phieu p JOIN sx_ma_day d ON d.id=p.ma_day_id WHERE p.tenant_id=? AND p.nganh_id=? AND p.deleted=0 AND p.loai='xuat' AND p.ngay>? AND p.ngay<=? GROUP BY d.loai_ma", tid, ng, tu, hom)
    const nhap = await all(env, "SELECT d.loai_ma, p.don_gia, n.ten AS ncc FROM sx_kho_day_phieu p JOIN sx_ma_day d ON d.id=p.ma_day_id LEFT JOIN sx_ncc n ON n.id=p.ncc_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai='nhap' ORDER BY p.ngay, p.updated_at", tid)
    const day = tk.day.map((d) => { const g = nhap.filter((x) => x.loai_ma === d.loai_ma).pop(), canKh = sanPham.filter((s) => s.loai_ma === d.loai_ma).reduce((a, s) => a + s.kg_day, 0), bq = (dung.find((x) => x.loai_ma === d.loai_ma)?.kg || 0) / nBq
      return { loai_ma: d.loai_ma, ten: LOAI_MA[d.loai_ma] || d.loai_ma, ton: d.kg, can_kh: canKh, dung_bq_ngay: bq, ncc_gan_nhat: g?.ncc ?? null, gia_gan_nhat: g?.don_gia ?? null, ...canMuaDay({ ton: d.kg, canKh, dungBqNgay: bq, ngayDuTru: nDt, giaGanNhat: g?.don_gia ?? null }) } })
    return J(req, { tham_so: { an_toan_ngay: nAn, du_tru_day_ngay: nDt, so_ngay_bq: nBq }, day, san_pham: sanPham })
  }
  if (name === 'bc-tai-chinh') {
    const nam = /^\d{4}$/.test(sp('nam')) ? sp('nam') : hom.slice(0, 4), den = nam === hom.slice(0, 4) ? hom : `${nam}-12-31`, thDen = den.slice(0, 7)
    const tcLuy = async (hm, cond = '') => (await one(env, `SELECT COALESCE(SUM(so_tien),0) AS v FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND hang_muc=? AND ngay<=?${cond}`, tid, hm, den)).v
    const kh = await congNoTuoi(env, ctx, 'khach', pv), ncc = await congNoTuoi(env, ctx, 'ncc', pv), tk = await tonKho(env, tid, ng, den)
    const pos = (rs, f) => rs.filter(f).reduce((s, r) => s + r.con_no, 0)
    const ptr = (await all(env, 'SELECT * FROM sx_phan_bo_cp WHERE tenant_id=? AND deleted=0', tid)).reduce((a, k) => a + (daPhanBo(k, thDen).con || 0), 0)
    const ts = (await all(env, 'SELECT * FROM sx_dau_tu WHERE tenant_id=? AND deleted=0', tid)).map((d) => ({ von: d.von || 0, ...conLaiTaiSan(d, thDen) }))
    const thang = []; for (let i = 1; i <= Number(thDen.slice(5)); i++) thang.push((await kqkdThang(env, tid, `${nam}-${String(i).padStart(2, '0')}`, pv)).cong_ty)
    const luy = congKqkd(thang)
    const tien = await tienQuy(env, tid, den), vay = (await tcLuy('thu-von-vay', ' AND vay_id IS NOT NULL')) - (await tcLuy('chi-tra-vay')), gop = await tcLuy('thu-von-vay', ' AND vay_id IS NULL')
    const phaiThu = pos(kh.items, (r) => r.con_no > 0), traTruoc = -pos(ncc.items, (r) => r.con_no < 0), tonKhoGt = Math.round(sum(tk.day, 'gt')) + tk.tuSx.gt + tk.mua.gt
    const tsnh = tien + phaiThu + traTruoc + tonKhoGt + ptr, nguyenGia = ts.reduce((a, r) => a + r.von, 0), khLuy = ts.reduce((a, r) => a + r.luy_ke, 0), tsdh = nguyenGia - khLuy
    const phaiTra = pos(ncc.items, (r) => r.con_no > 0), khTraTruoc = -pos(kh.items, (r) => r.con_no < 0), no = phaiTra + khTraTruoc + vay, vcsh = gop + (luy.lnst || 0)
    const cdkt = [['100', 'I. TÀI SẢN NGẮN HẠN', tsnh, 1], ['110', '1. Tiền', tien], ['131', '2. Phải thu khách hàng', phaiThu], ['132', '3. Trả trước cho NCC', traTruoc], ['140', '4. Hàng tồn kho', tonKhoGt], ['', '   – Dây nguyên liệu', Math.round(sum(tk.day, 'gt'))], ['', '   – Thành phẩm tự sản xuất', tk.tuSx.gt], ['', '   – Thành phẩm mua ngoài', tk.mua.gt], ['151', '5. Chi phí trả trước còn lại', ptr],
      ['200', 'II. TÀI SẢN DÀI HẠN', tsdh, 1], ['', '   – Nguyên giá TSCĐ', nguyenGia], ['', '   – Khấu hao luỹ kế', -khLuy], ['270', 'TỔNG CỘNG TÀI SẢN', tsnh + tsdh, 2],
      ['300', 'I. NỢ PHẢI TRẢ', no, 1], ['311', '1. Phải trả NCC', phaiTra], ['312', '2. Người mua trả tiền trước', khTraTruoc], ['320', '3. Vay', vay], ['313', '4. Thuế phải nộp (xem VAT tạm tính)', null], ['319', '5. Phải trả khác', null],
      ['400', 'II. VỐN CHỦ SỞ HỮU', vcsh, 1], ['411', '1. Vốn góp (thu vốn không gắn khoản vay)', gop], ['421', `2. LNST luỹ kế năm ${nam}`, luy.lnst ?? null], ['440', 'TỔNG CỘNG NGUỒN VỐN', no + vcsh, 2], ['', 'CHÊNH LỆCH CÂN ĐỐI (Tài sản − Nguồn vốn)', tsnh + tsdh - no - vcsh, 3]]
    const LC = [['01', 'Tiền thu khách hàng', ['thu-khach'], 1], ['02', 'Chi trả NCC', ['chi-ncc'], -1], ['03', 'Chi trả người lao động', ['chi-luong', 'chi-ung'], -1], ['04', 'Lãi vay, phí ngân hàng', ['chi-tai-chinh'], -1], ['05', 'Chi trả lại tiền khách', ['chi-tra-khach'], -1], ['06', 'Thu khác', ['thu-khac'], 1], ['07', 'Chi khác (điện, vật tư, sửa máy, vận tải…)', ['chi-vat-tu', 'chi-sx-khac', 'chi-dien', 'chi-ban-hang', 'chi-quan-ly', 'chi-khac', 'chi-nk'], -1],
      ['21', 'Chi mua sắm TSCĐ', ['chi-dau-tu'], -1], ['22', 'Thu thanh lý TSCĐ', ['thu-thanh-ly'], 1], ['33', 'Tiền vay / vốn góp nhận được', ['thu-von-vay'], 1], ['34', 'Trả nợ gốc vay', ['chi-tra-vay'], -1]]
    const tcTh = await all(env, 'SELECT substr(ngay,1,7) AS th, hang_muc, SUM(so_tien) AS v FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,4)=? AND ngay<=? GROUP BY th, hang_muc', tid, nam, den)
    const ths = Array.from({ length: 12 }, (_, i) => `${nam}-${String(i + 1).padStart(2, '0')}`)
    const lctt = LC.map(([ma, ten, hms, dau]) => ({ ma, ten, thang: ths.map((t) => { const rs = tcTh.filter((r) => r.th === t && hms.includes(r.hang_muc)); return rs.length ? dau * sum(rs, 'v') : null }) }))
    const tsnhNo = no, pt = [['thanh-toan-hh', chia(tsnh, tsnhNo)], ['thanh-toan-nhanh', chia(tsnh - tonKhoGt, tsnhNo)], ['tien-no', chia(tien, tsnhNo)], ['no-von', chia(no, vcsh)], ['vay-nguon', chia(vay, no + vcsh)], ['bien-lai-gop', chia(luy.lai_gop, luy.dt)], ['bien-lntt', chia(luy.lntt, luy.dt)]]
    const pttc = pt.map(([k, v]) => { const d = PTTC.find((x) => x[0] === k); return { k, ten: d[1], gia_tri: v, nguong: d[3], danh_gia: v == null ? null : d[2](v) } })
    // DU_BAO_DONG_TIEN (bản tối thiểu): 8 tuần — phải thu theo hạn, phải trả NCC theo hạn
    const tuan = Array.from({ length: 8 }, (_, i) => { const a = congNgay(hom, i * 7), b = congNgay(hom, i * 7 + 6), hanTrong = (rs) => rs.reduce((s, r) => s + r.dong.filter((d) => d.han >= a && d.han <= b).reduce((x, d) => x + d.con_no, 0), 0)
      return { tu: a, den: b, thu: i === 0 ? hanTrong(kh.items) + kh.items.reduce((s, r) => s + r.qua_han, 0) : hanTrong(kh.items), chi_ncc: i === 0 ? hanTrong(ncc.items) + ncc.items.reduce((s, r) => s + r.qua_han, 0) : hanTrong(ncc.items) } })
    return J(req, { nam, den, cdkt, lctt, thang: ths, pttc, du_bao: { tien_dau: await tienQuy(env, tid, hom), tuan }, ghi_chu: ['Bảng cân đối QUẢN TRỊ lập từ dữ liệu phần mềm, không thay thế báo cáo tài chính nộp thuế.', 'Thuế phải nộp, phải trả khác, lương / điện / vay trong dự báo dòng tiền: còn dở – xem VAT tạm tính và trang Khoản vay.'] })
  }
  return null
}
