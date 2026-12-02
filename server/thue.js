// THUẾ & HOÁ ĐƠN (tầng chung). Hoá đơn vào (mua) / ra (bán) gắn phiếu sẵn có (kho-tp, kho-day, thu-chi, nk-lo), nhập XML hoá đơn điện tử,
// QR (giao diện đọc rồi gửi trường đã đoán), VAT tạm tính kỳ = ra − vào, xuất file cho MISA / Fast. KHÔNG nộp thuế, KHÔNG OCR.
//   GET  /sx/hoa-don?loai=&tu=&den=        danh sách (+ số phiếu đã gắn)      GET /sx/hoa-don/<id>   chi tiết + dòng + phiếu + gợi ý phiếu
//   POST /sx/hoa-don/doc-xml {xml}          đọc thử (không lưu): đoán ra/vào theo MST công ty, khớp đối tác, báo trùng
//   POST /sx/hoa-don {…, dong?, theo_suat?} lưu (tay / xml / qr)            PATCH / DELETE /sx/hoa-don/<id>
//   POST /sx/hoa-don/<id>/gan {loai_phieu, phieu_id}    DELETE /sx/hoa-don/<id>/gan?lk=<id liên kết>
//   GET  /sx/vat?ky=YYYY-MM|YYYY-Qn         VAT tạm tính      GET /sx/xuat-ke-toan?tu=&den=&loai=&mau=misa|fast|day-du   CSV
import { coQuyen, coDacBiet } from '../shared/quyen.js'
import { docXmlHoaDon, tinhVat, MAU_KE_TOAN, dongKeToan, SUAT, tyLeThue } from '../shared/hoa-don.js'
import { rid, one, all, str } from './db.js'
import { nhatKy } from './audit.js'
import { gioVN, docCauHinh } from './nhan-su.js'
import { soDaKhoa } from './khoa-so.js'

export const T_HD = {
  'hoa-don': { t: 'sx_hoa_don', ro: true, order: 'ngay DESC, so DESC' },   // ghi qua POST /sx/hoa-don (kiểm trùng, dòng, đối tác)
}
const LOAI_PHIEU = ['kho-tp', 'kho-day', 'thu-chi', 'nk-lo']
const TRANG_THAI = ['hop-le', 'huy', 'thay-the', 'dieu-chinh']
const ngayOk = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))
const mstChuan = (s) => String(s || '').replace(/[^\d-]/g, '').slice(0, 14)
const nguyen = (v) => { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? Math.round(n) : null }
const congNgay = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10)
const qs = (a) => a.map(() => '?').join(',')
const pvSql = (pv, cot = 'nganh_id') => (pv ? [` AND ${cot} IN (${qs(pv)})`, pv] : ['', []])

/** MST công ty: hồ sơ công ty (tenants.mst) → cấu hình hoá đơn điện tử. */
export async function mstCongTy(env, tid) {
  const t = await one(env, 'SELECT mst FROM tenants WHERE id=?', tid)
  return mstChuan(t?.mst) || mstChuan((await docCauHinh(env, tid))['hoa-don'].mst)
}
const kyRange = (ky) => {
  let m = /^(\d{4})-(\d{2})$/.exec(ky || ''); if (m && +m[2] >= 1 && +m[2] <= 12) { const den = new Date(Date.UTC(+m[1], +m[2], 0)).toISOString().slice(0, 10); return [`${ky}-01`, den] }
  m = /^(\d{4})-Q([1-4])$/i.exec(ky || ''); if (m) { const q = +m[2], tu = `${m[1]}-${String(q * 3 - 2).padStart(2, '0')}-01`, den = new Date(Date.UTC(+m[1], q * 3, 0)).toISOString().slice(0, 10); return [tu, den] }
  return null
}
/** Đối tác theo MST: ra → khách (MST người mua), vào → NCC (MST người bán). */
async function khopDoiTac(env, tid, loai, mst) {
  if (!mst) return null
  const t = loai === 'ra' ? 'sx_khach' : 'sx_ncc'
  return one(env, `SELECT id, ma, ten FROM ${t} WHERE tenant_id=? AND deleted=0 AND REPLACE(REPLACE(COALESCE(mst,''),' ',''),'.','')=? LIMIT 1`, tid, mst)
}
async function timTrung(env, tid, h, boId) {
  return one(env, `SELECT id, so, ngay FROM sx_hoa_don WHERE tenant_id=? AND deleted=0 AND loai=? AND so=? AND COALESCE(ky_hieu,'')=? AND COALESCE(mst_ban,'')=?${boId ? ' AND id<>?' : ''}`, tid, h.loai, h.so, h.ky_hieu || '', h.mst_ban || '', ...(boId ? [boId] : []))
}
/** Chuẩn hoá đầu vào → { h, dong } hoặc { err }. */
function lamSach(b, cu) {
  const g = (k) => (k in b ? b[k] : cu?.[k])
  const h = {
    loai: g('loai'), so: str(String(g('so') ?? ''), 20).replace(/^0+(?=\d)/, ''), ngay: g('ngay'), mau_so: str(g('mau_so'), 10) || null, ky_hieu: str(g('ky_hieu'), 12).toUpperCase() || null,
    mst_ban: mstChuan(g('mst_ban')) || null, ten_ban: str(g('ten_ban'), 200) || null, mst_mua: mstChuan(g('mst_mua')) || null, ten_mua: str(g('ten_mua'), 200) || null,
    khach_id: str(g('khach_id'), 80) || null, ncc_id: str(g('ncc_id'), 80) || null, thue_suat: str(g('thue_suat'), 8) || null,
    tien_hang: nguyen(g('tien_hang')) ?? 0, tien_thue: nguyen(g('tien_thue')) ?? 0, tong: nguyen(g('tong')),
    tien_te: str(g('tien_te'), 3) || 'VND', ty_gia: Number(g('ty_gia')) || 1, ma_cqt: str(g('ma_cqt'), 60) || null,
    trang_thai: g('trang_thai') || 'hop-le', ghi_chu: str(g('ghi_chu'), 500) || null,
  }
  if (!['ra', 'vao'].includes(h.loai)) return { err: 'Chọn hoá đơn bán ra hay mua vào' }
  if (!h.so || !ngayOk(h.ngay)) return { err: 'Nhập số hoá đơn và ngày lập' }
  if (!TRANG_THAI.includes(h.trang_thai)) return { err: 'Trạng thái không hợp lệ' }
  if (h.thue_suat && ![...SUAT, 'nhieu'].includes(h.thue_suat)) return { err: 'Thuế suất không hợp lệ' }
  let dong = null
  if (Array.isArray(b.dong)) {
    if (b.dong.length > 500) return { err: 'Tối đa 500 dòng / hoá đơn' }
    dong = b.dong.map((d, i) => ({ stt: nguyen(d.stt) ?? i + 1, ma: str(d.ma, 50) || null, ten: str(d.ten, 300) || null, dvt: str(d.dvt, 20) || null, so_luong: Number.isFinite(+d.so_luong) && d.so_luong !== null && d.so_luong !== '' ? +d.so_luong : null, don_gia: Number.isFinite(+d.don_gia) && d.don_gia !== null && d.don_gia !== '' ? +d.don_gia : null, thanh_tien: nguyen(d.thanh_tien) ?? 0, thue_suat: [...SUAT].includes(d.thue_suat) ? d.thue_suat : null, tien_thue: nguyen(d.tien_thue) ?? 0 })).filter((d) => d.ten || d.thanh_tien)
    if (!('tien_hang' in b) && dong.length) { h.tien_hang = dong.reduce((s, d) => s + d.thanh_tien, 0); h.tien_thue = dong.reduce((s, d) => s + d.tien_thue, 0) }
  }
  let ts = Array.isArray(b.theo_suat) ? b.theo_suat.filter((x) => SUAT.includes(x?.thue_suat)).map((x) => ({ thue_suat: x.thue_suat, tien_hang: nguyen(x.tien_hang) ?? 0, tien_thue: nguyen(x.tien_thue) ?? 0 })) : null
  if (!ts?.length && dong?.length) { const by = {}; for (const d of dong) { const k = d.thue_suat || h.thue_suat || 'KCT', x = (by[k] ||= { thue_suat: k, tien_hang: 0, tien_thue: 0 }); x.tien_hang += d.thanh_tien; x.tien_thue += d.tien_thue } ts = Object.values(by) }
  if (ts?.length) { h.theo_suat = JSON.stringify(ts); if (!h.thue_suat || h.thue_suat === 'nhieu') h.thue_suat = ts.length === 1 ? ts[0].thue_suat : 'nhieu' }
  else if ('theo_suat' in b || 'thue_suat' in b || !cu) h.theo_suat = null
  else h.theo_suat = cu.theo_suat
  if (nguyen(b.tien_thue) == null && !dong?.length && !cu && h.tien_hang && tyLeThue(h.thue_suat) != null) h.tien_thue = Math.round(h.tien_hang * tyLeThue(h.thue_suat))   // nhập tay chỉ tiền hàng + thuế suất
  if (!h.thue_suat && h.tien_hang) { const tl = h.tien_thue / h.tien_hang; h.thue_suat = SUAT.find((s) => tyLeThue(s) != null && Math.abs(tyLeThue(s) - tl) < 0.002) || null }
  if (h.tong == null || !('tong' in b) && ('tien_hang' in b || 'tien_thue' in b)) h.tong = h.tien_hang + h.tien_thue
  return { h, dong }
}
const tienPhieu = { 'kho-tp': "COALESCE(p.don_gia, (SELECT dd.don_gia FROM sx_don_hang_dong dd WHERE dd.don_id=p.don_id AND dd.san_pham_id=p.san_pham_id AND dd.deleted=0 LIMIT 1), 0) * p.so_luong", 'kho-day': 'p.tri_gia', 'thu-chi': 'p.so_tien', 'nk-lo': 'NULL' }
const BANG_PHIEU = { 'kho-tp': 'sx_kho_tp_phieu', 'kho-day': 'sx_kho_day_phieu', 'thu-chi': 'sx_thu_chi', 'nk-lo': 'sx_nk_lo' }
const MUC_PHIEU = { 'kho-tp': ['thanh-pham', 'nhap-khau'], 'kho-day': ['kho-day'], 'thu-chi': ['thu-chi'], 'nk-lo': ['nhap-khau'] }
/** Mô tả ngắn 1 phiếu (số, ngày, loại, tiền – ẩn tiền giá vốn khi không có quyền). */
async function moTaPhieu(env, tid, q, lp, pid) {
  const anGv = !coDacBiet(q, 'xem-gia-von')
  const r = await one(env, `SELECT p.id, p.so, p.ngay, p.loai AS kieu, ${tienPhieu[lp]} AS tien FROM ${BANG_PHIEU[lp]} p WHERE p.tenant_id=? AND p.id=? AND p.deleted=0`, tid, pid)
  if (!r) return null
  if (anGv && (lp === 'kho-day' || (lp === 'kho-tp' && r.kieu !== 'xuat'))) r.tien = null
  return r
}
/** Gợi ý phiếu chưa gắn hoá đơn: cùng đối tác, ngày trong [−20, +5] ngày, gần số tiền nhất trước. */
async function goiYPhieu(env, ctx, q, hd) {
  const { tid, pv } = ctx, tu = congNgay(hd.ngay, -20), den = congNgay(hd.ngay, 5), out = [], anGv = !coDacBiet(q, 'xem-gia-von')
  const chua = (lp) => `NOT EXISTS (SELECT 1 FROM sx_hoa_don_phieu l WHERE l.tenant_id=p.tenant_id AND l.loai_phieu='${lp}' AND l.phieu_id=p.id AND l.deleted=0)`
  const [pq, pa] = pvSql(pv, 'p.nganh_id')
  const lay = async (lp, where, args, kieu) => {
    if (!MUC_PHIEU[lp].some((mu) => coQuyen(q, mu))) return
    for (const r of await all(env, `SELECT p.id, p.so, p.ngay, ${tienPhieu[lp]} AS tien FROM ${BANG_PHIEU[lp]} p WHERE p.tenant_id=? AND p.deleted=0 AND p.ngay BETWEEN ? AND ? AND ${where} AND ${chua(lp)}${pq} ORDER BY p.ngay DESC LIMIT 30`, tid, tu, den, ...args, ...pa))
      out.push({ loai_phieu: lp, phieu_id: r.id, so: r.so, ngay: r.ngay, kieu, tien: anGv && kieu !== 'Phiếu xuất' && lp !== 'thu-chi' ? null : r.tien })
  }
  if (hd.loai === 'ra') {
    if (hd.khach_id) { await lay('kho-tp', "p.loai='xuat' AND p.khach_id=?", [hd.khach_id], 'Phiếu xuất'); await lay('thu-chi', "p.loai='thu' AND p.khach_id=?", [hd.khach_id], 'Phiếu thu') }
    else await lay('kho-tp', "p.loai='xuat'", [], 'Phiếu xuất')
  } else if (hd.ncc_id) {
    await lay('kho-day', "p.loai='nhap' AND p.ncc_id=?", [hd.ncc_id], 'Nhập dây'); await lay('kho-tp', "p.loai='nhap' AND p.ncc_id=?", [hd.ncc_id], 'Nhập hàng')
    await lay('nk-lo', 'p.ncc_id=?', [hd.ncc_id], 'Lô nhập khẩu'); await lay('thu-chi', "p.loai='chi' AND p.ncc_id=?", [hd.ncc_id], 'Phiếu chi')
  } else { await lay('kho-day', "p.loai='nhap'", [], 'Nhập dây'); await lay('thu-chi', "p.loai='chi'", [], 'Phiếu chi') }
  return out.sort((a, b) => (a.tien == null) - (b.tien == null) || Math.abs((a.tien ?? 0) - hd.tien_hang) - Math.abs((b.tien ?? 0) - hd.tien_hang)).slice(0, 20)
}
async function chiTiet(env, ctx, q, id) {
  const { tid } = ctx
  const h = await one(env, `SELECT h.*, k.ten AS khach, n.ten AS ncc FROM sx_hoa_don h LEFT JOIN sx_khach k ON k.id=h.khach_id LEFT JOIN sx_ncc n ON n.id=h.ncc_id WHERE h.tenant_id=? AND h.id=? AND h.deleted=0`, tid, id)
  if (!h) return null
  const dong = await all(env, 'SELECT * FROM sx_hoa_don_dong WHERE tenant_id=? AND hoa_don_id=? AND deleted=0 ORDER BY stt', tid, id)
  const phieu = []
  for (const l of await all(env, 'SELECT id, loai_phieu, phieu_id FROM sx_hoa_don_phieu WHERE tenant_id=? AND hoa_don_id=? AND deleted=0 ORDER BY at', tid, id)) { const p = await moTaPhieu(env, tid, q, l.loai_phieu, l.phieu_id); phieu.push({ lk: l.id, loai_phieu: l.loai_phieu, phieu_id: l.phieu_id, so: p?.so ?? '(đã xoá)', ngay: p?.ngay, tien: p?.tien ?? null }) }
  return { item: { ...h, theo_suat: h.theo_suat ? JSON.parse(h.theo_suat) : null }, dong, phieu, goi_y: await goiYPhieu(env, ctx, q, h) }
}
/** Phiếu xuất (bán) trong kỳ chưa gắn hoá đơn ra: số phiếu + tiền hàng ước. */
async function xuatChuaHd(env, ctx, tu, den) {
  const [pq, pa] = pvSql(ctx.pv, 'p.nganh_id')
  return one(env, `SELECT COUNT(*) AS n, COALESCE(SUM(${tienPhieu['kho-tp']}),0) AS tien FROM sx_kho_tp_phieu p WHERE p.tenant_id=? AND p.deleted=0 AND p.loai='xuat' AND p.ngay BETWEEN ? AND ? AND p.da_xuat_hd=0${pq}`, ctx.tid, tu, den, ...pa)
}
/** VAT tạm tính 1 kỳ. */
export async function vatKy(env, ctx, ky) {
  const r = kyRange(ky); if (!r) return { err: 'Kỳ dạng YYYY-MM hoặc YYYY-Qn' }
  const [tu, den] = r, [pq, pa] = pvSql(ctx.pv)
  const rows = await all(env, `SELECT loai, thue_suat, theo_suat, tien_hang, tien_thue FROM sx_hoa_don WHERE tenant_id=? AND deleted=0 AND trang_thai<>'huy' AND ngay BETWEEN ? AND ?${pq}`, ctx.tid, tu, den, ...pa)
  const tach = (loai) => rows.filter((x) => x.loai === loai).flatMap((x) => { const ts = x.theo_suat ? JSON.parse(x.theo_suat) : null; return ts?.length ? ts.map((t) => ({ ...t, so_hd: 1 })) : [{ thue_suat: x.thue_suat || 'KCT', tien_hang: x.tien_hang, tien_thue: x.tien_thue, so_hd: 1 }] })
  const v = tinhVat(tach('ra'), tach('vao')), cfg = (await docCauHinh(env, ctx.tid))['hoa-don'], ts = tyLeThue(cfg.thueSuat || '10%') ?? 0.1
  const c = await xuatChuaHd(env, ctx, tu, den)
  return { ky, tu, den, ...v, so_hd_ra: rows.filter((x) => x.loai === 'ra').length, so_hd_vao: rows.filter((x) => x.loai === 'vao').length, chua_hd: { so_phieu: c?.n || 0, tien_hang: Math.round(c?.tien || 0), thue_uoc: Math.round((c?.tien || 0) * ts), thue_suat: cfg.thueSuat || '10%' }, phai_nop_uoc: v.chenh + Math.round((c?.tien || 0) * ts) }
}
/** 4 thẻ trang Thuế & hoá đơn (tháng hiện tại). */
export async function theThue(env, ctx, q) {
  if (!coQuyen(q, 'thue')) return []
  const th = gioVN(ctx.now).ngay.slice(0, 7), v = await vatKy(env, ctx, th), tr = (n) => `${(Math.round(n / 1e5) / 10).toLocaleString('vi-VN')} tr`
  const [pq, pa] = pvSql(ctx.pv, 'h.nganh_id')
  const chuaGan = await one(env, `SELECT COUNT(*) AS n FROM sx_hoa_don h WHERE h.tenant_id=? AND h.deleted=0 AND h.trang_thai<>'huy' AND substr(h.ngay,1,7)=? AND NOT EXISTS (SELECT 1 FROM sx_hoa_don_phieu l WHERE l.hoa_don_id=h.id AND l.deleted=0)${pq}`, ctx.tid, th, ...pa)
  const so = (l) => (l === 'ra' ? v.so_hd_ra : v.so_hd_vao), hang = (l) => (l === 'ra' ? v.ra : v.vao).reduce((s, x) => s + x.tien_hang, 0)
  return [
    { k: 'vat', nhan: `VAT tạm tính T${+th.slice(5)}`, so: tr(v.chenh), phu: v.chenh >= 0 ? `Ra ${tr(v.vat_ra)} − vào ${tr(v.vat_vao)}` : `Còn được khấu trừ ${tr(-v.chenh)}`, mau: 'xam', icon: 'tien', to: '/owner/hoa-don/vat' },
    { k: 'chua-hd', nhan: 'Phiếu xuất chưa có hoá đơn', so: v.chua_hd.so_phieu, phu: v.chua_hd.so_phieu ? `${tr(v.chua_hd.tien_hang)} · VAT ước ${tr(v.chua_hd.thue_uoc)}` : 'Đã xuất đủ', mau: v.chua_hd.so_phieu ? 'vang' : 'xanh', icon: v.chua_hd.so_phieu ? 'cam' : 'ok', canh: v.chua_hd.so_phieu ? `${v.chua_hd.so_phieu} phiếu xuất tháng này chưa có hoá đơn` : undefined, to: '/owner/hoa-don/vat' },
    { k: 'ra', nhan: 'Hoá đơn bán ra (tháng)', so: so('ra'), phu: `${tr(hang('ra'))} tiền hàng`, mau: 'xam', icon: 'lam', to: '/owner/hoa-don/ra' },
    { k: 'vao', nhan: 'Hoá đơn mua vào (tháng)', so: so('vao'), phu: `${tr(hang('vao'))} · ${chuaGan?.n || 0} HĐ chưa gắn phiếu`, mau: chuaGan?.n ? 'vang' : 'xam', icon: 'lam', to: '/owner/hoa-don/vao' },
  ]
}
const csv = (rows, ten) => {
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n;]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"' : s }
  return new Response('\ufeff' + rows.map((r) => r.map(esc).join(',')).join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${ten}"`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
}
async function ghiDong(env, tid, hid, dong, now) {
  await env.DB.prepare('UPDATE sx_hoa_don_dong SET deleted=1, updated_at=? WHERE tenant_id=? AND hoa_don_id=? AND deleted=0').bind(now, tid, hid).run()
  for (const d of dong) await env.DB.prepare('INSERT INTO sx_hoa_don_dong(id,tenant_id,hoa_don_id,stt,ma,ten,dvt,so_luong,don_gia,thanh_tien,thue_suat,tien_thue,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(rid(), tid, hid, d.stt, d.ma, d.ten, d.dvt, d.so_luong, d.don_gia, d.thanh_tien, d.thue_suat, d.tien_thue, now).run()
}
const datCoXuat = async (env, tid, pid) => env.DB.prepare("UPDATE sx_kho_tp_phieu SET da_xuat_hd=CASE WHEN EXISTS (SELECT 1 FROM sx_hoa_don_phieu l JOIN sx_hoa_don h ON h.id=l.hoa_don_id WHERE l.tenant_id=? AND l.loai_phieu='kho-tp' AND l.phieu_id=? AND l.deleted=0 AND h.deleted=0 AND h.loai='ra') THEN 1 ELSE 0 END WHERE tenant_id=? AND id=?").bind(tid, pid, tid, pid).run()

export async function thueRoute(req, env, ctx, q, m, name, id, act, body, url, J, E) {
  if (!['hoa-don', 'vat', 'xuat-ke-toan'].includes(name)) return null
  const { tid, me, now, pv, ng } = ctx, [pq, pa] = pvSql(pv)
  if (name === 'vat' && m === 'GET') { const r = await vatKy(env, ctx, url.searchParams.get('ky') || gioVN(now).ngay.slice(0, 7)); return r.err ? E(req, r.err) : J(req, r) }
  if (name === 'xuat-ke-toan' && m === 'GET') {
    const tu = url.searchParams.get('tu') || '', den = url.searchParams.get('den') || '', loai = url.searchParams.get('loai'), mau = MAU_KE_TOAN[url.searchParams.get('mau')] ? url.searchParams.get('mau') : 'day-du'
    if (!ngayOk(tu) || !ngayOk(den) || !['ra', 'vao', 'ca-hai'].includes(loai || 'ca-hai')) return E(req, 'Chọn từ ngày / đến ngày')
    const hs = await all(env, `SELECT h.*, k.ma AS ma_k, n.ma AS ma_n FROM sx_hoa_don h LEFT JOIN sx_khach k ON k.id=h.khach_id LEFT JOIN sx_ncc n ON n.id=h.ncc_id WHERE h.tenant_id=? AND h.deleted=0 AND h.trang_thai<>'huy' AND h.ngay BETWEEN ? AND ?${loai && loai !== 'ca-hai' ? ' AND h.loai=?' : ''}${pq.replace('nganh_id', 'h.nganh_id')} ORDER BY h.ngay, h.so LIMIT 5000`, tid, tu, den, ...(loai && loai !== 'ca-hai' ? [loai] : []), ...pa)
    const rows = [MAU_KE_TOAN[mau].cot.map((c) => c[0])]
    for (const h of hs) {
      const lk = await all(env, 'SELECT loai_phieu, phieu_id FROM sx_hoa_don_phieu WHERE tenant_id=? AND hoa_don_id=? AND deleted=0', tid, h.id), sp = []
      for (const l of lk) { const p = await one(env, `SELECT so FROM ${BANG_PHIEU[l.loai_phieu]} WHERE tenant_id=? AND id=?`, tid, l.phieu_id); if (p) sp.push(p.so) }
      const ra = h.loai === 'ra', dau = { loai: ra ? 'Bán ra' : 'Mua vào', ngay: h.ngay, mau_so: h.mau_so, ky_hieu: h.ky_hieu, so_hd: h.so, so_ct: sp[0] || `HD${h.so}`, ma_dt: ra ? h.ma_k : h.ma_n, ten_dt: ra ? h.ten_mua : h.ten_ban, mst_dt: ra ? h.mst_mua : h.mst_ban, dien_giai: `${ra ? 'Bán hàng' : 'Mua hàng'} theo HĐ ${h.ky_hieu || ''} số ${h.so}`, ma_cqt: h.ma_cqt, phieu: sp.join(' '), nguon: h.nguon }
      const ds = await all(env, 'SELECT * FROM sx_hoa_don_dong WHERE tenant_id=? AND hoa_don_id=? AND deleted=0 ORDER BY stt', tid, h.id)
      if (ds.length) for (const d of ds) rows.push(dongKeToan(mau, { ...dau, ma_hang: d.ma, ten_hang: d.ten, dvt: d.dvt, so_luong: d.so_luong, don_gia: d.don_gia, thanh_tien: d.thanh_tien, thue_suat: d.thue_suat || h.thue_suat, tien_thue: d.tien_thue }))
      else { const ts = h.theo_suat ? JSON.parse(h.theo_suat) : [{ thue_suat: h.thue_suat, tien_hang: h.tien_hang, tien_thue: h.tien_thue }]; for (const t of ts) rows.push(dongKeToan(mau, { ...dau, ten_hang: h.ghi_chu || dau.dien_giai, thanh_tien: t.tien_hang, thue_suat: t.thue_suat, tien_thue: t.tien_thue })) }
    }
    await nhatKy(env, ctx, 'hoa-don', '-', 'xuat-file', null, { tu, den, loai, mau, so_hd: hs.length })
    return csv(rows, `hoa-don_${mau}_${loai || 'ca-hai'}_${tu}_${den}.csv`)
  }
  // ---- hoá đơn ----
  if (m === 'POST' && id === 'doc-xml') {
    const x = docXmlHoaDon(String(body.xml || '')); if (x.err) return E(req, x.err)
    const cty = await mstCongTy(env, tid), loai = cty && x.ban.mst === cty ? 'ra' : cty && x.mua.mst === cty ? 'vao' : null
    const dt = loai ? await khopDoiTac(env, tid, loai, loai === 'ra' ? x.mua.mst : x.ban.mst) : null
    const trung = loai ? await timTrung(env, tid, { loai, so: x.so, ky_hieu: x.ky_hieu, mst_ban: x.ban.mst }) : null
    return J(req, { hd: x, loai, doi_tac: dt, trung, mst_cong_ty: cty || null, canh: !cty ? 'Chưa có MST công ty (Cài đặt › Công ty) – chọn tay bán ra / mua vào' : !loai ? `MST công ty ${cty} không khớp người bán / người mua trên hoá đơn` : null })
  }
  if (m === 'GET' && !id) {
    const loai = url.searchParams.get('loai'), tu = url.searchParams.get('tu') || '0000-01-01', den = url.searchParams.get('den') || '9999-12-31'
    const items = await all(env, `SELECT h.id, h.loai, h.ky_hieu, h.so, h.ngay, h.mst_ban, h.ten_ban, h.mst_mua, h.ten_mua, h.thue_suat, h.tien_hang, h.tien_thue, h.tong, h.nguon, h.trang_thai, h.khach_id, h.ncc_id,
      (SELECT COUNT(*) FROM sx_hoa_don_phieu l WHERE l.hoa_don_id=h.id AND l.deleted=0) AS so_phieu FROM sx_hoa_don h WHERE h.tenant_id=? AND h.deleted=0${['ra', 'vao'].includes(loai) ? ' AND h.loai=?' : ''} AND h.ngay BETWEEN ? AND ?${pq.replace('nganh_id', 'h.nganh_id')} ORDER BY h.ngay DESC, h.so DESC LIMIT 2000`, tid, ...(['ra', 'vao'].includes(loai) ? [loai] : []), tu, den, ...pa)
    return J(req, { items })
  }
  const lay = async (hid) => one(env, `SELECT * FROM sx_hoa_don WHERE tenant_id=? AND id=? AND deleted=0${pq}`, tid, hid, ...pa)
  if (m === 'GET' && id) { if (!(await lay(id))) return E(req, 'Không tìm thấy', 404); return J(req, await chiTiet(env, ctx, q, id)) }
  if (m === 'POST' && !id) {
    const nguon = ['tay', 'xml', 'qr'].includes(body.nguon) ? body.nguon : 'tay'
    const { h, dong, err } = lamSach(body); if (err) return E(req, err)
    { const e = await soDaKhoa(env, tid, h.ngay); if (e) return E(req, e, 409) }
    const tr = await timTrung(env, tid, h); if (tr) return E(req, `Hoá đơn số ${h.so} (${h.ky_hieu || 'không ký hiệu'}) đã có, ngày ${tr.ngay}`, 409)
    if (h.loai === 'ra' && !h.khach_id) h.khach_id = (await khopDoiTac(env, tid, 'ra', h.mst_mua))?.id || null
    if (h.loai === 'vao' && !h.ncc_id) h.ncc_id = (await khopDoiTac(env, tid, 'vao', h.mst_ban))?.id || null
    if (h.loai === 'vao' && !h.ncc_id && body.tao_doi_tac && h.ten_ban && coQuyen(q, 'ncc', 't')) {   // tạo NCC mới từ hoá đơn mua vào
      const nid = rid(); await env.DB.prepare('INSERT INTO sx_ncc(id,tenant_id,ma,ten,mst,dia_chi,updated_at) VALUES(?,?,?,?,?,?,?)').bind(nid, tid, `NCC-${h.mst_ban || nid.slice(0, 6)}`, h.ten_ban, h.mst_ban, str(body.dia_chi_ban, 300) || null, now).run(); h.ncc_id = nid
      await nhatKy(env, ctx, 'ncc', nid, 'tao', null, { ten: h.ten_ban, mst: h.mst_ban, tu: 'hoa-don' })
    }
    if (h.loai === 'ra') h.ncc_id = null; else h.khach_id = null
    const nid = rid(), row = { ...h, nguon, nganh_id: pv ? ng : null, nguoi_lap: me.id }, keys = Object.keys(row)
    await env.DB.prepare(`INSERT INTO sx_hoa_don(id,tenant_id,${keys.join(',')},updated_at) VALUES(?,?,${qs(keys)},?)`).bind(nid, tid, ...keys.map((k) => row[k]), now).run()
    if (dong?.length) await ghiDong(env, tid, nid, dong, now)
    if (Array.isArray(body.gan)) for (const g of body.gan.slice(0, 20)) if (LOAI_PHIEU.includes(g?.loai_phieu) && (await moTaPhieu(env, tid, q, g.loai_phieu, String(g.phieu_id || '')))) { await env.DB.prepare('INSERT INTO sx_hoa_don_phieu(id,tenant_id,hoa_don_id,loai_phieu,phieu_id,nguoi,at,updated_at) VALUES(?,?,?,?,?,?,?,?)').bind(rid(), tid, nid, g.loai_phieu, String(g.phieu_id), me.id, now, now).run(); if (g.loai_phieu === 'kho-tp') await datCoXuat(env, tid, String(g.phieu_id)) }
    await nhatKy(env, ctx, 'hoa-don', nid, 'tao', null, { ...row, so_dong: dong?.length || 0 })
    return J(req, await chiTiet(env, ctx, q, nid), 201)
  }
  if (!id) return E(req, 'Không hỗ trợ', 405)
  const cu = await lay(id); if (!cu) return E(req, 'Không tìm thấy', 404)
  if (act === 'gan') {
    if (m === 'POST') {
      const lp = body.loai_phieu, pid = String(body.phieu_id || '')
      if (!LOAI_PHIEU.includes(lp) || !pid) return E(req, 'Chọn phiếu cần gắn')
      if (!(await moTaPhieu(env, tid, q, lp, pid))) return E(req, 'Không tìm thấy phiếu', 404)
      if (await one(env, 'SELECT 1 FROM sx_hoa_don_phieu WHERE tenant_id=? AND hoa_don_id=? AND loai_phieu=? AND phieu_id=? AND deleted=0', tid, id, lp, pid)) return E(req, 'Phiếu đã gắn với hoá đơn này', 409)
      const lk = rid(); await env.DB.prepare('INSERT INTO sx_hoa_don_phieu(id,tenant_id,hoa_don_id,loai_phieu,phieu_id,nguoi,at,updated_at) VALUES(?,?,?,?,?,?,?,?)').bind(lk, tid, id, lp, pid, me.id, now, now).run()
      if (lp === 'kho-tp') await datCoXuat(env, tid, pid)
      await nhatKy(env, ctx, 'hoa-don', id, 'gan-phieu', null, { loai_phieu: lp, phieu_id: pid })
      return J(req, await chiTiet(env, ctx, q, id), 201)
    }
    if (m === 'DELETE') {
      const l = await one(env, 'SELECT * FROM sx_hoa_don_phieu WHERE tenant_id=? AND hoa_don_id=? AND id=? AND deleted=0', tid, id, String(url.searchParams.get('lk') || '')); if (!l) return E(req, 'Không tìm thấy liên kết', 404)
      await env.DB.prepare('UPDATE sx_hoa_don_phieu SET deleted=1, updated_at=? WHERE id=?').bind(now, l.id).run(); if (l.loai_phieu === 'kho-tp') await datCoXuat(env, tid, l.phieu_id)
      await nhatKy(env, ctx, 'hoa-don', id, 'bo-gan-phieu', l, null)
      return J(req, await chiTiet(env, ctx, q, id))
    }
    return E(req, 'Không hỗ trợ', 405)
  }
  if (m === 'PATCH') {
    { const e = await soDaKhoa(env, tid, cu.ngay); if (e) return E(req, e, 409) }
    const { h, dong, err } = lamSach(body, cu); if (err) return E(req, err)
    if (h.ngay !== cu.ngay) { const e = await soDaKhoa(env, tid, h.ngay); if (e) return E(req, e, 409) }
    if (await timTrung(env, tid, h, id)) return E(req, `Hoá đơn số ${h.so} đã có`, 409)
    if (h.loai === 'ra') h.ncc_id = null; else h.khach_id = null
    const keys = Object.keys(h)
    await env.DB.prepare(`UPDATE sx_hoa_don SET ${keys.map((k) => `${k}=?`).join(',')}, updated_at=? WHERE id=?`).bind(...keys.map((k) => h[k]), now, id).run()
    if (dong) await ghiDong(env, tid, id, dong, now)
    if (h.loai !== cu.loai) for (const l of await all(env, "SELECT phieu_id FROM sx_hoa_don_phieu WHERE tenant_id=? AND hoa_don_id=? AND loai_phieu='kho-tp' AND deleted=0", tid, id)) await datCoXuat(env, tid, l.phieu_id)
    await nhatKy(env, ctx, 'hoa-don', id, 'sua', cu, h)
    return J(req, await chiTiet(env, ctx, q, id))
  }
  if (m === 'DELETE') {
    { const e = await soDaKhoa(env, tid, cu.ngay); if (e) return E(req, e, 409) }
    const lks = await all(env, "SELECT phieu_id FROM sx_hoa_don_phieu WHERE tenant_id=? AND hoa_don_id=? AND loai_phieu='kho-tp' AND deleted=0", tid, id)
    await env.DB.batch([env.DB.prepare('UPDATE sx_hoa_don SET deleted=1, updated_at=? WHERE id=?').bind(now, id), env.DB.prepare('UPDATE sx_hoa_don_dong SET deleted=1, updated_at=? WHERE tenant_id=? AND hoa_don_id=?').bind(now, tid, id), env.DB.prepare('UPDATE sx_hoa_don_phieu SET deleted=1, updated_at=? WHERE tenant_id=? AND hoa_don_id=?').bind(now, tid, id)])
    for (const l of lks) await datCoXuat(env, tid, l.phieu_id)
    await nhatKy(env, ctx, 'hoa-don', id, 'xoa', cu, null)
    return J(req, { ok: true })
  }
  return E(req, 'Không hỗ trợ', 405)
}
