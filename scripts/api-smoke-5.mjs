// Kiểm thử gán công nhân theo lệnh / sản phẩm / công đoạn / máy + giờ làm → giá thành thật từng lệnh, "Ai làm gì", lương chia theo việc thật.
// Mật khẩu: SMOKE_PASSWORD; tài khoản thử sinh ngẫu nhiên, không in ra.
import { webcrypto as crypto, randomBytes } from 'node:crypto'
import path from 'node:path'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, pw = process.env.SMOKE_PASSWORD
if (!pw) { console.error('Thiếu SMOKE_PASSWORD'); process.exit(2) }
const enc = new TextEncoder(), stamp = Date.now()
const keyOf = async (u, p) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + u), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const call = async (tok, m, p, b) => { const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j = {}; try { j = JSON.parse(t) } catch {} return { s: r.status, j } }
const ok = (c, msg, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + msg + (!c && extra ? ' ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) process.exitCode = 1 }
const A = (await call('', 'POST', '/login', { phone: process.env.SMOKE_USER || 'admin', key: await keyOf(process.env.SMOKE_USER || 'admin', pw), as: 'owner' })).j.token
const a = (m, p, b) => call(A, m, p, b)
const homNay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), thang = homNay.slice(0, 7)
// công nhân thử (lương công 300.000 đ/ngày)
const ph = '05' + String(stamp).slice(-8), mk = randomBytes(9).toString('base64url'), mk2 = randomBytes(9).toString('base64url')
await a('POST', '/users', { name: 'Công nhân gán lệnh', phone: ph, key: await keyOf(ph, mk), role: 'driver' })
let W = (await call('', 'POST', '/login', { phone: ph, key: await keyOf(ph, mk), as: 'staff' })).j.token
await call(W, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: await keyOf(ph, mk), key_moi: await keyOf(ph, mk2) })
W = (await call('', 'POST', '/login', { phone: ph, key: await keyOf(ph, mk2), as: 'staff' })).j.token
const nv = (await a('POST', '/sx/nhan-vien', { ma: 'NV-G' + stamp, ten: 'Công nhân gán lệnh', sdt: ph, bo_phan: 'san-xuat', kieu_luong: 'sx', luong_ngay: 300000, mang: ['ro-da'] })).j.item
const ccT = await a('POST', '/sx/cham-cong', { nhan_vien_id: nv.id, ngay: homNay, vao: '07:00', ra: '17:00', cong: 1 }); ok(ccT.s === 201, 'chấm 1 công cho công nhân thử', ccT.j)
// 2 lệnh có sản phẩm + 1 máy có chi phí giờ
const qc = (await a('GET', '/sx/quy-cach')).j.items[0], sp = (await a('GET', '/sx/san-pham')).j.items[0]
const l1 = (await a('POST', '/sx/lenh', { so: 'LG1-' + stamp, quy_cach_id: qc.id, san_pham_id: sp.id, so_luong: 20 })).j.item
const l2 = (await a('POST', '/sx/lenh', { so: 'LG2-' + stamp, quy_cach_id: qc.id, san_pham_id: sp.id, so_luong: 20 })).j.item
const may = (await a('POST', '/sx/may', { ma: 'MG-' + stamp, ten: 'Máy thử giá thành', trang_thai: 'chay', chi_phi_gio: 10000 })).j.item
ok(may?.chi_phi_gio === 10000, 'máy có chi phí/giờ', may)
const cdKhongTru = (await a('GET', '/sx/cong-doan')).j.items.find((c) => !c.tru_kho)
// app NV: danh sách lệnh có sản phẩm, công đoạn, máy
const tl = await call(W, 'GET', '/sx/toi/lenh'); ok(tl.s === 200 && tl.j.items.some((x) => x.id === l1.id && x.sp_ma) && tl.j.cong_doan?.length && tl.j.may?.some((x) => x.id === may.id), 'app NV: lệnh kèm sản phẩm + danh mục công đoạn, máy', tl.j.items?.[0])
ok((await call(W, 'POST', '/sx/toi/san-luong', { lenh_id: l1.id, sl_dat: 1, gio_lam: 30 })).s === 400, 'giờ làm > 24 → chặn')
ok((await call(W, 'POST', '/sx/toi/san-luong', { lenh_id: l1.id, sl_dat: 1, may_id: 'khong-co' })).s === 404, 'máy không tồn tại → chặn')
const b1 = await call(W, 'POST', '/sx/toi/san-luong', { lenh_id: l1.id, sl_dat: 4, kg_can: 40, may_id: may.id, gio_lam: 6 }); ok(b1.s === 201 && b1.j.item.may_id === may.id && b1.j.item.gio_lam === 6 && b1.j.item.nhan_vien_id === nv.id, 'NV báo SL: lệnh + máy + 6 giờ', b1.j)
const b2 = await call(W, 'POST', '/sx/toi/san-luong', { lenh_id: l2.id, sl_dat: 2, kg_can: 20, cong_doan_id: cdKhongTru?.id, gio_lam: 2 }); ok(b2.s === 201 && b2.j.item.cong_doan_id === (cdKhongTru?.id ?? null), 'NV báo SL lệnh 2: chọn công đoạn + 2 giờ', b2.j)
// quản lý báo thay, gán người
const b3 = await a('POST', '/sx/san-luong', { lenh_id: l2.id, ngay: homNay, sl_dat: 1, nhan_vien_id: nv.id, gio_lam: 0.5 }); ok(b3.s === 201 && b3.j.item.nhan_vien_id === nv.id, 'quản lý báo thay, gán công nhân', b3.j)
// giá thành theo lệnh
const gt = await a('GET', `/sx/gia-thanh?thang=${thang}&theo=lenh`); const g1 = gt.j.items?.find((x) => x.key === l1.id), g2 = gt.j.items?.find((x) => x.key === l2.id)
ok(g1 && g2 && g1.tt_may === 60000 && g2.tt_may === 0, 'chi phí máy vào đúng lệnh: 6 giờ × 10.000 đ', { g1, g2 })
ok(g1.tt_luong > 0 && g2.tt_luong > 0 && Math.abs(g1.tt_luong / g2.tt_luong - 6 / 2.5) < 0.05, 'lương công chia theo giờ làm thật (6 : 2,5)', { a: g1.tt_luong, b: g2.tt_luong })
ok(g1.dinh_muc > 0 && ['xanh', 'vang', 'do'].includes(g1.mau) && g1.gia_dv > 0, 'lệnh có định mức, thực tế, màu lệch, giá/đơn vị', g1)
ok((await a('GET', `/sx/gia-thanh?thang=${thang}&theo=san-pham`)).j.items?.some((x) => x.key === sp.id), 'giá thành theo sản phẩm')
ok((await a('GET', `/sx/gia-thanh?thang=${thang}&theo=hang-muc`)).j.items?.some((x) => x.key === 'ro-da'), 'giá thành theo hạng mục')
ok((await a('GET', '/sx/gia-thanh?thang=2026-13x')).s === 400, 'tháng sai → chặn')
// ai làm gì
const ai = await a('GET', `/sx/ai-lam-gi?tu=${homNay}&den=${homNay}&nv=${nv.id}`)
ok(ai.j.items?.length === 3 && ai.j.items.some((r) => r.may === may.ma && r.gio_lam === 6 && r.sp_ma) && ai.j.theo_nguoi?.[0]?.lenh === 2, 'Ai làm gì: 3 lần báo, 2 lệnh, có máy + giờ + sản phẩm', ai.j.theo_nguoi)
ok((await call(W, 'GET', '/sx/gia-thanh?thang=' + thang)).s === 403 && (await call(W, 'GET', `/sx/ai-lam-gi?tu=${homNay}&den=${homNay}`)).s === 403, 'công nhân không xem giá thành / ai làm gì (403)')
ok((await a('GET', '/sx/trang-so?trang=bao-cao&tab=gia-thanh')).j.items?.length >= 3, 'thẻ số tab Giá thành')
ok((await a('GET', '/sx/trang-so?trang=bao-cao&tab=ai-lam-gi')).j.items?.length >= 3, 'thẻ số tab Ai làm gì')
// tỷ lệ hạng mục theo việc thật (dùng khi phân bổ lương vào lãi lỗ)
if (!process.env.BASE) {
  const { D1 } = await import('../server-node/d1.mjs'), { tyLeViec, tyLeNv } = await import('../server/gia-thanh.js')
  const env = { DB: new D1(path.resolve(import.meta.dirname, '../server-node/data/db.sqlite')) }
  const v = await tyLeViec(env, nv.tenant_id || (await a('GET', '/sx/quyen-cua-toi')).j.tenant_id || 'x', thang)
  const tl2 = Object.values(v).length ? tyLeNv(v, nv.id, '["nhap-khau"]') : null
  ok(!tl2 || (tl2.length === 1 && tl2[0][0] === 'ro-da' && Math.abs(tl2[0][1] - 1) < 1e-9), 'người có báo việc: chia theo việc thật (ro-da 100%), bỏ qua hạng mục chính', tl2)
  ok(tyLeNv({}, 'khong-bao', '["nhap-khau"]')[0][0] === 'nhap-khau', 'không có báo việc → dùng hạng mục chính')
}
