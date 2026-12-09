// API nghiệp vụ sản xuất (đợt 1, mức khung). Quy tắc dùng chung: ../shared/sx-logic.js
//   GET/POST /api/sx/<bảng>, GET/PATCH/DELETE /api/sx/<bảng>/<id>   (CRUD, xoá mềm)
//   POST /api/sx/kho-day          phiếu nhập/xuất/điều chỉnh dây → cập nhật tồn + giá BQ di động của mã dây
//   POST /api/sx/san-luong        báo sản lượng ca → tự tách tiêu hao theo định mức (kho công ty hoặc sổ gia công của khách)
//   GET  /api/sx/ton-day[?gop=loai-ma]   GET /api/sx/so-gc?khach=<id>   GET /api/sx/chenh-lech?thang=YYYY-MM
//   GET  /api/sx/xuat-hoa-don?tu=&den=   CSV phiếu xuất thành phẩm để đẩy sang phần mềm hoá đơn
// tenant_id luôn lấy từ phiên. Chỉ prepared statement; tên bảng/cột lấy từ danh sách trắng bên dưới.
import { gopTheoLoaiMa, chenhLechCuoiThang, saleChoDonMoi } from '../shared/sx-logic.js'
import { rid, clean, one, all, str } from './db.js'
import { ghiKhoDay, baoSanLuong } from './kho.js'
import { ghiThuChi, congNoDong } from './thu-chi.js'
import { T_NS, nsRoute, thangDaChot, docCauHinh } from './nhan-su.js'
import { hangMucBat } from '../shared/nganh/index.js'
import { tinhCong } from '../shared/sx-logic.js'
import { nganhOf, MAC_DINH, NGANH } from '../shared/nganh/index.js'
import { nhatKy } from './audit.js'
import { napQuyen, kiemQuyen, locDuLieu, phanQuyen, LUONG_NV } from './quyen.js'
import { coDacBiet, tyLeMang } from '../shared/quyen.js'
import { khoaSoRoute, soDaKhoa, KHOA_COT } from './khoa-so.js'
import { luongRoute } from './luong.js'
import { T_KQ, kqkdThang, dauTuTongHop } from './kqkd.js'
import { T_NK, nkRoute } from './nhap-khau.js'
import { soGcDayDu, kiemTraTraDay } from './gia-cong.js'
import { chiSo, thongBao } from './chi-so.js'
import { trangSo } from './trang-so.js'
import { tongKet } from './tong-ket.js'
import { laiGop } from './lai-gop.js'
import { TRANG_TAB } from './trang-so.js'
import { giaThanh, aiLamGi } from './gia-thanh.js'
import { hoSoRoute } from './nv-ho-so.js'
import { phamVi, chanMang, sqlPhamVi, ganMang } from './pham-vi.js'
import { gioVN } from './nhan-su.js'
import { moDunRoute } from './mo-dun/index.js'
import { dienMa, MA_KHOA } from './ma-so.js'
import { taoYeuCau, soCap, cauHinhDuyet, dsDuyet, buocDuyet, kiemGiamGia } from './duyet.js'
import { canhBao } from './canh-bao.js'
import { T_HS, hoSoPlRoute, theHoSo } from './ho-so.js'
import { T_HD, thueRoute, theThue } from './thue.js'
import { T_XSX, xuongRoute } from './xuong-sx.js'
import { T_DC, dotCuoiRoute } from './dot-cuoi.js'
import { T_SE, soExcelRoute } from './so-excel.js'
import { baoCaoExcelRoute } from './bao-cao-excel.js'
import { chiHuy } from './giam-sat.js'
import { ganTheoChungTu, datHangMuc, sqlDoiTac, kemHangMuc, doiTacTheoHm, ganDoiTac } from './doi-tac.js'

const MGR = ['owner', 'manager'], OPS = ['owner', 'manager', 'dispatcher'], KHO = ['owner', 'manager', 'accountant'], KT = ['owner', 'accountant'], TC = ['owner', 'manager', 'accountant']
// ng: bảng tách theo ngành (cột nganh_id). r: vai trò được đọc (mặc định: mọi vai trò quản trị).
const T = {
  'ma-day': { t: 'sx_ma_day', ng: 1, req: ['ma'], w: KHO, cols: { ma: 's', ten: 's', duong_kinh_mm: 'n', loai_ma: 's', nhom: 's', ton_toi_thieu_kg: 'n', dvt: 's', thuoc_tinh: 'j', kg_m: 'n' }, order: 'ma' },
  'quy-cach': { t: 'sx_quy_cach', ng: 1, req: ['ma', 'ten'], w: MGR, cols: { ma: 's', ten: 's', nhom: 's', dai_m: 'n', rong_m: 'n', cao_m: 'n', mat_luoi: 's', d_luoi_mm: 'n', d_vien_mm: 'n', d_buoc_mm: 'n', loai_ma: 's', ghi_chu: 's', thuoc_tinh: 'j' }, order: 'ma' },
  'san-pham': { t: 'sx_san_pham', ng: 1, req: ['ma', 'ten', 'nhom'], w: MGR, cols: { ma: 's', ten: 's', nhom: 's', dvt: 's', kg_dv: 'n', quy_cach_id: 's', gia_ban: 'i', active: 'i', loai_ma: 's', hao_hut_pct: 'n', nguon: 's', gia_von: 'i', thuoc_tinh: 'j', ncc_id: 's' }, enums: { nguon: ['tu-sx', 'nhap-khau', 'mua-ban'] }, order: 'ma' },
  'dinh-muc': { t: 'sx_dinh_muc', ng: 1, req: ['quy_cach_id', 'vai_tro', 'ma_day_id', 'kg_dv'], w: MGR, cols: { quy_cach_id: 's', vai_tro: 's', ma_day_id: 's', kg_dv: 'n', hao_hut_pct: 'n' }, order: 'quy_cach_id', enums: { vai_tro: ['luoi', 'vien', 'buoc', 'khung', 'khac'] } },
  'dinh-muc-cp': { t: 'sx_dinh_muc_cp', req: ['tu_thang'], w: KT, cols: { tu_thang: 'm', nhom_sp: 's', luong_dkg: 'i', dien_dkg: 'i', khac_dkg: 'i' }, order: 'tu_thang DESC' },
  'cong-doan': { t: 'sx_cong_doan', ng: 1, req: ['ma', 'ten'], w: MGR, cols: { ma: 's', ten: 's', thu_tu: 'i', nhom_sp: 's', may_mac_dinh: 's', don_vi: 's', nang_suat_gio: 'n', active: 'i', tru_kho: 'i' }, order: 'thu_tu, ma' },
  khach: { t: 'sx_khach', req: ['ma', 'ten'], w: ['owner', 'manager', 'accountant'], cols: { ma: 's', ten: 's', mst: 's', dia_chi: 's', dien_thoai: 's', sale_id: 's', nhom_khach: 's', han_tt_ngay: 'i', no_dau_ky: 'i', han_muc_no: 'i', ncc_lien_ket: 's' }, order: 'ma' },   // DM_KHACH (file Excel v2)
  'don-hang': { t: 'sx_don_hang', ng: 1, req: ['so', 'ngay', 'khach_id'], w: ['owner', 'manager', 'accountant'], cols: { so: 's', ngay: 'd', khach_id: 's', sale_id: 's', loai: 's', trang_thai: 's', ghi_chu: 's', han_bao_gia: 'd', so_hop_dong: 's', dieu_khoan: 's' }, order: 'ngay DESC, so DESC', enums: { loai: ['ban', 'gia-cong'] } },
  'don-hang-dong': { t: 'sx_don_hang_dong', req: ['don_id', 'san_pham_id', 'so_luong'], w: ['owner', 'manager', 'accountant'], cols: { don_id: 's', san_pham_id: 's', so_luong: 'n', dvt: 's', don_gia: 'i', kg: 'n' }, order: 'don_id' },
  lenh: { t: 'sx_lenh', ng: 1, req: ['so', 'so_luong'], w: OPS, cols: { so: 's', don_id: 's', san_pham_id: 's', quy_cach_id: 's', so_luong: 'n', dvt: 's', ngay_bat_dau: 'd', han_hoan_thanh: 'd', gia_cong: 'i', khach_gc_id: 's', trang_thai: 's', uu_tien: 's', ghi_chu: 's' }, order: 'updated_at DESC', enums: { trang_thai: ['moi', 'da-duyet', 'dang-sx', 'tam-dung', 'hoan-thanh', 'huy'], uu_tien: ['thuong', 'cao', 'khan'] } },
  'kho-tp': { t: 'sx_kho_tp_phieu', ng: 1, req: ['so', 'ngay', 'loai', 'san_pham_id', 'so_luong'], w: KHO, cols: { so: 's', ngay: 'd', loai: 's', san_pham_id: 's', so_luong: 'n', kg_can: 'n', don_gia: 'i', don_id: 's', lenh_id: 's', khach_id: 's', xe: 's', nguoi_nhan: 's', ghi_chu: 's', gia_von: 'i', ncc_id: 's', thue_pct: 'n' }, order: 'ngay DESC, so DESC', enums: { loai: ['nhap', 'xuat', 'tra-gc'] } },
  'gc-so': { t: 'sx_gc_so', ng: 1, req: ['khach_id', 'ma_day_id', 'ngay', 'loai', 'kg'], w: KHO, cols: { khach_id: 's', ma_day_id: 's', ngay: 'd', loai: 's', kg: 'n', lenh_id: 's', so_phieu: 's', ghi_chu: 's' }, order: 'ngay DESC', enums: { loai: ['nhan', 'tra'] } }, // 'dung' chỉ sinh từ báo sản lượng
  'chi-phi-thang': { t: 'sx_chi_phi_thang', req: ['thang'], w: KT, cols: { thang: 'm', luong: 'i', dien: 'i', khac: 'i', da_chot: 'i', dien_kwh: 'n', dien_chi_so_dau: 'n', dien_chi_so_cuoi: 'n' }, order: 'thang DESC' },
  may: { t: 'sx_may', ng: 1, req: ['ma', 'ten'], w: MGR, cols: { ma: 's', ten: 's', cong_doan_id: 's', trang_thai: 's', bao_tri_ke: 'd', ghi_chu: 's', chi_phi_gio: 'i', kiem_dinh_so: 's', kiem_dinh_ngay: 'd', kiem_dinh_han: 'd' }, order: 'ma' },
  qc: { t: 'sx_qc', ng: 1, req: ['ngay', 'ket_qua'], w: OPS, cols: { lenh_id: 's', ngay: 'd', chi_tieu: 's', ket_qua: 's', sl_kiem: 'n', sl_loi: 'n', ghi_chu: 's', loai_loi: 's' }, order: 'ngay DESC', enums: { ket_qua: ['dat', 'khong-dat'] } },
  'kho-day': { t: 'sx_kho_day_phieu', ng: 1, ro: true, order: 'ngay DESC, updated_at DESC' },
  'san-luong': { t: 'sx_san_luong', ng: 1, ro: true, order: 'ngay DESC, updated_at DESC' },
  'nhom-hang': { t: 'sx_nhom_hang', req: ['ten'], w: MGR, cols: { ten: 's', thuoc_tinh: 'j', thu_tu: 'i', ghi_chu: 's' }, order: 'thu_tu, ten' },   // nhóm hàng tự thêm + thuộc tính tuỳ chọn theo nhóm
  dvt: { t: 'sx_dvt', req: ['ten'], w: MGR, cols: { ten: 's' }, order: 'ten' },
  ncc: { t: 'sx_ncc', req: ['ma', 'ten'], w: KHO, cols: { ma: 's', ten: 's', mst: 's', dia_chi: 's', dien_thoai: 's', ghi_chu: 's', han_tt_ngay: 'i', no_dau_ky: 'i' }, order: 'ma' },   // DM_NCC
  quy: { t: 'sx_quy', req: ['ma', 'ten'], w: KT, r: TC, cols: { ma: 's', ten: 's', so_du_dau: 'i', ngay_dau: 'd', nganh_id: 's' }, order: 'ma' },   // nganh_id NULL = quỹ chung
  'thu-chi': { t: 'sx_thu_chi', ro: true, r: TC, order: 'ngay DESC, updated_at DESC' },   // ghi qua POST /sx/thu-chi (kiểm tra khoản mục + đối tượng)
}
Object.assign(T, T_NS, T_KQ, T_NK, T_HS, T_HD, T_XSX, T_DC, T_SE)   // tầng chung: nhân sự, lương (nhan-su.js); đầu tư (kqkd.js); nhập khẩu (nhap-khau.js)

export async function sxRoute(req, env, me, m, [name, id, act], body, J0, E) {
  const tid = me.tenant_id, now = Date.now(), url = new URL(req.url)
  // Công nhân chỉ dùng nhánh app nhân viên /sx/toi/* (dữ liệu của chính mình).
  if (me.role === 'driver' && name !== 'toi') return E(req, 'Bạn không có quyền', 403)
  // Ngành/xưởng: header x-nganh hoặc ?nganh=, mặc định gói đầu tiên. Dữ liệu sản xuất lọc theo ngành.
  const ngQ = String(req.headers.get('x-nganh') || url.searchParams.get('nganh') || MAC_DINH)
  const tatCa = ngQ === 'tat-ca' && m === 'GET'   // danh mục chung: đọc mọi hạng mục (chỉ đọc)
  const ng = tatCa ? MAC_DINH : ngQ, goi = nganhOf(ng)
  if (!goi) return E(req, 'Ngành không hợp lệ')
  const NG = (def) => (def && def.ng && !tatCa ? ' AND nganh_id=?' : ''), ngA = (def) => (def && def.ng && !tatCa ? [ng] : [])
  // Phân quyền chi tiết: chặn ở MỌI nhánh (server/quyen.js); lọc cột giá vốn / lương khi trả về.
  const q = await napQuyen(env, me), cam = kiemQuyen(q, m, name, id, act, body)
  if (cam) return E(req, cam, 403)
  const J = (r, d, st) => J0(r, locDuLieu(q, name, d), st)
  const pv = phamVi(q), chan = chanMang(pv, name, T[name], ng, tatCa); if (chan) return E(req, chan, 403)   // phạm vi hạng mục
  const ctx = { tid, now, ng, me, q, pv }
  if (name === 'quyen-cua-toi') return J(req, { ...q, hang_muc: hangMucBat((await docCauHinh(env, tid)).mang) })
  if (name === 'phan-quyen') return phanQuyen(req, env, ctx, m, id, act, body, J, E)
  if (name === 'khoa-so') return khoaSoRoute(req, env, ctx, m, body, J, E)
  if (name === 'trang-so' && m === 'GET') return J(req, { items: await trangSo(env, ctx, q, (url.searchParams.get('tab') ? `${url.searchParams.get('trang')}/${url.searchParams.get('tab')}` : null) && TRANG_TAB.has(`${url.searchParams.get('trang')}/${url.searchParams.get('tab')}`) ? `${url.searchParams.get('trang')}/${url.searchParams.get('tab')}` : url.searchParams.get('trang') || '', pv && !pv.includes(ng) ? pv[0] : ng) })
  if (['bao-cao-nv', 'anh', 'lich-su-nv'].includes(name)) { const r = await hoSoRoute(req, env, ctx, m, name, id, body, url, J, E); if (r) return r }
  if (name === 'gia-thanh' && m === 'GET') { const r = await giaThanh(env, ctx, url.searchParams.get('thang') || '', url.searchParams.get('theo') || 'lenh'); return r.err ? E(req, r.err) : J(req, r) }
  if (name === 'ai-lam-gi' && m === 'GET') { const r = await aiLamGi(env, ctx, url.searchParams.get('tu') || '', url.searchParams.get('den') || '', url.searchParams.get('nv') || ''); return r.err ? E(req, r.err) : J(req, r) }
  if (name === 'duyet') {   // duyệt nhiều cấp (server/duyet.js)
    if (m === 'GET' && !id) return J(req, { items: await dsDuyet(env, ctx, q, url.searchParams.get('trang_thai') || 'cho', url.searchParams.get('loai') || '') })
    if (m === 'POST' && id && (act === 'duyet' || act === 'tu-choi')) { const r = await buocDuyet(env, ctx, q, id, act, str(body.ghi_chu, 300)); return r.err ? E(req, r.err, r.status || 400) : J(req, r) }
    return E(req, 'Không hỗ trợ', 404)
  }
  if (name === 'canh-bao' && m === 'GET') return J(req, await canhBao(env, ctx, q))
  if (name === 'doi-tac-hm' && m === 'GET') {   // doanh số / mua + công nợ từng khách (NCC) theo hạng mục; sale chỉ thấy hạng mục mình
    const loai = url.searchParams.get('loai') === 'ncc' ? 'ncc' : 'khach', loc = url.searchParams.get('hang_muc') || null
    if (loc && pv && !pv.includes(loc)) return E(req, 'Bạn không có quyền với hạng mục này', 403)
    return J(req, await doiTacTheoHm(env, ctx, loai, url.searchParams.get('tu') || '', url.searchParams.get('den') || '', pv, loc))
  }
  if (name === 'lai-gop' && m === 'GET') { const r = await laiGop(env, ctx, url.searchParams.get('tu') || '', url.searchParams.get('den') || '', url.searchParams.get('theo') || 'mat-hang'); return r.err ? E(req, r.err) : J(req, r) }
  if (name === 'tong-ket' && m === 'GET') { const r = await tongKet(env, ctx, q, url.searchParams.get('tu') || '', url.searchParams.get('den') || ''); return r.err ? E(req, r.err) : J(req, r) }
  if (name === 'chi-so' && m === 'GET' && url.searchParams.get('nhom') === 'ho-so') return J(req, { items: await theHoSo(env, ctx, q) })
  if (name === 'chi-so' && m === 'GET' && url.searchParams.get('nhom') === 'thue') return J(req, { items: await theThue(env, ctx, q) })
  { const r = await xuongRoute(req, env, ctx, m, name, id, act, body, url, J, E); if (r) return r }   // andon, OEE
  { const r = await soExcelRoute(req, env, ctx, m, name, id, act, body, url, J, E); if (r) return r }   // khớp file Excel nghiệp vụ: cấn trừ, hao hụt, kiểm kê, phế liệu, phân bổ, vay, tuổi nợ
  { const r = await baoCaoExcelRoute(req, env, ctx, m, name, url, J, E); if (r) return r }   // báo cáo theo file Excel: ngày, so sánh, CĐKT, LCTT, bảng giá, kế hoạch
  { const r = await dotCuoiRoute(req, env, ctx, m, name, id, act, body, url, J, E); if (r) return r }   // báo giá, chuyến giao, tài sản, chỉ tiêu
  { const r = await thueRoute(req, env, ctx, q, m, name, id, act, body, url, J, E); if (r) return r }   // thuế & hoá đơn
  { const r = await hoSoPlRoute(req, env, ctx, q, m, name, id, body, url, J, E); if (r) return r }   // hồ sơ pháp lý, hạn, file đính kèm
  if (name === 'chi-so' && m === 'GET' && url.searchParams.get('nhom') === 'giam-sat') return J(req, { items: await chiHuy(env, ctx, q, pv && !pv.includes(ng) ? pv[0] : ng) })
  if (name === 'chi-so' && m === 'GET') return J(req, { items: await chiSo(env, ctx, q, url.searchParams.get('nhom') || 'tong-quan', pv && !pv.includes(ng) ? pv[0] : ng) })
  if (name === 'thong-bao' && m === 'GET') return J(req, { items: await thongBao(env, ctx, q) })
  if (name === 'kqkd' && m === 'GET') { const th = url.searchParams.get('thang') || gioVN(now).thang; return /^\d{4}-\d{2}$/.test(th) ? J(req, await kqkdThang(env, tid, th, pv)) : E(req, 'Tháng dạng YYYY-MM') }
  if (name === 'dau-tu-tong-hop' && m === 'GET') { const th = url.searchParams.get('thang') || gioVN(now).thang; return /^\d{4}-\d{2}$/.test(th) ? J(req, await dauTuTongHop(env, tid, th, pv)) : E(req, 'Tháng dạng YYYY-MM') }
  const lr = await luongRoute(req, env, ctx, m, name, id, act, body, J, E); if (lr) return lr
  const nk = await nkRoute(req, env, ctx, m, name, id, act, body, url, J, E); if (nk) return nk
  const ns = await nsRoute(req, env, ctx, m, name, id, body, url, J, E); if (ns) return ns
  // ---- báo cáo / tính toán ----
  if (m === 'GET' && name === 'ton-day') {
    const rows = await all(env, 'SELECT id, ma, ten, dvt, duong_kinh_mm, loai_ma, ton_kg, gia_bq, ton_toi_thieu_kg FROM sx_ma_day WHERE tenant_id=? AND nganh_id=? AND deleted=0 ORDER BY ma', tid, ng)
    const items = rows.map((r) => ({ ...r, ma_day: r.ma, gia_tri: Math.round(r.ton_kg * r.gia_bq), duoi_muc: r.ton_kg < r.ton_toi_thieu_kg }))
    return J(req, url.searchParams.get('gop') === 'loai-ma' ? { items: gopTheoLoaiMa(items) } : { items })
  }
  if (m === 'GET' && name === 'so-gc') {
    // Sổ riêng từng khách × mã dây; không có ?khach= → tổng hợp mọi khách (cảnh báo thiếu / dư)
    return J(req, { items: await soGcDayDu(env, tid, url.searchParams.get('khach') || null) })
  }
  if (m === 'GET' && name === 'chenh-lech') {
    const th = url.searchParams.get('thang') || ''; if (!/^\d{4}-\d{2}$/.test(th)) return E(req, 'Tháng dạng YYYY-MM')
    const sl = await all(env, "SELECT s.id, l.san_pham_id AS ma_sp, COALESCE(s.kg_can,0) AS kg_tp, COALESCE(s.gia_von_dm,0) AS gia_von_dm FROM sx_san_luong s JOIN sx_lenh l ON l.id=s.lenh_id WHERE s.tenant_id=? AND s.nganh_id=? AND s.deleted=0 AND substr(s.ngay,1,7)=? AND l.gia_cong=0", tid, ng, th)
    const tt = await one(env, 'SELECT luong, dien FROM sx_chi_phi_thang WHERE tenant_id=? AND thang=? AND deleted=0', tid, th)
    const dm = await one(env, 'SELECT luong_dkg, dien_dkg FROM sx_dinh_muc_cp WHERE tenant_id=? AND tu_thang<=? AND deleted=0 ORDER BY tu_thang DESC LIMIT 1', tid, th)
    if (!tt) return E(req, 'Chưa nhập lương + điện thực tế của tháng này', 409)
    return J(req, chenhLechCuoiThang(sl, tt, dm || { luong_dkg: 0, dien_dkg: 0 }))
  }
  if (m === 'GET' && name === 'xuat-hoa-don') {
    const tu = url.searchParams.get('tu') || '0000-00-00', den = url.searchParams.get('den') || '9999-12-31'
    const rows = await all(env, "SELECT p.so, p.ngay, k.ten AS khach, k.mst, sp.ma AS ma_hang, sp.ten AS ten_hang, sp.dvt, p.so_luong, p.kg_can, COALESCE(p.don_gia, dd.don_gia) AS don_gia FROM sx_kho_tp_phieu p JOIN sx_san_pham sp ON sp.id=p.san_pham_id LEFT JOIN sx_khach k ON k.id=p.khach_id LEFT JOIN sx_don_hang_dong dd ON dd.don_id=p.don_id AND dd.san_pham_id=p.san_pham_id AND dd.deleted=0 WHERE p.tenant_id=? AND p.loai='xuat' AND p.deleted=0 AND p.ngay BETWEEN ? AND ? ORDER BY p.ngay, p.so", tid, tu, den)
    const cols = ['so', 'ngay', 'khach', 'mst', 'ma_hang', 'ten_hang', 'dvt', 'so_luong', 'kg_can', 'don_gia']
    const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n;]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"' : s }
    const csv = '\ufeff' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\r\n')
    return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="xuat-hoa-don_${tu}_${den}.csv"`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
  }
  // ---- phiếu kho dây: BQ di động theo mã dây ----
  if (m === 'POST' && name === 'kho-day' && !id) {
    const loai = body.loai, kg = Number(body.kg), gia = body.don_gia == null ? null : Math.round(Number(body.don_gia))
    if (!['nhap', 'xuat', 'dieu-chinh'].includes(loai) || !Number.isFinite(kg) || (loai !== 'dieu-chinh' && kg <= 0)) return E(req, 'Loại phiếu / số kg không hợp lệ')
    if (loai === 'nhap' && !(gia > 0)) return E(req, 'Phiếu nhập cần đơn giá')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.ngay || ''))) return E(req, 'Ngày dạng YYYY-MM-DD')
    if (body.ncc_id && !(await one(env, 'SELECT 1 FROM sx_ncc WHERE tenant_id=? AND id=? AND deleted=0', tid, String(body.ncc_id)))) return E(req, 'Không tìm thấy nhà cung cấp', 404)
    const r = await ghiKhoDay(env, me, { ...body, loai, kg, don_gia: gia, ncc_id: loai === 'nhap' ? body.ncc_id || null : null, nganh_id: ng }, 'tay')
    if (!r.err) { await nhatKy(env, ctx, 'kho-day', r.item?.id, 'tao', null, r.item); await ganTheoChungTu(env, tid, r.item) }
    return r.err ? E(req, r.err, r.status || 400) : J(req, { item: r.item }, 201)
  }
  // ---- báo sản lượng: tự tách tiêu hao theo định mức ----
  if (m === 'POST' && name === 'san-luong' && !id) {
    const nvId = body.nhan_vien_id ? String(body.nhan_vien_id) : null   // quản lý báo thay công nhân (gán người làm)
    if (nvId && !(await one(env, 'SELECT 1 FROM sx_nhan_vien WHERE tenant_id=? AND id=? AND deleted=0', tid, nvId))) return E(req, 'Không tìm thấy nhân viên', 404)
    const r = await baoSanLuong(env, ctx, { ...body, nhan_vien_id: nvId, giao_viec_id: null })
    if (!r.err) await nhatKy(env, ctx, 'san-luong', r.item?.id, 'tao', null, r.item)
    return r.err ? E(req, r.err, r.status || 400) : J(req, r, 201)
  }
  // ---- sổ thu chi ----
  if (m === 'POST' && name === 'thu-chi' && !id) {
    if (pv && !pv.includes(body.mang)) body.mang = pv.includes(ng) ? ng : pv[0]   // người bị giới hạn hạng mục không ghi chi phí chung / hạng mục khác
    if (pv && !(await one(env, `SELECT 1 FROM sx_quy WHERE tenant_id=? AND id=? AND nganh_id IN (${pv.map(() => '?').join(',')})`, tid, String(body.quy_id || ''), ...pv))) return E(req, 'Quỹ không thuộc hạng mục bạn quản lý', 403)
    if (body.loai === 'chi' && !q.chu && body.hang_muc !== 'chi-ung') {   // phiếu chi lớn → đề nghị chi, duyệt đủ cấp mới ghi sổ
      const tien = Math.round(Number(body.so_tien)), can = soCap(await cauHinhDuyet(env, tid), 'chi-tien', tien)
      if (can > 0) {
        if (!(tien > 0) || !body.quy_id) return E(req, 'Nhập số tiền và quỹ')
        const mang = body.mang === 'chung' ? 'chung' : body.mang || ng
        const r = await taoYeuCau(env, ctx, { loai: 'chi-tien', bang: 'thu-chi', so_tien: tien, ly_do: body.noi_dung || body.hang_muc, du_lieu: { ...body, mang, ngay: body.ngay || gioVN(now).ngay }, nganh_id: mang === 'chung' ? null : mang, cap_can: can })
        return J(req, { cho_duyet: true, duyet_id: r.id, cap_can: can, thong_bao: `Phiếu chi ≥ ngưỡng duyệt: đã gửi đề nghị chi (${can} cấp duyệt). Duyệt đủ cấp hệ thống tự ghi phiếu chi.` }, 202)
      }
    }
    const r = await ghiThuChi(env, ctx, body)
    if (!r.err) { await nhatKy(env, ctx, 'thu-chi', r.item?.id, 'tao', null, r.item); await ganTheoChungTu(env, tid, r.item) }
    return r.err ? E(req, r.err, r.status || 400) : J(req, { item: r.item }, 201)
  }
  if (m === 'GET' && name === 'so-quy') {
    const tu = url.searchParams.get('tu') || '0000-01-01', den = url.searchParams.get('den') || '9999-12-31'
    const [pq, pa] = sqlPhamVi(pv, 'quy', T.quy, 'sx_quy'), [pt, pta] = sqlPhamVi(pv, 'thu-chi', T['thu-chi'], 'sx_thu_chi')
    const quy = await all(env, `SELECT * FROM sx_quy WHERE tenant_id=? AND deleted=0${pq} ORDER BY ma`, tid, ...pa)
    const tong = await all(env, "SELECT quy_id, SUM(CASE WHEN loai='thu' AND ngay<? THEN so_tien ELSE 0 END) AS thu_truoc, SUM(CASE WHEN loai='chi' AND ngay<? THEN so_tien ELSE 0 END) AS chi_truoc, SUM(CASE WHEN loai='thu' AND ngay BETWEEN ? AND ? THEN so_tien ELSE 0 END) AS thu, SUM(CASE WHEN loai='chi' AND ngay BETWEEN ? AND ? THEN so_tien ELSE 0 END) AS chi FROM sx_thu_chi WHERE tenant_id=? AND deleted=0" + pt + " GROUP BY quy_id", tu, tu, tu, den, tu, den, tid, ...pta)
    const by = Object.fromEntries(tong.map((x) => [x.quy_id, x]))
    const items = quy.map((q) => { const t = by[q.id] || {}; const dau = q.so_du_dau + (t.thu_truoc || 0) - (t.chi_truoc || 0); return { ...q, dau_ky: dau, thu: t.thu || 0, chi: t.chi || 0, cuoi_ky: dau + (t.thu || 0) - (t.chi || 0) } })
    const dong = await all(env, `SELECT * FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND ngay BETWEEN ? AND ?${pt} ORDER BY ngay DESC, updated_at DESC LIMIT 2000`, tid, tu, den, ...pta)
    return J(req, { items, dong })
  }
  // ---- công nợ: khách (phiếu xuất TP − phiếu thu) / NCC (phiếu nhập dây − phiếu chi NCC) ----
  if (m === 'GET' && name === 'cong-no') {
    const loai = url.searchParams.get('loai') === 'ncc' ? 'ncc' : 'khach', one1 = url.searchParams.get('id')
    const dong = await congNoDong(env, tid, loai, one1, pv)
    if (one1) return J(req, { dong })
    const doiTac = await all(env, `SELECT id, ma, ten FROM ${loai === 'ncc' ? 'sx_ncc' : 'sx_khach'} WHERE tenant_id=? AND deleted=0 ORDER BY ma`, tid)
    const sum = {}; for (const d of dong) { const s0 = (sum[d.doi_tac_id] ||= { phat_sinh: 0, da_tra: 0 }); if (d.kieu === 'ps') s0.phat_sinh += d.so_tien; else s0.da_tra += d.so_tien }
    return J(req, { items: doiTac.map((k) => { const s0 = sum[k.id] || { phat_sinh: 0, da_tra: 0 }; return { ...k, ...s0, con_no: s0.phat_sinh - s0.da_tra } }) })
  }
  // ---- tồn thành phẩm & tiến độ lệnh ----
  if (m === 'GET' && name === 'ton-tp') {
    const rows = await all(env, "SELECT sp.id, sp.ma, sp.ten, sp.dvt, COALESCE(SUM(CASE p.loai WHEN 'nhap' THEN p.so_luong ELSE -p.so_luong END),0) AS ton, COALESCE(SUM(CASE p.loai WHEN 'nhap' THEN COALESCE(p.kg_can,0) ELSE -COALESCE(p.kg_can,0) END),0) AS ton_kg FROM sx_san_pham sp LEFT JOIN sx_kho_tp_phieu p ON p.san_pham_id=sp.id AND p.deleted=0 AND p.tenant_id=sp.tenant_id WHERE sp.tenant_id=? AND sp.nganh_id=? AND sp.deleted=0 GROUP BY sp.id ORDER BY sp.ma", tid, ng)
    return J(req, { items: rows })
  }
  if (m === 'GET' && name === 'tien-do') {
    const rows = await all(env, 'SELECT s.lenh_id, s.cong_doan_id, SUM(s.sl_dat) AS sl, SUM(s.sl_loi) AS loi, SUM(COALESCE(s.kg_can,0)) AS kg FROM sx_san_luong s WHERE s.tenant_id=? AND s.nganh_id=? AND s.deleted=0 GROUP BY s.lenh_id, s.cong_doan_id', tid, ng)
    return J(req, { items: rows })
  }

  { const r = await moDunRoute(req, env, ctx, m, name, id, act, body, url, J, E); if (r) return r }   // module cắm thêm (server/mo-dun)
  const def = T[name]
  if (!def) return E(req, 'Không tìm thấy', 404)
  const [PV, pvA] = sqlPhamVi(pv, name, def, def.t, tatCa)   // lọc theo hạng mục người xem được phép
  if (m === 'GET') {
    if (id) { const r = await one(env, `SELECT * FROM ${def.t} WHERE tenant_id=? AND id=? AND deleted=0${PV}`, tid, id, ...pvA); return r ? J(req, { item: r }) : E(req, 'Không tìm thấy', 404) }
    if (name === 'khach' || name === 'ncc') {   // khách / NCC chung công ty: lọc ?hang_muc=, kèm danh sách hạng mục đã gắn
      const loc = url.searchParams.get('hang_muc'), [fh, fa] = sqlDoiTac(def.t, name, loc ? [loc] : null)
      return J(req, { items: await kemHangMuc(env, tid, name, await all(env, `SELECT * FROM ${def.t} WHERE tenant_id=? AND deleted=0${PV}${fh} ORDER BY ${def.order} LIMIT 2000`, tid, ...pvA, ...fa)) })
    }
    return J(req, { items: await all(env, `SELECT * FROM ${def.t} WHERE tenant_id=? AND deleted=0${NG(def)}${PV} ORDER BY ${def.order} LIMIT 2000`, tid, ...ngA(def), ...pvA) })
  }
  if (def.ro) return E(req, 'Mục này chỉ ghi qua nghiệp vụ riêng', 405)
  const kc = KHOA_COT[name]   // khoá sổ tháng theo ngày chứng từ
  if (name === 'nhan-vien' && !coDacBiet(q, 'xem-luong')) for (const k of LUONG_NV) delete body[k]   // không xem lương thì cũng không sửa lương
  if (m === 'POST' && !id) {
    for (const c of ['ngay', 'ngay_bat_dau']) if (def.cols?.[c] && (def.req || []).includes(c) && !body[c]) body[c] = gioVN(now).ngay   // ngày chứng từ mặc định = hôm nay (giờ VN)
    const tuCap = await dienMa(env, tid, name, def, body)   // mã / số chứng từ hệ thống tự cấp khi để trống
    const { out, err } = clean(def, body, false); if (err) return E(req, err)
    if (name === 'nhan-vien' && out.mang == null) out.mang = JSON.stringify([pv ? pv[0] : MAC_DINH])   // mỗi NV luôn có hạng mục chính
    if (name === 'nhan-vien' && !tyLeMang(out.mang, Object.keys(NGANH)).length) return E(req, 'Chọn hạng mục chính của nhân viên')
    if (name === 'san-pham') { const e = goi.kiemTraSanPham?.(out); if (e) return E(req, e) }   // quy tắc mã riêng ngành (vd LH-4.0-100x100-ĐP)
    if (name === 'ma-day') { const e = goi.kiemTraVatTu?.(out, true); if (e) return E(req, e) }
    if (name === 'kho-tp' && out.loai === 'xuat' && out.don_id) {   // phiếu xuất giao khách: lấy khách + đơn giá từ đơn → công nợ
      const dh = await one(env, 'SELECT khach_id, duyet, trang_thai FROM sx_don_hang WHERE tenant_id=? AND id=? AND deleted=0', tid, out.don_id); if (!dh) return E(req, 'Không tìm thấy đơn hàng', 404)
      if (dh.trang_thai === 'bao-gia') return E(req, 'Đây là báo giá – chốt thành đơn trước khi xuất hàng', 409)
      if (dh.duyet === 'cho' || dh.duyet === 'tu-choi') return E(req, dh.duyet === 'cho' ? 'Đơn có giảm giá đang chờ duyệt – chưa xuất được' : 'Giảm giá của đơn bị từ chối – sửa đơn giá rồi xuất', 409)
      out.khach_id = out.khach_id || dh.khach_id
      if (out.don_gia == null) { const dd = await one(env, 'SELECT don_gia FROM sx_don_hang_dong WHERE tenant_id=? AND don_id=? AND san_pham_id=? AND deleted=0', tid, out.don_id, out.san_pham_id); out.don_gia = dd ? dd.don_gia : null }
    }
    if (name === 'kho-tp' && out.loai === 'xuat' && !out.khach_id) return E(req, 'Phiếu xuất giao hàng cần khách hoặc đơn hàng')
    if (name === 'don-hang') {   // sale CỐ ĐỊNH lúc lập đơn = sale đang phụ trách khách
      const k = await one(env, 'SELECT sale_id FROM sx_khach WHERE tenant_id=? AND id=? AND deleted=0', tid, out.khach_id)
      if (!k) return E(req, 'Không tìm thấy khách hàng', 404)
      out.sale_id = saleChoDonMoi(k)
    }
    if (['don-hang', 'kho-tp', 'gc-so', 'lenh'].includes(name)) out.nguoi_lap = me.id
    if (def.ng) out.nganh_id = ng
    { const e = await ganMang(env, tid, pv, name, out, ng, true); if (e) return E(req, e, 403) }
    if (def.dau) out[def.dau] = me.id
    if (name === 'cham-cong' && out.cong == null && out.vao && out.ra) out.cong = tinhCong(out.vao, out.ra)
    if (def.khoa) { const e = await thangDaChot(env, tid, out); if (e) return E(req, e, 409) }
    if (kc) { const e = await soDaKhoa(env, tid, out[kc]); if (e) return E(req, e, 409) }
    if (name === 'gc-so') { const e = await kiemTraTraDay(env, tid, out); if (e) return E(req, e, 409) }
    const nid = rid(), keys = Object.keys(out)
    for (let lan = 0; ; lan++) {   // mã tự cấp đụng mã gõ tay cũ → cấp số kế tiếp
      try { await env.DB.prepare(`INSERT INTO ${def.t}(id,tenant_id,${keys.join(',')},updated_at) VALUES(?,?,${keys.map(() => '?').join(',')},?)`).bind(nid, tid, ...keys.map((k) => out[k]), now).run(); break }
      catch (e) {
        if (!/UNIQUE/i.test(String(e && e.message))) throw e
        if (!tuCap || lan >= 5) return E(req, 'Mã / số chứng từ đã tồn tại', 409)
        const c = 'ma' in out && !('so' in out) ? 'ma' : 'so'; delete out[c]; await dienMa(env, tid, name, def, out)
      }
    }
    const item = await one(env, `SELECT * FROM ${def.t} WHERE id=?`, nid); await nhatKy(env, ctx, name, nid, 'tao', null, item)
    if (['don-hang', 'kho-tp', 'gc-so'].includes(name)) await ganTheoChungTu(env, tid, item)
    if (name === 'don-hang-dong') await kiemGiamGia(env, ctx, q, item.don_id)   // giảm giá sâu → đơn chờ duyệt   // khách / NCC tự gắn hạng mục của chứng từ
    if (name === 'khach' || name === 'ncc') { await datHangMuc(env, tid, name, nid, body.hang_muc, pv); if (pv) await ganDoiTac(env, tid, name, nid, pv.includes(ng) ? ng : pv[0], 'tay') }
    return J(req, { item }, 201)
  }
  if (m === 'PATCH' && id) {
    const { out, err } = clean(def, body, true); if (err) return E(req, err)
    if (name === 'nhan-vien' && 'mang' in out && !tyLeMang(out.mang, Object.keys(NGANH)).length) return E(req, 'Chọn hạng mục chính của nhân viên')
    const cur = await one(env, `SELECT * FROM ${def.t} WHERE tenant_id=? AND id=? AND deleted=0${PV}`, tid, id, ...pvA); if (!cur) return E(req, 'Không tìm thấy', 404)
    { const e = await ganMang(env, tid, pv, name, out, ng); if (e) return E(req, e, 403) }
    if (MA_KHOA.has(name) && 'ma' in out && out.ma !== cur.ma && me.role !== 'owner') return E(req, 'Mã do hệ thống cấp – chỉ quản trị được sửa', 403)
    if ((name === 'khach' || name === 'ncc') && Array.isArray(body.hang_muc)) {
      await datHangMuc(env, tid, name, id, body.hang_muc, pv)
      if (!Object.keys(out).length) { await nhatKy(env, ctx, name, id, 'sua', { hang_muc: null }, { hang_muc: body.hang_muc }); return J(req, { item: cur }) }
    }
    if (name === 'don-hang' && 'sale_id' in out && out.sale_id !== cur.sale_id) {
      if (!coDacBiet(q, 'sua-sale-don')) return E(req, 'Bạn không có quyền sửa NV bán (sale) trên đơn', 403)
      await env.DB.prepare('INSERT INTO sx_sua_sale_ls(id,tenant_id,don_id,sale_cu,sale_moi,nguoi_sua,ly_do,at) VALUES(?,?,?,?,?,?,?,?)').bind(rid(), tid, id, cur.sale_id, out.sale_id, me.id, str(body.ly_do, 200), now).run()
    }
    if (name === 'khach' && 'sale_id' in out && out.sale_id !== cur.sale_id) // đổi sale phụ trách: đơn cũ giữ nguyên sale cũ
      await env.DB.prepare('INSERT INTO sx_khach_sale_ls(id,tenant_id,khach_id,sale_cu,sale_moi,nguoi_doi,at) VALUES(?,?,?,?,?,?,?)').bind(rid(), tid, id, cur.sale_id, out.sale_id, me.id, now).run()
    if (name === 'chi-phi-thang' && cur.da_chot && me.role !== 'owner') return E(req, 'Tháng đã chốt – chỉ giám đốc mở lại', 403)
    if (def.khoa) { const e = (await thangDaChot(env, tid, cur)) || (await thangDaChot(env, tid, { ...cur, ...out })); if (e) return E(req, e, 409) }
    if (kc) { const e = (await soDaKhoa(env, tid, cur[kc])) || (await soDaKhoa(env, tid, out[kc])); if (e) return E(req, e, 409) }
    if (def.sua) out[def.sua] = me.id
    const keys = Object.keys(out); if (!keys.length) return E(req, 'Không có gì để sửa')
    await env.DB.prepare(`UPDATE ${def.t} SET ${keys.map((k) => k + '=?').join(',')}, updated_at=? WHERE tenant_id=? AND id=?`).bind(...keys.map((k) => out[k]), now, tid, id).run()
    const item = await one(env, `SELECT * FROM ${def.t} WHERE id=?`, id); await nhatKy(env, ctx, name, id, 'sua', cur, item)
    if (name === 'don-hang-dong') await kiemGiamGia(env, ctx, q, item.don_id)
    return J(req, { item })
  }
  if (m === 'DELETE' && id) {
    if (def.khoa || kc) { const cur = await one(env, `SELECT * FROM ${def.t} WHERE tenant_id=? AND id=?`, tid, id); const e = cur && ((def.khoa && (await thangDaChot(env, tid, cur))) || (kc && (await soDaKhoa(env, tid, cur[kc])))); if (e) return E(req, e, 409) }
    const r = await env.DB.prepare(`UPDATE ${def.t} SET deleted=1, updated_at=? WHERE tenant_id=? AND id=? AND deleted=0${PV}`).bind(now, tid, id, ...pvA).run()
    if (r.meta.changes) await nhatKy(env, ctx, name, id, 'xoa', null, null)
    return r.meta.changes ? J(req, { ok: true }) : E(req, 'Không tìm thấy', 404)
  }
  return E(req, 'Không hỗ trợ', 405)
}
