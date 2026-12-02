// Kiểm thử đợt "giống app xe": thẻ số từng trang, tổng kết kỳ, Sale mọi loại hàng (nhóm/ĐVT, mua về bán lại, lãi gộp, nợ NCC),
// báo cáo tháng từng NV (gửi tay + hẹn giờ + lịch sử), ảnh NV gắn phiếu, lịch sử thay đổi NV. Mật khẩu: SMOKE_PASSWORD; tài khoản thử sinh ngẫu nhiên, không in ra.
import { webcrypto as crypto, randomBytes } from 'node:crypto'
import path from 'node:path'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, pw = process.env.SMOKE_PASSWORD
if (!pw) { console.error('Thiếu SMOKE_PASSWORD'); process.exit(2) }
const enc = new TextEncoder(), stamp = Date.now()
const keyOf = async (u, p) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + u), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const call = async (tok, m, p, b, raw) => { const r = await fetch(BASE + p, { method: m, headers: { ...(raw ? { 'content-type': 'image/jpeg' } : { 'content-type': 'application/json' }), ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: raw || (b ? JSON.stringify(b) : undefined) }); const t = await r.text(); let j = {}; try { j = JSON.parse(t) } catch {} return { s: r.status, j } }
const ok = (c, msg, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + msg + (!c && extra ? ' ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) process.exitCode = 1 }
const A = (await call('', 'POST', '/login', { phone: process.env.SMOKE_USER || 'admin', key: await keyOf(process.env.SMOKE_USER || 'admin', pw), as: 'owner' })).j.token
const a = (m, p, b) => call(A, m, p, b)
const homNay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), thang = homNay.slice(0, 7)
// ---- thẻ số đầu trang ----
for (const t of ['nhan-vien', 'thu-chi', 'lenh-sx', 'danh-muc-hang', 'thanh-pham']) { const r = await a('GET', '/sx/trang-so?trang=' + t); ok(r.s === 200 && r.j.items.length >= 3 && r.j.items.length <= 4, `thẻ số trang ${t}: 3–4 thẻ`, r.j) }
// ---- Sale mọi loại hàng ----
const nh = await a('POST', '/sx/nhom-hang', { ten: 'Phụ kiện thử ' + stamp, thuoc_tinh: [{ ten: 'Màu', kieu: 'chon', chon: ['Đỏ', 'Xanh'] }] }); ok(nh.s === 201, 'thêm nhóm hàng tự đặt + thuộc tính', nh.j)
const dv = await a('POST', '/sx/dvt', { ten: 'hộp ' + stamp }); ok(dv.s === 201, 'thêm đơn vị tính', dv.j)
ok((await a('GET', '/sx/dvt')).j.items.some((x) => x.ten === 'kg'), 'ĐVT mặc định có kg')
const ncc = (await a('POST', '/sx/ncc', { ma: 'NCC-S' + stamp, ten: 'NCC hàng mua thử' })).j.item
const sp = (await a('POST', '/sx/san-pham?nganh=sale', { ma: 'MB-' + stamp, ten: 'Hàng mua bán thử', nhom: nh.j.item.ten, dvt: dv.j.item.ten, nguon: 'mua-ban', gia_ban: 150000, gia_von: 90000, thuoc_tinh: { 'Màu': 'Đỏ' }, ncc_id: ncc.id })).j.item
ok(sp?.nguon === 'mua-ban' && sp.gia_von === 90000, 'mã hàng mua về bán lại: giá bán + giá vốn riêng', sp)
ok((await a('POST', '/sx/san-pham?nganh=sale', { ma: 'X-' + stamp, ten: 'x', nhom: 'x', nguon: 'linh-tinh' })).s === 400, 'nguồn hàng sai → chặn')
const pn = await a('POST', '/sx/kho-tp?nganh=sale', { so: 'PN-' + stamp, ngay: homNay, loai: 'nhap', san_pham_id: sp.id, so_luong: 10, gia_von: 100000, ncc_id: ncc.id }); ok(pn.s === 201, 'nhập kho hàng mua (giá vốn + NCC)', pn.j)
const kh = (await a('POST', '/sx/khach', { ma: 'KH-S' + stamp, ten: 'Khách mua thử' })).j.item
const px = await a('POST', '/sx/kho-tp?nganh=sale', { so: 'PX-' + stamp, ngay: homNay, loai: 'xuat', san_pham_id: sp.id, so_luong: 4, don_gia: 150000, khach_id: kh?.id }); ok(px.s === 201, 'xuất bán 4 cái × 150.000 đ', px.j)
const lg = await a('GET', `/sx/lai-gop?tu=${homNay}&den=${homNay}&theo=mat-hang`); const dong = lg.j.items?.find((x) => x.key === sp.id)
ok(dong?.dt === 600000 && dong.gia_von === 400000 && dong.lai_gop === 200000, 'lãi gộp mặt hàng mua về: 600.000 − 4 × 100.000 = 200.000 đ', lg.j)
for (const theo of ['nhom', 'hang-muc', 'nguon']) ok((await a('GET', `/sx/lai-gop?tu=${homNay}&den=${homNay}&theo=${theo}`)).j.items?.length >= 1, 'lãi gộp theo ' + theo)
ok((await a('GET', '/sx/lai-gop?tu=2026-12-09&den=2026-12-01')).s === 400, 'lãi gộp: Từ > Đến → chặn')
const cn = await a('GET', '/sx/cong-no?loai=ncc'); const nccNo = cn.j.items?.find((x) => x.id === ncc.id || x.ncc_id === ncc.id || x.x === ncc.id)
ok(nccNo && JSON.stringify(nccNo).includes('1000000'), 'nợ NCC có phiếu nhập hàng mua (10 × 100.000 đ)', cn.j.items?.slice(0, 3))
// ---- tổng kết kỳ ----
const tk = await a('GET', `/sx/tong-ket?tu=${thang}-01&den=${homNay}`); ok(tk.s === 200 && tk.j.muc?.ban?.some((x) => x.hang_muc === 'Sale bán hàng') && tk.j.muc.thu_chi, 'tổng kết kỳ có bán hàng + thu chi', tk.j)
ok((await a('GET', '/sx/tong-ket?tu=2024-01-01&den=2026-12-01')).s === 400, 'tổng kết quá 400 ngày → chặn')
// ---- công nhân thử: báo cáo tháng, ảnh, lịch sử ----
const ph = '07' + String(stamp).slice(-8), mk = randomBytes(9).toString('base64url'), mk2 = randomBytes(9).toString('base64url')
await a('POST', '/users', { name: 'Công nhân ảnh thử', phone: ph, key: await keyOf(ph, mk), role: 'driver' })
let W = (await call('', 'POST', '/login', { phone: ph, key: await keyOf(ph, mk), as: 'staff' })).j.token
await call(W, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: await keyOf(ph, mk), key_moi: await keyOf(ph, mk2) })
W = (await call('', 'POST', '/login', { phone: ph, key: await keyOf(ph, mk2), as: 'staff' })).j.token
const nv = (await a('POST', '/sx/nhan-vien', { ma: 'NV-A' + stamp, ten: 'Công nhân ảnh thử', sdt: ph, bo_phan: 'san-xuat', kieu_luong: 'co-dinh', luong_co_ban: 6000000 })).j.item
await a('PATCH', '/sx/nhan-vien/' + nv.id, { luong_co_ban: 6500000, chuc_vu: 'Thợ' })
const g = await a('POST', '/sx/bao-cao-nv', { thang, nhan_vien_ids: [nv.id] }); ok(g.s === 201 && g.j.so_nv === 1, 'gửi tay báo cáo tháng cho 1 NV', g.j)
ok((await a('POST', '/sx/bao-cao-nv', { thang: '2099-01' })).s === 400, 'không gửi báo cáo tháng tương lai')
const ls = await a('GET', '/sx/bao-cao-nv?nhan_vien_id=' + nv.id); ok(ls.j.items?.length === 1 && ls.j.items[0].kieu === 'tay' && ls.j.items[0].nguoi_gui, 'lịch sử gửi: kiểu gửi tay + người gửi', ls.j)
const tb = await call(W, 'GET', '/sx/toi/bao-cao'); ok(tb.s === 200 && tb.j.items.length === 1, 'NV thấy báo cáo tháng trong trang của mình', tb.j)
const ct = await call(W, 'GET', '/sx/toi/bao-cao?id=' + tb.j.items[0]?.id); ok(ct.j.item?.du_lieu?.luong && ct.j.item.du_lieu.nv.ma === nv.ma, 'NV mở báo cáo: có công + lương', ct.j)
ok((await a('GET', '/sx/bao-cao-nv?nhan_vien_id=' + nv.id)).j.items[0].da_xem_luc, 'quản lý thấy NV đã xem')
// ảnh: phải tải lên trước, gắn đúng phiếu của mình
const mid = randomBytes(15).toString('base64url'), jpg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGf/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//9k=', 'base64')
ok((await call(W, 'POST', '/sx/toi/anh', { media_id: mid })).s === 409, 'gắn ảnh chưa tải lên → chặn')
ok((await call(W, 'PUT', '/media/' + mid, null, jpg)).s < 300, 'tải ảnh nén lên máy chủ')
const pk = (await a('GET', '/sx/ung-tien')).j.items?.find((x) => x.nhan_vien_id !== nv.id)
if (pk) ok((await call(W, 'POST', '/sx/toi/anh', { media_id: mid, bang: 'ung-tien', ban_ghi_id: pk.id })).s === 404, 'không gắn ảnh vào phiếu của người khác')
const an = await call(W, 'POST', '/sx/toi/anh', { media_id: mid, ghi_chu: 'Ảnh bằng chứng thử', lat: 10.8, lng: 106.6 }); ok(an.s === 201, 'NV lưu ảnh bằng chứng (không OCR)', an.j)
ok((await a('GET', '/sx/anh?nhan_vien_id=' + nv.id)).j.items?.length === 1, 'quản lý xem ảnh của NV')
const hs = await a('GET', '/sx/lich-su-nv?id=' + nv.id); ok(hs.j.items?.some((x) => x.hanh_dong === 'sua') && hs.j.items.some((x) => x.bang === 'anh'), 'lịch sử NV: có lần sửa hồ sơ + ảnh', hs.j.items?.map((x) => x.bang + ':' + x.hanh_dong))
ok((await call(W, 'GET', '/sx/lich-su-nv?id=' + nv.id)).s === 403, 'công nhân không xem lịch sử quản trị (403)')
// ---- hẹn giờ 07:00 ngày 1 (gọi thẳng hàm trên SQLite cục bộ) ----
if (!process.env.BASE) {
  const { D1 } = await import('../server-node/d1.mjs'), { cronBaoCaoThang } = await import('../server/nv-ho-so.js')
  const env = { DB: new D1(path.resolve(import.meta.dirname, '../server-node/data/db.sqlite')) }
  ok(/bỏ qua/.test(await cronBaoCaoThang(env, Date.UTC(2027, 0, 5, 1))), 'hẹn giờ: ngày 5 → bỏ qua')
  ok(/không có NV mới/.test(await cronBaoCaoThang(env, Date.UTC(2020, 1, 1, 0, 5))), 'hẹn giờ: tháng chưa có số liệu → không gửi báo cáo rỗng')
  const r1 = await cronBaoCaoThang(env, Date.UTC(2027, 0, 1, 0, 5)); ok(/tháng 2026-12/.test(r1), 'hẹn giờ 07:05 ngày 01/01 → gửi tháng 12', r1)
  const r2 = await cronBaoCaoThang(env, Date.UTC(2027, 0, 2, 0, 5)); ok(/không có NV mới/.test(r2), 'chạy bù ngày 2 không gửi trùng', r2)
}
const cs = await a('GET', '/sx/chi-so?nhom=sale'); ok(cs.s === 200 && cs.j.items.some((x) => x.k === 'sale-lg') && cs.j.items.every((x) => x.to), 'trang nhóm Sale: thẻ xanh/vàng/đỏ có link', cs.j)
