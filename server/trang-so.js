// Hàng thống kê (StatRow) 3–4 thẻ đầu MỖI trang nghiệp vụ: GET /sx/trang-so?trang=<khoá trang>. Số thật, lọc công ty (tenant) + hạng mục.
// Thẻ trạng thái của trang chủ nhóm lấy lại từ chi-so.js (không tính 2 lần công thức); thẻ riêng của trang tính ở đây.
import { theHoSo } from './ho-so.js'
import { theThue } from './thue.js'
import { theChiTieu } from './dot-cuoi.js'
import { coQuyen, coDacBiet } from '../shared/quyen.js'
import { one } from './db.js'
import { gioVN } from './nhan-su.js'
import { chiSo } from './chi-so.js'
import { kqkdThang, dauTuTongHop } from './kqkd.js'
import { sqlQuaNv, sqlCot } from './pham-vi.js'
import { sqlNvMang } from './quyen.js'
import { vnd, kgT } from './dinh-dang.js'
import { giaThanh, aiLamGi } from './gia-thanh.js'
import { theTrangGiamSat } from './giam-sat.js'
export const TRANG_TAB = new Set(['bao-cao/gia-thanh', 'bao-cao/ai-lam-gi'])

/** trang → [mục quyền, nhóm chi-so, khoá thẻ lấy từ chi-so] */
const TRANG = {
  'nhan-vien': ['nhan-vien', 'nhan-su', ['di-lam']], 'cham-cong': ['cham-cong', 'nhan-su', ['di-lam']], 'giao-viec': ['giao-viec', 'nhan-su', ['giao-viec']],
  luong: ['luong', 'nhan-su', ['luong']], 'ung-tien': ['ung-tien', 'nhan-su', ['ung']],
  'thu-chi': ['thu-chi', 'tai-chinh', ['quy']], 'ket-qua': ['tong-quan', null, []], 'bao-cao': ['bao-cao', null, []], 'bao-cao/gia-thanh': ['bao-cao', null, []], 'bao-cao/ai-lam-gi': ['bao-cao', null, []], 'dau-tu': ['dau-tu', null, []], 'chi-tieu': ['chi-tieu', null, []],
  'khach-hang': ['khach-hang', 'tai-chinh', ['cong-no']], ncc: ['ncc', 'tai-chinh', ['phai-tra']], 'nk-lo': ['nhap-khau', 'nhap-khau', ['nk-lo']],
  'kho-day': ['kho-day', 'san-xuat', ['ton-day']], 'gia-cong': ['gia-cong', 'san-xuat', ['gia-cong']], 'lenh-sx': ['lenh-sx', 'san-xuat', ['lenh', 'san-luong']],
  'ke-hoach': ['lenh-sx', 'san-xuat', ['lenh', 'san-luong']], 'don-hang': ['don-hang', 'san-xuat', ['don']], 'thanh-pham': ['thanh-pham', 'san-xuat', ['ton-tp']],
  'may-moc': ['may-moc', 'san-xuat', ['may']], 'chat-luong': ['chat-luong', 'san-xuat', ['qc']], 'danh-muc-hang': ['danh-muc-hang', null, []], 'cong-doan': ['cong-doan', null, []], 'giam-sat': ['giam-sat', null, []], 'kiem-soat': ['giam-sat', null, []], 'ho-so-pl': ['ho-so', null, []], 'an-toan': ['nhan-vien', null, []], 'hoa-don': ['thue', null, []],
}
export const TRANG_SO = Object.keys(TRANG)
const MAU_ICON = { xanh: 'xanh', vang: 'cam', do: 'do', xam: 'xam' }

export async function trangSo(env, ctx, q, trang, ng) {
  const d = TRANG[trang]; if (!d || !coQuyen(q, d[0])) return []
  const { tid, pv } = ctx, vn = gioVN(ctx.now), th = vn.thang, hom = vn.ngay, out = [], add = (o) => out.push(o)
  const tienLuong = coDacBiet(q, 'xem-luong'), giaVon = coDacBiet(q, 'xem-gia-von')
  if (d[1]) for (const t of await chiSo(env, ctx, q, d[1], ng)) if (d[2].includes(t.k)) add({ ...t, icon: t.icon || MAU_ICON[t.mau] || 'lam' })
  const ngOk = !pv || pv.includes(ng), [fn, an] = pv ? sqlNvMang(pv, 'sx_nhan_vien') : ['1=1', []], [fc, ac] = sqlQuaNv(pv, 'nhan_vien_id')
  const th1 = `${th.slice(5)}/${th.slice(0, 4)}`
  if (trang === 'giam-sat' || trang === 'kiem-soat') return theTrangGiamSat(env, ctx, q, hom)
  if (trang === 'ho-so-pl' || trang === 'an-toan') return theHoSo(env, ctx, q)
  if (trang === 'hoa-don') return theThue(env, ctx, q)
  switch (trang) {
    case 'nhan-vien': {
      const r = await one(env, `SELECT SUM(active=1) AS lam, SUM(active=0) AS nghi, SUM(active=1 AND user_id IS NOT NULL) AS app, SUM(active=1 AND (sdt IS NULL OR sdt='')) AS thieu, SUM(active=1 AND substr(ngay_vao,1,7)=?) AS moi FROM sx_nhan_vien WHERE tenant_id=? AND deleted=0 AND ${fn}`, th, tid, ...an)
      add({ k: 'nv', nhan: 'Đang làm', so: r?.lam || 0, phu: `${r?.nghi || 0} đã nghỉ · ${r?.moi || 0} vào tháng ${th1}`, icon: 'nguoi' })
      add({ k: 'app', nhan: 'Có tài khoản app', so: `${r?.app || 0}/${r?.lam || 0}`, phu: 'Đăng nhập app nhân viên bằng SĐT', icon: 'lam' })
      add({ k: 'thieu', nhan: 'Thiếu số điện thoại', so: r?.thieu || 0, phu: r?.thieu ? 'Cần bổ sung để tạo tài khoản app' : 'Đủ thông tin', icon: r?.thieu ? 'cam' : 'xanh', mau: r?.thieu ? 'vang' : 'xanh' })
      break
    }
    case 'cham-cong': {
      const r = await one(env, `SELECT COALESCE(SUM(cong),0) AS cong, SUM(co_vao LIKE '%muon%') AS muon, SUM(co_vao LIKE '%xa%' OR co_ra LIKE '%xa%') AS xa, SUM(co_vao LIKE '%khong-gps%') AS gps FROM sx_cham_cong WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,7)=?${fc}`, tid, th, ...ac)
      add({ k: 'cong', nhan: `Công tháng ${th1}`, so: Math.round((r?.cong || 0) * 10) / 10, phu: 'Tổng công mọi nhân viên', icon: 'lam' })
      add({ k: 'muon', nhan: 'Lượt đi muộn (tháng)', so: r?.muon || 0, phu: `${r?.gps || 0} lượt không có GPS`, icon: r?.muon ? 'cam' : 'xanh', mau: r?.muon ? 'vang' : 'xanh' })
      add({ k: 'xa', nhan: 'Chấm xa xưởng (tháng)', so: r?.xa || 0, phu: 'Ngoài bán kính xưởng', icon: r?.xa ? 'do' : 'xanh', mau: r?.xa ? 'do' : 'xanh' })
      break
    }
    case 'giao-viec': {
      const r = await one(env, `SELECT COUNT(*) AS n, SUM(trang_thai='xong') AS xong, SUM(han IS NOT NULL AND han<? AND trang_thai IN ('giao','dang-lam')) AS tre FROM sx_giao_viec WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,7)=?${fc}`, hom, tid, th, ...ac)
      add({ k: 'thang', nhan: `Việc tháng ${th1}`, so: r?.n || 0, phu: `${r?.xong || 0} việc đã xong`, icon: 'lam' })
      add({ k: 'tre', nhan: 'Quá hạn chưa xong', so: r?.tre || 0, phu: 'Việc giao trong tháng', icon: r?.tre ? 'do' : 'xanh', mau: r?.tre ? 'do' : 'xanh' })
      break
    }
    case 'luong': {
      const nv = await one(env, `SELECT COUNT(*) AS n FROM sx_nhan_vien WHERE tenant_id=? AND deleted=0 AND active=1 AND ${fn}`, tid, ...an)
      add({ k: 'nv', nhan: 'Nhân viên tính lương', so: nv?.n || 0, phu: 'Đang làm', icon: 'nguoi' })
      if (tienLuong) {
        const u = await one(env, `SELECT COALESCE(SUM(so_tien),0) AS v, COUNT(*) AS n FROM sx_ung_tien WHERE tenant_id=? AND deleted=0 AND trang_thai='da-chi' AND thang_tru=?${fc}`, tid, th, ...ac)
        const bl = await one(env, `SELECT thang, COALESCE(SUM(thuc_linh),0) AS v FROM sx_bang_luong WHERE tenant_id=? AND thang=(SELECT MAX(thang) FROM sx_bang_luong WHERE tenant_id=?)${fc}`, tid, tid, ...ac)
        add({ k: 'ung', nhan: `Đã ứng, trừ lương ${th1}`, so: vnd(u?.v || 0), phu: `${u?.n || 0} phiếu ứng đã chi`, icon: 'cam' })
        add({ k: 'chot', nhan: 'Bảng lương chốt gần nhất', so: bl?.thang ? vnd(bl.v) : '—', phu: bl?.thang ? `Thực lĩnh tháng ${bl.thang.slice(5)}/${bl.thang.slice(0, 4)}` : 'Chưa chốt tháng nào', icon: 'xanh' })
      }
      break
    }
    case 'ung-tien': {
      const r = await one(env, `SELECT SUM(trang_thai='duyet') AS duyet, COALESCE(SUM(CASE WHEN trang_thai='duyet' THEN so_tien END),0) AS vd, SUM(trang_thai='da-chi' AND thang_tru=?) AS chi, COALESCE(SUM(CASE WHEN trang_thai='da-chi' AND thang_tru=? THEN so_tien END),0) AS vc, SUM(trang_thai='tu-choi' AND substr(ngay,1,7)=?) AS tc FROM sx_ung_tien WHERE tenant_id=? AND deleted=0${fc}`, th, th, th, tid, ...ac)
      add({ k: 'duyet', nhan: 'Đã duyệt, chờ chi', so: r?.duyet || 0, phu: tienLuong ? vnd(r?.vd || 0) : 'Kế toán chi tiền', icon: r?.duyet ? 'cam' : 'xanh', mau: r?.duyet ? 'vang' : 'xanh' })
      add({ k: 'chi', nhan: `Đã chi (trừ lương ${th1})`, so: r?.chi || 0, phu: tienLuong ? vnd(r?.vc || 0) : `${r?.tc || 0} phiếu từ chối`, icon: 'xanh' })
      break
    }
    case 'thu-chi': {
      const [fq, aq] = sqlCot(pv, 'nganh_id')
      const t = await one(env, `SELECT COALESCE(SUM(CASE loai WHEN 'thu' THEN so_tien END),0) AS thu, COALESCE(SUM(CASE loai WHEN 'chi' THEN so_tien END),0) AS chi, COUNT(*) AS n FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,7)=?${fq}`, tid, th, ...aq)
      add({ k: 'thu', nhan: `Thu tháng ${th1}`, so: vnd(t?.thu || 0), phu: `${t?.n || 0} phiếu thu/chi trong tháng`, icon: 'xanh' })
      add({ k: 'chi', nhan: `Chi tháng ${th1}`, so: vnd(t?.chi || 0), phu: `Chênh lệch ${vnd((t?.thu || 0) - (t?.chi || 0))}`, icon: 'cam' })
      const q2 = await one(env, `SELECT COUNT(*) AS n FROM sx_quy WHERE tenant_id=? AND deleted=0${fq}`, tid, ...aq)
      add({ k: 'so-quy', nhan: 'Số quỹ / tài khoản', so: q2?.n || 0, phu: 'Tiền mặt, ngân hàng…', icon: 'lam' })
      break
    }
    case 'ket-qua': case 'bao-cao': {
      if (!giaVon) break
      const k = await kqkdThang(env, tid, th, pv), x = k.cong_ty
      add({ k: 'dt', nhan: `Doanh thu ${th1}`, so: vnd(x.dt), phu: `Bán ${vnd(x.dt_ban)} · gia công ${vnd(x.dt_gc)}`, icon: 'xanh' })
      add({ k: 'gv', nhan: 'Giá vốn hàng bán', so: vnd(x.gia_von), phu: `Lãi gộp ${vnd(x.lai_gop)} (${String(x.bien_lai_gop).replace('.', ',')}%)`, icon: 'cam', mau: x.lai_gop < 0 ? 'do' : undefined })
      add({ k: 'ln', nhan: 'Lợi nhuận sau thuế', so: vnd(x.lnst), phu: trang === 'ket-qua' ? `${k.mang.length} hạng mục · chi phí chung phân bổ theo %` : `Chênh lệch lương + điện ${vnd(x.cl_luong_dien)}`, icon: x.lnst < 0 ? 'do' : 'xanh', mau: x.lnst < 0 ? 'do' : 'xanh' })
      break
    }
    case 'bao-cao/gia-thanh': {   // giá thành thật so với định mức (tháng này)
      if (!giaVon) break
      const g = await giaThanh(env, ctx, th, 'lenh'), t = g.tong
      add({ k: 'tt', nhan: `Giá thành thực tế ${th1}`, so: vnd(t.tt), phu: `Định mức ${vnd(t.dm)}`, icon: 'cam' })
      add({ k: 'lech', nhan: 'Lệch so với định mức', so: t.lech_pct == null ? '—' : `${t.lech_pct > 0 ? '+' : ''}${String(t.lech_pct).replace('.', ',')}%`, phu: '≤ 3% xanh · ≤ 10% vàng · > 10% đỏ', icon: t.mau === 'do' ? 'do' : t.mau === 'vang' ? 'cam' : 'xanh', mau: t.mau === 'xam' ? undefined : t.mau })
      add({ k: 'do', nhan: 'Lệnh vượt định mức > 10%', so: t.do, phu: `${t.vang} lệnh vượt 3–10%`, icon: t.do ? 'do' : 'ok', mau: t.do ? 'do' : t.vang ? 'vang' : 'xanh' })
      add({ k: 'dvkg', nhan: 'Giá thành bình quân / kg', so: t.kg ? vnd(t.tt / t.kg) : '—', phu: `${kgT(t.kg)} thành phẩm · ${g.items.length} lệnh`, icon: 'lam' })
      break
    }
    case 'bao-cao/ai-lam-gi': {   // ai làm gì hôm nay + tháng
      const d = await aiLamGi(env, ctx, th + '-01', hom, '')
      const hn = d.items.filter((r) => r.ngay === hom), nguoiHn = new Set(hn.filter((r) => r.nhan_vien_id).map((r) => r.nhan_vien_id))
      add({ k: 'hn', nhan: 'Người báo việc hôm nay', so: nguoiHn.size, phu: `${hn.length} lần báo sản lượng`, icon: 'nguoi' })
      add({ k: 'th', nhan: `Lần báo ${th1}`, so: d.items.length, phu: `${d.theo_nguoi.filter((x) => x.key !== '-').length} người · ${kgT(d.items.reduce((a, r) => a + (r.kg_can || 0), 0))}`, icon: 'lam' })
      add({ k: 'gan', nhan: 'Lần báo chưa gán người', so: d.khong_gan, phu: 'Cần gán để tính giá thành đúng', icon: d.khong_gan ? 'cam' : 'ok', mau: d.khong_gan ? 'vang' : 'xanh' })
      add({ k: 'thieu', nhan: 'Thiếu máy / giờ làm', so: `${d.thieu_may} / ${d.thieu_gio}`, phu: 'Lần báo chưa chọn máy / chưa nhập giờ', icon: d.thieu_gio ? 'cam' : 'ok', mau: d.thieu_gio ? 'vang' : 'xanh' })
      break
    }
    case 'chi-tieu': {
      if (!giaVon) break
      const c = await theChiTieu(env, ctx); if (c) add({ ...c, icon: MAU_ICON[c.mau] || 'lam' })
      break
    }
    case 'dau-tu': {
      const r = await dauTuTongHop(env, tid, th, pv), chay = r.items.filter((i) => i.trang_thai === 'dang-chay')
      add({ k: 'n', nhan: 'Khoản đầu tư đang chạy', so: chay.length, phu: `${r.items.length} khoản tất cả`, icon: 'lam' })
      if (giaVon) {
        add({ k: 'von', nhan: 'Tổng vốn đầu tư', so: vnd(r.tong.von), phu: `Còn lại ${vnd(r.tong.gia_tri_con_lai)}`, icon: 'cam' })
        add({ k: 'kh', nhan: `Khấu hao tháng ${th1}`, so: vnd(r.tong.khau_hao_thang), phu: `Lợi nhuận luỹ kế ${vnd(r.tong.ln_luy_ke)}`, icon: r.tong.ln_luy_ke < 0 ? 'do' : 'xanh' })
      }
      break
    }
    case 'khach-hang': {
      const r = await one(env, 'SELECT COUNT(*) AS n FROM sx_khach WHERE tenant_id=? AND deleted=0', tid)
      add({ k: 'n', nhan: 'Số khách hàng', so: r?.n || 0, phu: 'Dùng chung mọi hạng mục của công ty', icon: 'nguoi' })
      if (ngOk) { const dh = await one(env, "SELECT COUNT(DISTINCT khach_id) AS n FROM sx_don_hang WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND substr(ngay,1,7)=?", tid, ng, th); add({ k: 'mua', nhan: `Khách có đơn ${th1}`, so: dh?.n || 0, phu: 'Hạng mục đang xem', icon: 'lam' }) }
      break
    }
    case 'ncc': {
      const r = await one(env, 'SELECT COUNT(*) AS n FROM sx_ncc WHERE tenant_id=? AND deleted=0', tid)
      add({ k: 'n', nhan: 'Số nhà cung cấp', so: r?.n || 0, phu: 'Dùng chung mọi hạng mục', icon: 'nguoi' })
      if (ngOk) { const p = await one(env, "SELECT COALESCE(SUM(kg),0) AS kg, COALESCE(SUM(COALESCE(tri_gia, kg*COALESCE(don_gia,0))),0) AS v FROM sx_kho_day_phieu WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND loai='nhap' AND ncc_id IS NOT NULL AND substr(ngay,1,7)=?", tid, ng, th); add({ k: 'nhap', nhan: `Nhập từ NCC ${th1}`, so: kgT(p?.kg || 0), phu: giaVon ? vnd(p?.v || 0) : 'Dây & NVL', icon: 'cam' }) }
      break
    }
    case 'nk-lo': {
      const r = await one(env, "SELECT COUNT(*) AS n, SUM(trang_thai='dat') AS dat FROM sx_nk_lo WHERE tenant_id=? AND deleted=0", tid)
      add({ k: 'n', nhan: 'Tổng số lô', so: r?.n || 0, phu: `${r?.dat || 0} lô đang đặt/đang về`, icon: 'lam' })
      if (giaVon) { const v = await one(env, "SELECT COALESCE(SUM(d.so_luong*d.don_gia_nt*COALESCE(l.ty_gia,1)),0) AS v FROM sx_nk_dong d JOIN sx_nk_lo l ON l.id=d.lo_id WHERE d.tenant_id=? AND d.deleted=0 AND l.deleted=0 AND l.trang_thai='dat'", tid); add({ k: 'v', nhan: 'Tiền hàng lô đang về', so: vnd(v?.v || 0), phu: 'Ngoại tệ × tỷ giá, chưa gồm chi phí', icon: 'cam' }) }
      break
    }
    case 'kho-day': {
      if (!ngOk) break
      const r = await one(env, 'SELECT COUNT(*) AS n, SUM(ton_toi_thieu_kg>0 AND ton_kg<ton_toi_thieu_kg) AS thieu, COALESCE(SUM(ton_kg*gia_bq),0) AS v FROM sx_ma_day WHERE tenant_id=? AND nganh_id=? AND deleted=0', tid, ng)
      const p = await one(env, "SELECT COALESCE(SUM(CASE WHEN loai='nhap' THEN kg END),0) AS nhap, COALESCE(SUM(CASE WHEN loai='xuat' THEN kg END),0) AS xuat FROM sx_kho_day_phieu WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND substr(ngay,1,7)=?", tid, ng, th)
      add({ k: 'thieu', nhan: 'Mã dưới tồn tối thiểu', so: r?.thieu || 0, phu: `${r?.n || 0} mã dây & NVL`, icon: r?.thieu ? 'cam' : 'xanh', mau: r?.thieu ? 'vang' : 'xanh' })
      add({ k: 'nhap', nhan: `Nhập / xuất ${th1}`, so: `${kgT(p?.nhap || 0)}`, phu: `Xuất ${kgT(p?.xuat || 0)}`, icon: 'lam' })
      if (giaVon) add({ k: 'v', nhan: 'Giá trị tồn (giá BQ)', so: vnd(r?.v || 0), phu: 'Không gồm dây gia công của khách', icon: 'xanh' })
      break
    }
    case 'gia-cong': {
      if (!ngOk) break
      const r = await one(env, "SELECT COALESCE(SUM(CASE WHEN loai='nhan' THEN kg END),0) AS nhan, COALESCE(SUM(CASE WHEN loai='tra' THEN kg END),0) AS tra, COUNT(DISTINCT khach_id) AS kh FROM sx_gc_so WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND substr(ngay,1,7)=?", tid, ng, th)
      add({ k: 'nhan', nhan: `Nhận dây ${th1}`, so: kgT(r?.nhan || 0), phu: `${r?.kh || 0} khách có phát sinh`, icon: 'lam' })
      add({ k: 'tra', nhan: `Trả lại khách ${th1}`, so: kgT(r?.tra || 0), phu: 'Dây thừa trả khách', icon: 'xam' })
      break
    }
    case 'lenh-sx': case 'ke-hoach': {
      if (!ngOk) break
      const r = await one(env, "SELECT SUM(trang_thai='hoan-thanh' AND substr(datetime(updated_at/1000,'unixepoch','+7 hours'),1,7)=?) AS xong FROM sx_lenh WHERE tenant_id=? AND nganh_id=? AND deleted=0", th, tid, ng)
      add({ k: 'xong', nhan: `Lệnh hoàn thành ${th1}`, so: r?.xong || 0, phu: 'Theo ngày cập nhật cuối', icon: 'xanh' })
      // Tỷ lệ đạt lần đầu (FPY, phần "chất lượng" của OEE): SL đạt ÷ (đạt + lỗi) báo trong tháng
      const y = await one(env, "SELECT COALESCE(SUM(sl_dat),0) AS d, COALESCE(SUM(sl_loi),0) AS l FROM sx_san_luong WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND substr(ngay,1,7)=?", tid, ng, th)
      const fpy = y && y.d + y.l > 0 ? Math.round((y.d / (y.d + y.l)) * 1000) / 10 : null
      add({ k: 'fpy', nhan: `Tỷ lệ đạt lần đầu ${th1}`, so: fpy == null ? '—' : fpy + '%', phu: fpy == null ? 'Chưa có báo sản lượng' : `Lỗi ${Math.round(y.l).toLocaleString('vi-VN')} / ${Math.round(y.d + y.l).toLocaleString('vi-VN')}`, icon: fpy == null || fpy >= 98 ? 'xanh' : fpy >= 95 ? 'cam' : 'do', mau: fpy == null ? undefined : fpy >= 98 ? 'xanh' : fpy >= 95 ? 'vang' : 'do' })
      break
    }
    case 'don-hang': {
      if (!ngOk) break
      const r = await one(env, "SELECT COUNT(*) AS n FROM sx_don_hang WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND trang_thai<>'bao-gia' AND substr(ngay,1,7)=?", tid, ng, th)
      const v = await one(env, "SELECT COALESCE(SUM(d.so_luong*COALESCE(d.don_gia,0)),0) AS v FROM sx_don_hang_dong d JOIN sx_don_hang h ON h.id=d.don_id WHERE d.tenant_id=? AND d.deleted=0 AND h.deleted=0 AND h.nganh_id=? AND substr(h.ngay,1,7)=? AND h.trang_thai NOT IN ('huy','bao-gia')", tid, ng, th)
      const x = await one(env, "SELECT COUNT(DISTINCT don_id) AS n FROM sx_kho_tp_phieu WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND loai='xuat' AND don_id IS NOT NULL AND substr(ngay,1,7)=?", tid, ng, th)
      add({ k: 'thang', nhan: `Đơn mới ${th1}`, so: r?.n || 0, phu: `Giá trị ${vnd(v?.v || 0)}`, icon: 'xanh' })
      add({ k: 'giao', nhan: `Đơn có giao hàng ${th1}`, so: x?.n || 0, phu: 'Theo phiếu xuất kho thành phẩm', icon: 'lam' })
      const bg = await one(env, "SELECT COUNT(*) AS n, SUM(han_bao_gia IS NOT NULL AND han_bao_gia<?) AS het FROM sx_don_hang WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND trang_thai='bao-gia'", hom, tid, ng)
      add({ k: 'bao-gia', nhan: 'Báo giá đang chờ khách', so: bg?.n || 0, phu: bg?.het ? `${bg.het} báo giá đã hết hiệu lực` : 'Chốt thành đơn khi khách đồng ý', icon: bg?.het ? 'cam' : 'lam', mau: bg?.het ? 'vang' : undefined })
      break
    }
    case 'thanh-pham': {
      if (!ngOk) break
      const r = await one(env, "SELECT COALESCE(SUM(CASE WHEN loai='nhap' THEN COALESCE(kg_can,0) END),0) AS nhap, COALESCE(SUM(CASE WHEN loai='xuat' THEN COALESCE(kg_can,0) END),0) AS xuat, SUM(loai='xuat') AS px FROM sx_kho_tp_phieu WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND substr(ngay,1,7)=?", tid, ng, th)
      add({ k: 'nhap', nhan: `Nhập kho ${th1}`, so: kgT(r?.nhap || 0), phu: 'Từ báo sản lượng / lô nhập', icon: 'lam' })
      add({ k: 'xuat', nhan: `Phiếu xuất giao ${th1}`, so: r?.px || 0, phu: r?.xuat ? `Cân ${kgT(r.xuat)}` : 'Chưa nhập kg cân khi xuất', icon: 'xanh' })
      const cg = await one(env, "SELECT COUNT(*) AS n, COALESCE(SUM(COALESCE(cuoc,0)+COALESCE(nhien_lieu,0)+COALESCE(phi_khac,0)),0) AS t, COALESCE(SUM(kg),0) AS kg FROM sx_chuyen_giao WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND substr(ngay,1,7)=?", tid, ng, th)
      add({ k: 'giao', nhan: `Chi phí giao ${th1}`, so: vnd(cg?.t || 0), phu: `${cg?.n || 0} chuyến${cg?.kg ? ` · ${Math.round(cg.t / cg.kg).toLocaleString('vi-VN')} đ/kg` : ''}`, icon: 'lam' })
      break
    }
    case 'may-moc': {
      if (!ngOk) break
      const r = await one(env, "SELECT COUNT(*) AS n, SUM(trang_thai='chay') AS chay, MIN(CASE WHEN bao_tri_ke IS NOT NULL AND trang_thai<>'thanh-ly' THEN bao_tri_ke END) AS ke FROM sx_may WHERE tenant_id=? AND nganh_id=? AND deleted=0", tid, ng)
      add({ k: 'chay', nhan: 'Máy đang chạy', so: `${r?.chay || 0}/${r?.n || 0}`, phu: 'Theo trạng thái máy', icon: 'xanh' })
      add({ k: 'ke', nhan: 'Lần bảo trì kế tiếp', so: r?.ke ? r.ke.split('-').reverse().join('/') : '—', phu: r?.ke ? 'Máy gần đến hạn nhất' : 'Chưa đặt lịch bảo trì', icon: r?.ke ? 'lam' : 'cam', mau: r?.ke ? undefined : 'vang' })
      break
    }
    case 'chat-luong': {
      if (!ngOk) break
      const r = await one(env, "SELECT COUNT(*) AS n, SUM(ket_qua='khong-dat') AS kd FROM sx_qc WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND substr(ngay,1,7)=?", tid, ng, th)
      add({ k: 'n', nhan: `Lần kiểm ${th1}`, so: r?.n || 0, phu: 'Phiếu QC đã ghi', icon: 'lam' })
      add({ k: 'kd', nhan: 'Không đạt (tháng)', so: r?.kd || 0, phu: 'Cần xử lý / làm lại', icon: r?.kd ? 'do' : 'xanh', mau: r?.kd ? 'do' : 'xanh' })
      const t = await one(env, "SELECT COALESCE(SUM(sl_kiem),0) AS k, COALESCE(SUM(sl_loi),0) AS l FROM sx_qc WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND substr(ngay,1,7)=?", tid, ng, th)
      const tl = t?.k ? Math.round((t.l / t.k) * 1000) / 10 : null
      add({ k: 'tl', nhan: 'Tỷ lệ lỗi khi kiểm (tháng)', so: tl == null ? '—' : tl + '%', phu: tl == null ? 'Chưa nhập SL kiểm' : `${Math.round(t.l).toLocaleString('vi-VN')} lỗi / ${Math.round(t.k).toLocaleString('vi-VN')} kiểm`, icon: tl == null || tl <= 2 ? 'xanh' : tl <= 5 ? 'cam' : 'do', mau: tl == null ? undefined : tl <= 2 ? 'xanh' : tl <= 5 ? 'vang' : 'do' })
      break
    }
    case 'danh-muc-hang': {
      const r = await one(env, "SELECT COUNT(*) AS n, (SELECT COUNT(*) FROM sx_nhom_hang WHERE tenant_id=? AND deleted=0) AS nhom, SUM(COALESCE(gia_ban,0)=0 AND COALESCE(active,1)=1) AS thieu, SUM(active=0) AS ngung FROM sx_san_pham WHERE tenant_id=? AND deleted=0", tid, tid)
      add({ k: 'n', nhan: 'Mã hàng', so: r?.n || 0, phu: `${r?.ngung || 0} mã ngừng bán`, icon: 'lam' })
      add({ k: 'nhom', nhan: 'Nhóm hàng', so: r?.nhom || 0, phu: 'Tự thêm ở mục Nhóm hàng', icon: 'xanh' })
      add({ k: 'thieu', nhan: 'Chưa có giá bán', so: r?.thieu || 0, phu: r?.thieu ? 'Nhập giá để đơn hàng tự lấy giá' : 'Đủ giá bán', icon: r?.thieu ? 'cam' : 'xanh', mau: r?.thieu ? 'vang' : 'xanh' })
      break
    }
    case 'cong-doan': {
      if (!ngOk) break
      const r = await one(env, "SELECT (SELECT COUNT(*) FROM sx_quy_cach WHERE tenant_id=?1 AND nganh_id=?2 AND deleted=0) AS qc, (SELECT COUNT(*) FROM sx_dinh_muc WHERE tenant_id=?1 AND nganh_id=?2 AND deleted=0) AS dm, (SELECT COUNT(*) FROM sx_cong_doan WHERE tenant_id=?1 AND nganh_id=?2 AND deleted=0 AND COALESCE(active,1)=1) AS cd, (SELECT COUNT(*) FROM sx_quy_cach q WHERE q.tenant_id=?1 AND q.nganh_id=?2 AND q.deleted=0 AND NOT EXISTS (SELECT 1 FROM sx_dinh_muc d WHERE d.tenant_id=?1 AND d.quy_cach_id=q.id AND d.deleted=0)) AS thieu", tid, ng)
      add({ k: 'qc', nhan: 'Quy cách', so: r?.qc || 0, phu: `${r?.dm || 0} dòng định mức`, icon: 'lam' })
      add({ k: 'cd', nhan: 'Công đoạn đang dùng', so: r?.cd || 0, phu: 'Thứ tự quy trình', icon: 'xanh' })
      add({ k: 'thieu', nhan: 'Quy cách chưa có định mức', so: r?.thieu || 0, phu: r?.thieu ? 'Báo sản lượng sẽ không trừ dây' : 'Đủ định mức', icon: r?.thieu ? 'cam' : 'xanh', mau: r?.thieu ? 'vang' : 'xanh' })
      break
    }
  }
  return out.slice(0, 4)
}
