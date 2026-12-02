// Kiểm thử ĐỢT CUỐI: báo giá → đơn (số BG/DH, chặn xuất kho khi còn là báo giá), xe + chuyến giao (tự tính xăng dầu, chi phí theo đơn),
// sổ tài sản & thanh lý (khấu hao dừng, lãi thanh lý vào KQKD), hồ sơ theo khách (sx_tep), chỉ tiêu tháng (lưu, màu, chép tháng, thẻ, quyền). Mật khẩu: SMOKE_PASSWORD.
import { webcrypto as crypto, randomBytes } from 'node:crypto'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, pw = process.env.SMOKE_PASSWORD
if (!pw) { console.error('Thiếu SMOKE_PASSWORD'); process.exit(2) }
const enc = new TextEncoder(), stamp = Date.now()
const keyOf = async (u, p) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + u), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const call = async (tok, m, p, b, raw) => { const r = await fetch(BASE + p, { method: m, headers: { 'content-type': raw ? raw.type : 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: raw ? raw.body : b ? JSON.stringify(b) : undefined }); let j = null; try { j = await r.json() } catch {} return { s: r.status, j } }
const ok = (c, msg, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + msg + (!c && extra ? ' ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) process.exitCode = 1 }
const A = (await call('', 'POST', '/login', { phone: process.env.SMOKE_USER || 'admin', key: await keyOf(process.env.SMOKE_USER || 'admin', pw), as: 'owner' })).j.token
const a = (m, p, b) => call(A, m, p, b)
const hom = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), th = hom.slice(0, 7)
// ---- báo giá → đơn ----
const kh = (await a('POST', '/sx/khach', { ten: 'Khách BG ' + stamp })).j.item
const sp = (await a('GET', '/sx/san-pham')).j.items[0]
const bg = (await a('POST', '/sx/don-hang', { ngay: hom, khach_id: kh.id, trang_thai: 'bao-gia', han_bao_gia: hom, dieu_khoan: 'Giao tại công trình' })).j.item
ok(bg?.so?.startsWith('BG') && bg.trang_thai === 'bao-gia', 'báo giá tự cấp số BG…', bg)
ok((await a('POST', `/sx/don-hang/${bg.id}/chot`, {})).s === 400, 'chốt báo giá chưa có dòng hàng → chặn')
await a('POST', '/sx/don-hang-dong', { don_id: bg.id, san_pham_id: sp.id, so_luong: 100, don_gia: 250000 })
ok((await a('POST', '/sx/kho-tp', { ngay: hom, loai: 'xuat', san_pham_id: sp.id, so_luong: 1, don_id: bg.id })).s === 409, 'xuất kho theo báo giá (chưa chốt) → chặn')
const ts = (await a('GET', '/sx/trang-so?trang=don-hang')).j.items.find((t) => t.k === 'bao-gia'); ok(ts?.so >= 1, 'StatRow Đơn hàng: báo giá đang chờ', ts)
const ch = await a('POST', `/sx/don-hang/${bg.id}/chot`, { so_hop_dong: 'HD' + stamp }); ok(ch.s === 200 && ch.j.item.so.startsWith('DH') && ch.j.item.so_bao_gia === bg.so && ch.j.item.trang_thai === 'moi' && ch.j.item.so_hop_dong === 'HD' + stamp && ch.j.item.ngay_chot === hom, 'chốt → đơn số DH…, giữ số BG + số HĐ', ch.j)
ok((await a('POST', `/sx/don-hang/${bg.id}/chot`, {})).s === 409, 'chốt lần 2 → chặn')
// ---- xe + chuyến giao ----
const cfg = (await a('GET', '/sx/cau-hinh')).j['tham-so'], giaCu = cfg.giaDau
await a('POST', '/sx/cau-hinh', { k: 'tham-so', v: { ...cfg, giaDau: 20000 } })
const xe = (await a('POST', '/sx/xe', { bien_so: '99C-' + String(stamp).slice(-5), ten: 'Tải 5 tấn', dinh_muc_l: 10 })).j.item; ok(!!xe?.id, 'thêm xe (định mức 10 l/100 km)')
const c1 = await a('POST', '/sx/chuyen-giao', { ngay: hom, xe_id: xe.id, don_id: bg.id, km: 100, kg: 5000, phi_khac: 50000 })
ok(c1.s === 201 && c1.j.item.so.startsWith('CG') && c1.j.item.nhien_lieu === 200000 && c1.j.item.khach_id === kh.id, 'chuyến: tự cấp số CG, xăng dầu = 100 km × 10 l × 20.000, lấy khách từ đơn', c1.j)
const c2 = await a('POST', '/sx/chuyen-giao', { ngay: hom, don_id: bg.id, cuoc: 1000000, nhien_lieu: 0, kg: 5000 }); ok(c2.s === 201 && c2.j.item.nhien_lieu === 0, 'chuyến thuê ngoài: chỉ cước')
ok((await a('POST', '/sx/chuyen-giao', { ngay: hom, phieu_id: 'khong-co' })).s === 404, 'phiếu xuất không có → chặn')
const cp = (await a('GET', `/sx/chi-phi-giao?tu=${hom}&den=${hom}`)).j.items.find((r) => r.don_id === bg.id)
ok(cp && cp.chuyen === 2 && cp.tong === 1250000 && cp.gia_tri === 25000000 && cp.pct === 5 && cp.d_kg === 125, 'chi phí giao theo đơn: 1.250.000 = 5% đơn, 125 đ/kg', cp)
ok((await a('PATCH', '/sx/chuyen-giao/' + c1.j.item.id, { km: 50, nhien_lieu: null })).j.item?.nhien_lieu === 100000, 'sửa km → tính lại xăng dầu')
await a('POST', '/sx/cau-hinh', { k: 'tham-so', v: { ...cfg, giaDau: giaCu ?? 0 } })
// ---- sổ tài sản & thanh lý ----
const kq0 = (await a('GET', '/sx/kqkd?thang=2026-06')).j.cong_ty
const ta = (await a('POST', '/sx/dau-tu', { ten: 'Máy đan thử ' + stamp, mang: 'ro-da', von: 1200000, ngay_bat_dau: '2026-01-01', so_thang_khau_hao: 12, trang_thai: 'dang-chay' })).j.item
let r6 = (await a('GET', '/sx/tai-san?thang=2026-06')).j.items.find((x) => x.id === ta.id)
ok(r6 && r6.khau_hao_thang === 100000 && r6.luy_ke === 600000 && r6.con_lai === 600000 && r6.het_kh === '2026-12' && r6.thang_con === 6, 'sổ tài sản T6: KH 100k, luỹ kế 600k, còn lại 600k, hết KH 12/2026', r6)
const tl = await a('POST', `/sx/dau-tu/${ta.id}/thanh-ly`, { ngay: '2026-06-15', gia: 700000 }); ok(tl.s === 200 && tl.j.item.lai_thanh_ly === 100000, 'thanh lý giá 700k → lãi 100k', tl.j)
ok((await a('GET', '/sx/tai-san?thang=2026-08')).j.items.find((x) => x.id === ta.id)?.luy_ke === 600000 && (await a('GET', '/sx/tai-san?thang=2026-07')).j.items.find((x) => x.id === ta.id)?.khau_hao_thang === 0, 'sau tháng thanh lý: dừng khấu hao')
const kq1 = (await a('GET', '/sx/kqkd?thang=2026-06')).j.cong_ty
ok(kq1.thu_khac - kq0.thu_khac === 100000 && kq1.khau_hao - kq0.khau_hao === 100000, 'KQKD T6: + lãi thanh lý (thu nhập khác) + khấu hao tháng thanh lý', { kq0: [kq0.thu_khac, kq0.khau_hao], kq1: [kq1.thu_khac, kq1.khau_hao] })
ok((await a('POST', `/sx/dau-tu/${ta.id}/thanh-ly`, { ngay: '2025-01-01', gia: 1 })).s === 400, 'thanh lý trước ngày bắt đầu → chặn')
ok((await a('POST', `/sx/dau-tu/${ta.id}/thanh-ly`, { huy: true })).j.item?.trang_thai === 'dang-chay', 'bỏ thanh lý')
await a('DELETE', '/sx/dau-tu/' + ta.id)
// ---- hồ sơ theo khách ----
const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF'), m1 = 'tp' + randomBytes(6).toString('hex'), m2 = 'tp' + randomBytes(6).toString('hex')
await call(A, 'PUT', '/media/' + m1, null, { type: 'application/pdf', body: pdf }); await call(A, 'PUT', '/media/' + m2, null, { type: 'application/pdf', body: pdf })
ok((await a('POST', '/sx/tep', { bang: 'khach', ban_ghi_id: kh.id, ten: 'GPKD.pdf', media_id: m1, mime: 'application/pdf', kich_thuoc: pdf.length })).s === 201 && (await a('POST', '/sx/tep', { bang: 'don-hang', ban_ghi_id: bg.id, ten: 'HD-ky.pdf', media_id: m2, mime: 'application/pdf', kich_thuoc: pdf.length })).s === 201, 'đính file cho khách + cho đơn')
const tk = (await a('GET', '/sx/tep-khach?id=' + kh.id)).j.items; ok(tk.length === 2 && tk.some((t) => t.bang === 'don-hang' && t.don_so === ch.j.item.so), 'hồ sơ khách gộp file khách + file đơn', tk)
// ---- chỉ tiêu tháng ----
ok((await a('POST', '/sx/chi-tieu', { thang: th, mang: 'cong_ty', dong: [{ chi_so: 'abc', gia_tri: 1 }] })).s === 400, 'chỉ tiêu lạ → chặn')
ok((await a('POST', '/sx/chi-tieu', { thang: th, mang: 'cong_ty', dong: [{ chi_so: 'dt', gia_tri: 1e12 }, { chi_so: 'cp_quan_ly', gia_tri: 1e12 }, { chi_so: 'cp_giao_hang', gia_tri: 1 }] })).j?.n === 3, 'lưu 3 chỉ tiêu tháng')
const ct = (await a('GET', '/sx/chi-tieu?thang=' + th)).j, f = (k) => ct.items.find((r) => r.mang === 'cong_ty' && r.chi_so === k)
ok(f('dt')?.mau === 'do' && f('cp_quan_ly')?.mau === 'xanh' && f('cp_giao_hang')?.mau === 'do' && f('cp_giao_hang').thuc_te >= 1150000, 'màu: DT chậm = đỏ, CP quản lý trong ngân sách = xanh, CP giao vượt = đỏ (lấy từ chuyến xe)', ct.items)
const theCt = (await a('GET', '/sx/chi-so?nhom=tai-chinh')).j.items.find((t) => t.k === 'chi-tieu'); ok(theCt?.mau === 'do' && /đạt/.test(theCt.so), 'thẻ Chỉ tiêu tháng ở Tài chính (đỏ)', theCt)
const sau = th.slice(5) === '12' ? `${+th.slice(0, 4) + 1}-01` : `${th.slice(0, 5)}${String(+th.slice(5) + 1).padStart(2, '0')}`
ok((await a('POST', '/sx/chi-tieu/sao-chep', { tu: th, den: sau })).j?.n === 3 && (await a('GET', '/sx/chi-tieu?thang=' + sau)).j.items.length >= 3, 'chép chỉ tiêu sang tháng sau')
ok((await a('POST', '/sx/chi-tieu/sao-chep', { tu: th, den: sau })).j?.n === 0, 'chép lại → không trùng')
// quyền: kế toán (vai trò mẫu giữ nguyên) không có mục chỉ tiêu; vẫn xem sổ tài sản (mục Quản lý đầu tư sẵn có)
const sdt = '08' + String(stamp).slice(-8), mk = randomBytes(9).toString('base64url'), KT = { sdt, key: await keyOf(sdt, mk) }
await a('POST', '/tai-khoan/nhap', { rows: [{ ten: 'Kế toán thử CT', sdt, key: KT.key, vai_tro: 'ke-toan', bo_phan: 'van-phong' }] })
{ const l = await call('', 'POST', '/login', { phone: sdt, key: KT.key, as: 'owner' }); KT.tok = l.j.token; const k2 = await keyOf(sdt, randomBytes(9).toString('base64url')); await call(KT.tok, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: KT.key, key_moi: k2 }) }
ok((await call(KT.tok, 'GET', '/sx/chi-tieu?thang=' + th)).s === 403, 'kế toán: không có mục Ngân sách & chỉ tiêu (403)')
ok((await call(KT.tok, 'GET', '/sx/tai-san?thang=' + th)).s === 200, 'kế toán: xem sổ tài sản (mục Quản lý đầu tư sẵn có)')
// dọn chỉ tiêu thử
for (const t of [th, sau]) await a('POST', '/sx/chi-tieu', { thang: t, mang: 'cong_ty', dong: [{ chi_so: 'dt', gia_tri: null }, { chi_so: 'cp_quan_ly', gia_tri: null }, { chi_so: 'cp_giao_hang', gia_tri: null }] })
ok(!(await a('GET', '/sx/chi-tieu?thang=' + th)).j.items.length, 'xoá chỉ tiêu thử (để trống = bỏ)')
await a('PATCH', '/sx/don-hang/' + bg.id, { trang_thai: 'huy' })
