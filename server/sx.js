// API nghiệp vụ sản xuất (đợt 1, mức khung). Quy tắc dùng chung: ../shared/sx-logic.js
//   GET/POST /api/sx/<bảng>, GET/PATCH/DELETE /api/sx/<bảng>/<id>   (CRUD, xoá mềm)
//   POST /api/sx/kho-day          phiếu nhập/xuất/điều chỉnh dây → cập nhật tồn + giá BQ di động của mã dây
//   POST /api/sx/san-luong        báo sản lượng ca → tự tách tiêu hao theo định mức (kho công ty hoặc sổ gia công của khách)
//   GET  /api/sx/ton-day[?gop=loai-ma]   GET /api/sx/so-gc?khach=<id>   GET /api/sx/chenh-lech?thang=YYYY-MM
//   GET  /api/sx/xuat-hoa-don?tu=&den=   CSV phiếu xuất thành phẩm để đẩy sang phần mềm hoá đơn
// tenant_id luôn lấy từ phiên. Chỉ prepared statement; tên bảng/cột lấy từ danh sách trắng bên dưới.
import { binhQuanDiDong, tieuHao, gopTheoLoaiMa, soGiaCong, chenhLechCuoiThang, saleChoDonMoi, duocSuaSaleDon } from '../shared/sx-logic.js'
import { nganhOf, MAC_DINH } from '../shared/nganh/index.js'

const MGR = ['owner', 'manager'], OPS = ['owner', 'manager', 'dispatcher'], KHO = ['owner', 'manager', 'accountant'], KT = ['owner', 'accountant'], TC = ['owner', 'manager', 'accountant']
// ng: bảng tách theo ngành (cột nganh_id). r: vai trò được đọc (mặc định: mọi vai trò quản trị).
const T = {
  'ma-day': { t: 'sx_ma_day', ng: 1, req: ['ma'], w: KHO, cols: { ma: 's', ten: 's', duong_kinh_mm: 'n', loai_ma: 's', nhom: 's', ton_toi_thieu_kg: 'n', dvt: 's', thuoc_tinh: 'j' }, order: 'ma' },
  'quy-cach': { t: 'sx_quy_cach', ng: 1, req: ['ma', 'ten'], w: MGR, cols: { ma: 's', ten: 's', nhom: 's', dai_m: 'n', rong_m: 'n', cao_m: 'n', mat_luoi: 's', d_luoi_mm: 'n', d_vien_mm: 'n', d_buoc_mm: 'n', loai_ma: 's', ghi_chu: 's', thuoc_tinh: 'j' }, order: 'ma' },
  'san-pham': { t: 'sx_san_pham', ng: 1, req: ['ma', 'ten', 'nhom'], w: MGR, cols: { ma: 's', ten: 's', nhom: 's', dvt: 's', kg_dv: 'n', quy_cach_id: 's', gia_ban: 'i', active: 'i' }, order: 'ma' },
  'dinh-muc': { t: 'sx_dinh_muc', ng: 1, req: ['quy_cach_id', 'vai_tro', 'ma_day_id', 'kg_dv'], w: MGR, cols: { quy_cach_id: 's', vai_tro: 's', ma_day_id: 's', kg_dv: 'n', hao_hut_pct: 'n' }, order: 'quy_cach_id', enums: { vai_tro: ['luoi', 'vien', 'buoc', 'khung', 'khac'] } },
  'dinh-muc-cp': { t: 'sx_dinh_muc_cp', req: ['tu_thang'], w: KT, cols: { tu_thang: 'm', nhom_sp: 's', luong_dkg: 'i', dien_dkg: 'i' }, order: 'tu_thang DESC' },
  'cong-doan': { t: 'sx_cong_doan', ng: 1, req: ['ma', 'ten'], w: MGR, cols: { ma: 's', ten: 's', thu_tu: 'i', nhom_sp: 's', may_mac_dinh: 's', don_vi: 's', nang_suat_gio: 'n', active: 'i', tru_kho: 'i' }, order: 'thu_tu, ma' },
  khach: { t: 'sx_khach', req: ['ma', 'ten'], w: ['owner', 'manager', 'accountant'], cols: { ma: 's', ten: 's', mst: 's', dia_chi: 's', dien_thoai: 's', sale_id: 's' }, order: 'ma' },
  'don-hang': { t: 'sx_don_hang', ng: 1, req: ['so', 'ngay', 'khach_id'], w: ['owner', 'manager', 'accountant'], cols: { so: 's', ngay: 'd', khach_id: 's', sale_id: 's', loai: 's', trang_thai: 's', ghi_chu: 's' }, order: 'ngay DESC, so DESC', enums: { loai: ['ban', 'gia-cong'] } },
  'don-hang-dong': { t: 'sx_don_hang_dong', req: ['don_id', 'san_pham_id', 'so_luong'], w: ['owner', 'manager', 'accountant'], cols: { don_id: 's', san_pham_id: 's', so_luong: 'n', dvt: 's', don_gia: 'i', kg: 'n' }, order: 'don_id' },
  lenh: { t: 'sx_lenh', ng: 1, req: ['so', 'so_luong'], w: OPS, cols: { so: 's', don_id: 's', san_pham_id: 's', quy_cach_id: 's', so_luong: 'n', dvt: 's', ngay_bat_dau: 'd', han_hoan_thanh: 'd', gia_cong: 'i', khach_gc_id: 's', trang_thai: 's', uu_tien: 's', ghi_chu: 's' }, order: 'updated_at DESC', enums: { trang_thai: ['moi', 'da-duyet', 'dang-sx', 'tam-dung', 'hoan-thanh', 'huy'], uu_tien: ['thuong', 'cao', 'khan'] } },
  'kho-tp': { t: 'sx_kho_tp_phieu', ng: 1, req: ['so', 'ngay', 'loai', 'san_pham_id', 'so_luong'], w: KHO, cols: { so: 's', ngay: 'd', loai: 's', san_pham_id: 's', so_luong: 'n', kg_can: 'n', don_gia: 'i', don_id: 's', lenh_id: 's', khach_id: 's', xe: 's', nguoi_nhan: 's', ghi_chu: 's' }, order: 'ngay DESC, so DESC', enums: { loai: ['nhap', 'xuat', 'tra-gc'] } },
  'gc-so': { t: 'sx_gc_so', ng: 1, req: ['khach_id', 'ma_day_id', 'ngay', 'loai', 'kg'], w: KHO, cols: { khach_id: 's', ma_day_id: 's', ngay: 'd', loai: 's', kg: 'n', lenh_id: 's', so_phieu: 's', ghi_chu: 's' }, order: 'ngay DESC', enums: { loai: ['nhan', 'tra'] } }, // 'dung' chỉ sinh từ báo sản lượng
  'chi-phi-thang': { t: 'sx_chi_phi_thang', req: ['thang'], w: KT, cols: { thang: 'm', luong: 'i', dien: 'i', khac: 'i', da_chot: 'i' }, order: 'thang DESC' },
  may: { t: 'sx_may', ng: 1, req: ['ma', 'ten'], w: MGR, cols: { ma: 's', ten: 's', cong_doan_id: 's', trang_thai: 's', bao_tri_ke: 'd', ghi_chu: 's' }, order: 'ma' },
  qc: { t: 'sx_qc', ng: 1, req: ['ngay', 'ket_qua'], w: OPS, cols: { lenh_id: 's', ngay: 'd', chi_tieu: 's', ket_qua: 's', sl_kiem: 'n', sl_loi: 'n', ghi_chu: 's' }, order: 'ngay DESC', enums: { ket_qua: ['dat', 'khong-dat'] } },
  'kho-day': { t: 'sx_kho_day_phieu', ng: 1, ro: true, order: 'ngay DESC, updated_at DESC' },
  'san-luong': { t: 'sx_san_luong', ng: 1, ro: true, order: 'ngay DESC, updated_at DESC' },
  ncc: { t: 'sx_ncc', req: ['ma', 'ten'], w: KHO, cols: { ma: 's', ten: 's', mst: 's', dia_chi: 's', dien_thoai: 's', ghi_chu: 's' }, order: 'ma' },
  quy: { t: 'sx_quy', req: ['ma', 'ten'], w: KT, r: TC, cols: { ma: 's', ten: 's', so_du_dau: 'i', ngay_dau: 'd' }, order: 'ma' },
  'thu-chi': { t: 'sx_thu_chi', ro: true, r: TC, order: 'ngay DESC, updated_at DESC' },   // ghi qua POST /sx/thu-chi (kiểm tra hạng mục + đối tượng)
}
const HANG_MUC = { thu: ['thu-khach', 'thu-khac'], chi: ['chi-ncc', 'chi-vat-tu', 'chi-luong', 'chi-ung', 'chi-dien', 'chi-khac'] }
const rid = () => 'sx' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

function clean(def, body, partial) {
  const out = {}
  for (const [k, ty] of Object.entries(def.cols)) {
    if (!(k in body)) continue
    let v = body[k]
    if (v === null || v === '') { out[k] = null; continue }
    if (ty === 'n' || ty === 'i') { v = Number(v); if (!Number.isFinite(v)) return { err: `Trường ${k} phải là số` }; if (ty === 'i') v = Math.round(v) }
    else if (ty === 'd') { v = String(v); if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return { err: `Trường ${k} phải là ngày YYYY-MM-DD` } }
    else if (ty === 'j') { v = typeof v === 'string' ? v : JSON.stringify(v); try { JSON.parse(v) } catch { return { err: `Trường ${k} phải là JSON` } } if (v.length > 2000) return { err: `Trường ${k} quá dài` } }
    else if (ty === 'm') { v = String(v); if (!/^\d{4}-\d{2}$/.test(v)) return { err: `Trường ${k} phải là tháng YYYY-MM` } }
    else v = String(v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 500)
    if (def.enums?.[k] && !def.enums[k].includes(v)) return { err: `Giá trị ${k} không hợp lệ` }
    out[k] = v
  }
  if (!partial) for (const k of def.req) if (out[k] == null) return { err: `Thiếu trường ${k}` }
  return { out }
}
const one = (env, sql, ...a) => env.DB.prepare(sql).bind(...a).first()
const all = async (env, sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results

export async function sxRoute(req, env, me, m, [name, id], body, J, E) {
  const tid = me.tenant_id, now = Date.now(), url = new URL(req.url)
  // Công nhân không dùng API quản trị (app nhân viên có đường riêng ở đợt sau).
  if (me.role === 'driver') return E(req, 'Bạn không có quyền', 403)
  // Ngành/xưởng: header x-nganh hoặc ?nganh=, mặc định gói đầu tiên. Dữ liệu sản xuất lọc theo ngành.
  const ng = String(req.headers.get('x-nganh') || url.searchParams.get('nganh') || MAC_DINH), goi = nganhOf(ng)
  if (!goi) return E(req, 'Ngành không hợp lệ')
  const NG = (def) => (def && def.ng ? ' AND nganh_id=?' : ''), ngA = (def) => (def && def.ng ? [ng] : [])
  const ctx = { tid, now, ng, me }
  // ---- báo cáo / tính toán ----
  if (m === 'GET' && name === 'ton-day') {
    const rows = await all(env, 'SELECT id, ma, ten, dvt, duong_kinh_mm, loai_ma, ton_kg, gia_bq, ton_toi_thieu_kg FROM sx_ma_day WHERE tenant_id=? AND nganh_id=? AND deleted=0 ORDER BY ma', tid, ng)
    const items = rows.map((r) => ({ ...r, ma_day: r.ma, gia_tri: Math.round(r.ton_kg * r.gia_bq), duoi_muc: r.ton_kg < r.ton_toi_thieu_kg }))
    return J(req, url.searchParams.get('gop') === 'loai-ma' ? { items: gopTheoLoaiMa(items) } : { items })
  }
  if (m === 'GET' && name === 'so-gc') {
    const k = url.searchParams.get('khach'); if (!k) return E(req, 'Thiếu khách')
    const rows = await all(env, 'SELECT g.loai, g.kg, d.ma AS ma_day FROM sx_gc_so g JOIN sx_ma_day d ON d.id=g.ma_day_id WHERE g.tenant_id=? AND g.khach_id=? AND g.deleted=0', tid, k)
    return J(req, { items: soGiaCong(rows) })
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
    if (!KHO.includes(me.role)) return E(req, 'Bạn không có quyền lập phiếu kho', 403)
    const loai = body.loai, kg = Number(body.kg), gia = body.don_gia == null ? null : Math.round(Number(body.don_gia))
    if (!['nhap', 'xuat', 'dieu-chinh'].includes(loai) || !Number.isFinite(kg) || (loai !== 'dieu-chinh' && kg <= 0)) return E(req, 'Loại phiếu / số kg không hợp lệ')
    if (loai === 'nhap' && !(gia > 0)) return E(req, 'Phiếu nhập cần đơn giá')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.ngay || ''))) return E(req, 'Ngày dạng YYYY-MM-DD')
    if (body.ncc_id && !(await one(env, 'SELECT 1 FROM sx_ncc WHERE tenant_id=? AND id=? AND deleted=0', tid, String(body.ncc_id)))) return E(req, 'Không tìm thấy nhà cung cấp', 404)
    const r = await ghiKhoDay(env, me, { ...body, loai, kg, don_gia: gia, ncc_id: loai === 'nhap' ? body.ncc_id || null : null, nganh_id: ng }, 'tay')
    return r.err ? E(req, r.err, r.status || 400) : J(req, { item: r.item }, 201)
  }
  // ---- báo sản lượng: tự tách tiêu hao theo định mức ----
  if (m === 'POST' && name === 'san-luong' && !id) {
    if (!OPS.includes(me.role)) return E(req, 'Bạn không có quyền báo sản lượng', 403)
    const lenh = await one(env, 'SELECT * FROM sx_lenh WHERE tenant_id=? AND id=? AND deleted=0', tid, String(body.lenh_id || ''))
    if (!lenh) return E(req, 'Không tìm thấy lệnh sản xuất', 404)
    const sl = Number(body.sl_dat) || 0, ngay = String(body.ngay || '')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay) || sl < 0) return E(req, 'Ngày / số lượng không hợp lệ')
    const cdId = str(body.cong_doan_id, 60) || null
    const cd = cdId ? await one(env, 'SELECT * FROM sx_cong_doan WHERE tenant_id=? AND id=? AND deleted=0', tid, cdId) : null
    if (cdId && !cd) return E(req, 'Không tìm thấy công đoạn', 404)
    const tinh = !cd || !!cd.tru_kho   // chỉ công đoạn "trừ kho" (hoặc báo tổng) mới tách tiêu hao + nhập thành phẩm
    const dmRows = tinh && lenh.quy_cach_id ? await all(env, 'SELECT dm.vai_tro, dm.kg_dv, dm.hao_hut_pct, dm.ma_day_id, d.ma AS ma_day FROM sx_dinh_muc dm JOIN sx_ma_day d ON d.id=dm.ma_day_id WHERE dm.tenant_id=? AND dm.quy_cach_id=? AND dm.deleted=0', tid, lenh.quy_cach_id) : []
    const th = tieuHao(dmRows, sl), idOf = Object.fromEntries(dmRows.map((d) => [d.ma_day, d.ma_day_id]))
    const slId = rid(); let giaVon = 0; const tieu = []
    for (const x of th) {
      if (lenh.gia_cong) {
        await env.DB.prepare("INSERT INTO sx_gc_so(id,tenant_id,khach_id,ma_day_id,ngay,loai,kg,lenh_id,so_phieu,nguoi_lap,updated_at) VALUES(?,?,?,?,?,'dung',?,?,?,?,?)").bind(rid(), tid, lenh.khach_gc_id, idOf[x.ma_day], ngay, x.kg, lenh.id, 'SL:' + slId, me.id, now).run()
        tieu.push({ ...x, so: 'gia-cong' })
      } else {
        const r = await ghiKhoDay(env, me, { so: `XSX-${lenh.so}-${slId.slice(-4)}`, ngay, loai: 'xuat', ma_day_id: idOf[x.ma_day], kg: x.kg, ghi_chu: `${x.vai_tro} – lệnh ${lenh.so}`, nganh_id: lenh.nganh_id }, 'san-luong:' + slId)
        if (r.err) return E(req, r.err, r.status || 400)
        giaVon += r.item.tri_gia; tieu.push({ ...x, tri_gia: r.item.tri_gia })
      }
    }
    const kgTp = body.kg_can != null && body.kg_can !== '' ? Number(body.kg_can) : (tinh ? th.reduce((a, x) => a + x.kg, 0) : null)
    const dm = await one(env, 'SELECT luong_dkg, dien_dkg FROM sx_dinh_muc_cp WHERE tenant_id=? AND tu_thang<=? AND deleted=0 ORDER BY tu_thang DESC LIMIT 1', tid, ngay.slice(0, 7))
    if (tinh && !lenh.gia_cong && dm) giaVon += Math.round((kgTp || 0) * (dm.luong_dkg + dm.dien_dkg))
    await env.DB.prepare('INSERT INTO sx_san_luong(id,tenant_id,lenh_id,ngay,ca,cong_doan_id,sl_dat,sl_loi,kg_can,truong_ca,gia_von_dm,ghi_chu,nganh_id,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(slId, tid, lenh.id, ngay, str(body.ca, 20), cdId, sl, Number(body.sl_loi) || 0, kgTp, me.id, tinh ? giaVon : 0, str(body.ghi_chu, 300), lenh.nganh_id, now).run()
    // Thành phẩm: tự lập phiếu nhập kho TP khi lệnh có sản phẩm (lệnh gia công cũng nhập để trả khách).
    let tp = null
    if (tinh && lenh.san_pham_id && sl > 0) {
      const tpId = rid()
      await env.DB.prepare("INSERT INTO sx_kho_tp_phieu(id,tenant_id,so,ngay,loai,san_pham_id,so_luong,kg_can,lenh_id,khach_id,san_luong_id,nguoi_lap,nganh_id,updated_at) VALUES(?,?,?,?,'nhap',?,?,?,?,?,?,?,?,?)")
        .bind(tpId, tid, `NTP-${lenh.so}-${slId.slice(-4)}`, ngay, lenh.san_pham_id, sl, kgTp, lenh.id, lenh.gia_cong ? lenh.khach_gc_id : null, slId, me.id, lenh.nganh_id, now).run()
      tp = await one(env, 'SELECT * FROM sx_kho_tp_phieu WHERE id=?', tpId)
    }
    if (lenh.trang_thai === 'moi' || lenh.trang_thai === 'da-duyet') await env.DB.prepare("UPDATE sx_lenh SET trang_thai='dang-sx', updated_at=? WHERE id=?").bind(now, lenh.id).run()
    return J(req, { item: await one(env, 'SELECT * FROM sx_san_luong WHERE id=?', slId), tieu_hao: tieu, nhap_tp: tp }, 201)
  }
  // ---- sổ thu chi ----
  if (m === 'POST' && name === 'thu-chi' && !id) {
    if (!TC.includes(me.role)) return E(req, 'Bạn không có quyền lập phiếu thu chi', 403)
    const r = await ghiThuChi(env, ctx, body)
    return r.err ? E(req, r.err, r.status || 400) : J(req, { item: r.item }, 201)
  }
  if (m === 'GET' && name === 'so-quy') {
    if (!TC.includes(me.role)) return E(req, 'Bạn không có quyền xem sổ quỹ', 403)
    const tu = url.searchParams.get('tu') || '0000-01-01', den = url.searchParams.get('den') || '9999-12-31'
    const quy = await all(env, 'SELECT * FROM sx_quy WHERE tenant_id=? AND deleted=0 ORDER BY ma', tid)
    const tong = await all(env, "SELECT quy_id, SUM(CASE WHEN loai='thu' AND ngay<? THEN so_tien ELSE 0 END) AS thu_truoc, SUM(CASE WHEN loai='chi' AND ngay<? THEN so_tien ELSE 0 END) AS chi_truoc, SUM(CASE WHEN loai='thu' AND ngay BETWEEN ? AND ? THEN so_tien ELSE 0 END) AS thu, SUM(CASE WHEN loai='chi' AND ngay BETWEEN ? AND ? THEN so_tien ELSE 0 END) AS chi FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 GROUP BY quy_id", tu, tu, tu, den, tu, den, tid)
    const by = Object.fromEntries(tong.map((x) => [x.quy_id, x]))
    const items = quy.map((q) => { const t = by[q.id] || {}; const dau = q.so_du_dau + (t.thu_truoc || 0) - (t.chi_truoc || 0); return { ...q, dau_ky: dau, thu: t.thu || 0, chi: t.chi || 0, cuoi_ky: dau + (t.thu || 0) - (t.chi || 0) } })
    const dong = await all(env, 'SELECT * FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND ngay BETWEEN ? AND ? ORDER BY ngay DESC, updated_at DESC LIMIT 2000', tid, tu, den)
    return J(req, { items, dong })
  }
  // ---- công nợ: khách (phiếu xuất TP − phiếu thu) / NCC (phiếu nhập dây − phiếu chi NCC) ----
  if (m === 'GET' && name === 'cong-no') {
    if (!TC.includes(me.role)) return E(req, 'Bạn không có quyền xem công nợ', 403)
    const loai = url.searchParams.get('loai') === 'ncc' ? 'ncc' : 'khach', one1 = url.searchParams.get('id')
    const dong = await congNoDong(env, tid, loai, one1)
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

  const def = T[name]
  if (!def) return E(req, 'Không tìm thấy', 404)
  if (m === 'GET') {
    if (def.r && !def.r.includes(me.role)) return E(req, 'Bạn không có quyền xem mục này', 403)
    if (id) { const r = await one(env, `SELECT * FROM ${def.t} WHERE tenant_id=? AND id=? AND deleted=0`, tid, id); return r ? J(req, { item: r }) : E(req, 'Không tìm thấy', 404) }
    return J(req, { items: await all(env, `SELECT * FROM ${def.t} WHERE tenant_id=? AND deleted=0${NG(def)} ORDER BY ${def.order} LIMIT 2000`, tid, ...ngA(def)) })
  }
  if (def.ro) return E(req, 'Mục này chỉ ghi qua nghiệp vụ riêng', 405)
  if (!def.w.includes(me.role)) return E(req, 'Bạn không có quyền thao tác mục này', 403)
  if (m === 'POST' && !id) {
    const { out, err } = clean(def, body, false); if (err) return E(req, err)
    if (name === 'san-pham') { const e = goi.kiemTraSanPham?.(out); if (e) return E(req, e) }   // quy tắc mã riêng ngành (vd LH-4.0-100x100-ĐP)
    if (name === 'ma-day') { const e = goi.kiemTraVatTu?.(out, true); if (e) return E(req, e) }
    if (name === 'kho-tp' && out.loai === 'xuat' && out.don_id) {   // phiếu xuất giao khách: lấy khách + đơn giá từ đơn → công nợ
      const dh = await one(env, 'SELECT khach_id FROM sx_don_hang WHERE tenant_id=? AND id=? AND deleted=0', tid, out.don_id); if (!dh) return E(req, 'Không tìm thấy đơn hàng', 404)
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
    const nid = rid(), keys = Object.keys(out)
    try { await env.DB.prepare(`INSERT INTO ${def.t}(id,tenant_id,${keys.join(',')},updated_at) VALUES(?,?,${keys.map(() => '?').join(',')},?)`).bind(nid, tid, ...keys.map((k) => out[k]), now).run() }
    catch (e) { if (/UNIQUE/i.test(String(e && e.message))) return E(req, 'Mã / số chứng từ đã tồn tại', 409); throw e }
    return J(req, { item: await one(env, `SELECT * FROM ${def.t} WHERE id=?`, nid) }, 201)
  }
  if (m === 'PATCH' && id) {
    const { out, err } = clean(def, body, true); if (err) return E(req, err)
    const cur = await one(env, `SELECT * FROM ${def.t} WHERE tenant_id=? AND id=? AND deleted=0`, tid, id); if (!cur) return E(req, 'Không tìm thấy', 404)
    if (name === 'don-hang' && 'sale_id' in out && out.sale_id !== cur.sale_id) {
      if (!duocSuaSaleDon(me.role)) return E(req, 'Chỉ giám đốc hoặc kế toán được sửa sale của đơn', 403)
      await env.DB.prepare('INSERT INTO sx_sua_sale_ls(id,tenant_id,don_id,sale_cu,sale_moi,nguoi_sua,ly_do,at) VALUES(?,?,?,?,?,?,?,?)').bind(rid(), tid, id, cur.sale_id, out.sale_id, me.id, str(body.ly_do, 200), now).run()
    }
    if (name === 'khach' && 'sale_id' in out && out.sale_id !== cur.sale_id) // đổi sale phụ trách: đơn cũ giữ nguyên sale cũ
      await env.DB.prepare('INSERT INTO sx_khach_sale_ls(id,tenant_id,khach_id,sale_cu,sale_moi,nguoi_doi,at) VALUES(?,?,?,?,?,?,?)').bind(rid(), tid, id, cur.sale_id, out.sale_id, me.id, now).run()
    if (name === 'chi-phi-thang' && cur.da_chot && me.role !== 'owner') return E(req, 'Tháng đã chốt – chỉ giám đốc mở lại', 403)
    const keys = Object.keys(out); if (!keys.length) return E(req, 'Không có gì để sửa')
    await env.DB.prepare(`UPDATE ${def.t} SET ${keys.map((k) => k + '=?').join(',')}, updated_at=? WHERE tenant_id=? AND id=?`).bind(...keys.map((k) => out[k]), now, tid, id).run()
    return J(req, { item: await one(env, `SELECT * FROM ${def.t} WHERE id=?`, id) })
  }
  if (m === 'DELETE' && id) {
    const r = await env.DB.prepare(`UPDATE ${def.t} SET deleted=1, updated_at=? WHERE tenant_id=? AND id=? AND deleted=0`).bind(now, tid, id).run()
    return r.meta.changes ? J(req, { ok: true }) : E(req, 'Không tìm thấy', 404)
  }
  return E(req, 'Không hỗ trợ', 405)
}

// Ghi 1 phiếu kho dây + cập nhật tồn/giá BQ của mã dây. Phiếu ghi lùi ngày: BQ tính theo thứ tự ghi (đợt 2: tính lại theo ngày).
async function ghiKhoDay(env, me, p, nguon) {
  const tid = me.tenant_id, now = Date.now()
  const d = await one(env, 'SELECT * FROM sx_ma_day WHERE tenant_id=? AND id=? AND deleted=0', tid, String(p.ma_day_id || ''))
  if (!d) return { err: 'Không tìm thấy mã dây', status: 404 }
  const r = binhQuanDiDong([{ loai: p.loai, kg: p.kg, don_gia: p.don_gia }], { ton_kg: d.ton_kg, gia_bq: d.gia_bq })
  const row = r.dong[0], nid = rid()
  await env.DB.batch([
    env.DB.prepare('INSERT INTO sx_kho_day_phieu(id,tenant_id,so,ngay,loai,ma_day_id,kg,don_gia,tri_gia,gia_bq_sau,ton_sau,nguon,doi_tac,ghi_chu,nguoi_lap,ncc_id,nganh_id,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(nid, tid, str(p.so, 40) || 'PK-' + nid.slice(-6), p.ngay, p.loai, d.id, p.kg, p.don_gia ?? null, row.tri_gia, r.gia_bq, r.ton_kg, nguon, str(p.doi_tac, 120), str(p.ghi_chu, 300), me.id, p.ncc_id || null, p.nganh_id || d.nganh_id, now),
    env.DB.prepare('UPDATE sx_ma_day SET ton_kg=?, gia_bq=?, updated_at=? WHERE id=?').bind(r.ton_kg, r.gia_bq, now, d.id),
  ])
  return { item: await one(env, 'SELECT * FROM sx_kho_day_phieu WHERE id=?', nid), am: r.am }
}
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n)

// Phiếu thu / chi: kiểm tra hạng mục khớp loại, đối tượng thuộc công ty, quỹ tồn tại. Thu khách trừ công nợ khách; chi NCC trừ công nợ NCC.
async function ghiThuChi(env, ctx, b) {
  const { tid, now, me } = ctx
  const loai = b.loai, hm = b.hang_muc, tien = Math.round(Number(b.so_tien))
  if (!HANG_MUC[loai] || !HANG_MUC[loai].includes(hm)) return { err: 'Loại phiếu / hạng mục không hợp lệ' }
  if (!(tien > 0)) return { err: 'Số tiền phải lớn hơn 0' }
  const ngay = String(b.ngay || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return { err: 'Ngày dạng YYYY-MM-DD' }
  if (!(await one(env, 'SELECT 1 FROM sx_quy WHERE tenant_id=? AND id=? AND deleted=0', tid, String(b.quy_id || '')))) return { err: 'Chọn quỹ', status: 400 }
  const chk = async (tb, v) => !v || !!(await one(env, `SELECT 1 FROM ${tb} WHERE tenant_id=? AND id=? AND deleted=0`, tid, String(v)))
  if (hm === 'thu-khach' && !b.khach_id) return { err: 'Phiếu thu khách cần chọn khách' }
  if (hm === 'chi-ncc' && !b.ncc_id) return { err: 'Phiếu chi NCC cần chọn nhà cung cấp' }
  if (!(await chk('sx_khach', b.khach_id)) || !(await chk('sx_ncc', b.ncc_id)) || !(await chk('sx_don_hang', b.don_id))) return { err: 'Không tìm thấy khách / NCC / đơn', status: 404 }
  const th = b.thang ? String(b.thang) : null; if (th && !/^\d{4}-\d{2}$/.test(th)) return { err: 'Tháng dạng YYYY-MM' }
  const nid = rid(), so = str(b.so, 40) || `${loai === 'thu' ? 'PT' : 'PC'}-${ngay.slice(2, 4)}${ngay.slice(5, 7)}${ngay.slice(8, 10)}-${nid.slice(-4).toUpperCase()}`
  try {
    await env.DB.prepare('INSERT INTO sx_thu_chi(id,tenant_id,so,ngay,loai,quy_id,so_tien,hang_muc,khach_id,ncc_id,nhan_vien_id,don_id,thang,noi_dung,nguoi_lap,nganh_id,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(nid, tid, so, ngay, loai, String(b.quy_id), tien, hm, b.khach_id || null, b.ncc_id || null, str(b.nhan_vien_id, 60) || null, b.don_id || null, th, str(b.noi_dung, 300), me.id, b.nganh_id === null ? null : ctx.ng, now).run()
  } catch (e) { if (/UNIQUE/i.test(String(e && e.message))) return { err: 'Số phiếu đã tồn tại', status: 409 }; throw e }
  return { item: await one(env, 'SELECT * FROM sx_thu_chi WHERE id=?', nid) }
}
// Dòng sổ công nợ: ps = phát sinh (xuất hàng / nhập hàng), tt = thanh toán (thu khách / chi NCC).
async function congNoDong(env, tid, loai, id) {
  const f = id ? ' AND x=?' : '', a = id ? [id] : []
  const ps = loai === 'ncc'
    ? await all(env, `SELECT * FROM (SELECT p.ncc_id AS x, p.ngay, p.so, 'Nhập ' || d.ma || ' ' || p.kg || ' kg' AS dien_giai, p.tri_gia AS so_tien FROM sx_kho_day_phieu p JOIN sx_ma_day d ON d.id=p.ma_day_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai='nhap' AND p.ncc_id IS NOT NULL) WHERE 1=1${f}`, tid, ...a)
    : await all(env, `SELECT * FROM (SELECT p.khach_id AS x, p.ngay, p.so, 'Xuất ' || sp.ma || ' × ' || p.so_luong AS dien_giai, CAST(ROUND(p.so_luong * COALESCE(p.don_gia,0)) AS INTEGER) AS so_tien FROM sx_kho_tp_phieu p JOIN sx_san_pham sp ON sp.id=p.san_pham_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai='xuat' AND p.khach_id IS NOT NULL) WHERE 1=1${f}`, tid, ...a)
  const tt = await all(env, `SELECT * FROM (SELECT ${loai === 'ncc' ? 'ncc_id' : 'khach_id'} AS x, ngay, so, COALESCE(noi_dung, hang_muc) AS dien_giai, so_tien FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND hang_muc=?) WHERE x IS NOT NULL${f}`, tid, loai === 'ncc' ? 'chi-ncc' : 'thu-khach', ...a)
  return [...ps.map((r) => ({ ...r, doi_tac_id: r.x, kieu: 'ps' })), ...tt.map((r) => ({ ...r, doi_tac_id: r.x, kieu: 'tt' }))].sort((p, q) => (p.ngay < q.ngay ? -1 : p.ngay > q.ngay ? 1 : 0))
}
