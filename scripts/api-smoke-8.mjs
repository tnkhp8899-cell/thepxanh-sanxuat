// Kiểm thử ĐỢT HỒ SƠ PHÁP LÝ & AN TOÀN: nhóm mặc định, hồ sơ PCCC/giấy tờ + hạn, kiểm định máy, nối đất xưởng, HĐLĐ/khám SK NV,
// BHLĐ, tai nạn, trang gom hạn, BHXH báo tăng, file PDF đính kèm, quyền (kế toán mẫu chưa có quyền Hồ sơ pháp lý). Mật khẩu: SMOKE_PASSWORD.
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
const ngay = (n) => new Date(Date.now() + 7 * 3600e3 + n * 864e5).toISOString().slice(0, 10)
const nhom = (await a('GET', '/sx/ho-so-nhom')).j.items; ok(nhom.length >= 10 && nhom.some((n) => n.loai === 'pccc') && nhom.some((n) => n.loai === 'moi-truong'), 'nhóm hồ sơ mặc định tự tạo (PCCC, giấy tờ, môi trường)', nhom.length)
const pccc = nhom.find((n) => n.loai === 'pccc'), gt = nhom.find((n) => n.loai === 'giay-to')
const h1 = await a('POST', '/sx/ho-so', { nhom_id: pccc.id, ten: 'Bình CO2 xưởng ' + stamp, ngay_het_han: ngay(10), so_luong: 12, vi_tri: 'Cửa xưởng' }); ok(h1.s === 201, 'thêm hồ sơ PCCC (bình, hạn 10 ngày nữa)', h1.j)
const h2 = await a('POST', '/sx/ho-so', { nhom_id: gt.id, ten: 'GP xả thải cũ ' + stamp, ngay_het_han: ngay(-3) }); ok(h2.s === 201, 'thêm giấy tờ đã quá hạn', h2.j)
const h3 = await a('POST', '/sx/ho-so', { nhom_id: gt.id, ten: 'ĐKKD ' + stamp, ngay_het_han: ngay(400) }); ok(h3.s === 201, 'thêm giấy tờ còn hạn xa')
const may = (await a('GET', '/sx/may')).j.items[0]; ok((await a('PATCH', '/sx/may/' + encodeURIComponent(may.id), { kiem_dinh_han: ngay(20), kiem_dinh_so: 'KĐ-' + stamp })).s === 200, 'kiểm định máy gắn vào Máy móc (không trùng mục)')
const nv = (await a('POST', '/sx/nhan-vien', { ten: 'NV an toàn ' + stamp, bo_phan: 'san-xuat', kieu_luong: 'sx', dong_bhxh: 1, hd_loai: 'xac-dinh', hd_den: ngay(5), kham_sk_han: ngay(-1), at_nhom: '3', at_han: ngay(25) })).j.item
ok(nv?.hd_den === ngay(5) && nv?.at_nhom === '3', 'HĐLĐ / khám SK / huấn luyện lưu trên hồ sơ NV', nv)
const hh = (await a('GET', '/sx/het-han')).j, ten = hh.items.map((x) => x.ten).join('|')
ok(ten.includes('Bình CO2 xưởng ' + stamp) && ten.includes('GP xả thải cũ ' + stamp) && !ten.includes('ĐKKD ' + stamp), 'trang hạn: có sắp hết + quá hạn, không có hạn xa', hh.items.length)
ok(hh.items.find((x) => x.ten.includes('GP xả thải cũ ' + stamp))?.muc === 'qua-han' && hh.items[0].con <= hh.items[hh.items.length - 1].con, 'quá hạn đánh dấu đỏ, xếp theo số ngày còn')
ok(hh.items.some((x) => x.nguon === 'may' && x.ten.includes(may.ma)) && hh.items.filter((x) => x.nguon === 'nhan-vien' && x.ten.includes('NV an toàn ' + stamp)).length === 3, 'gom hạn từ Máy móc + hồ sơ NV (HĐ, khám SK, huấn luyện)')
ok(hh.bhxh.tang.some((x) => x.id === nv.id), 'NV đóng BHXH chưa có số sổ → cần báo tăng')
ok((await a('GET', '/sx/het-han?tat_ca=1')).j.items.some((x) => x.ten.includes('ĐKKD ' + stamp)), 'tuỳ chọn cả hạn còn xa')
const b = await a('POST', '/sx/bhld', { nhan_vien_id: nv.id, ngay: ngay(0), vat_tu: 'Găng tay', so_luong: 2, han_thay: ngay(3) }); ok(b.s === 201, 'cấp phát BHLĐ', b.j)
const tn = await a('POST', '/sx/tai-nan', { nhan_vien_id: nv.id, ngay: ngay(0), mo_ta: 'Kẹp tay nhẹ', muc_do: 'nhe', so_ngay_nghi: 1 }); ok(tn.s === 201, 'ghi sổ tai nạn', tn.j)
ok((await a('POST', '/sx/tai-nan', { nhan_vien_id: nv.id, ngay: ngay(0), mo_ta: 'x', muc_do: 'abc' })).s === 400, 'mức độ tai nạn sai → chặn')
const the = (await a('GET', '/sx/chi-so?nhom=ho-so')).j.items; ok(the.length === 4 && the.find((t) => t.k === 'qua-han')?.mau === 'do', '4 thẻ Hồ sơ pháp lý, quá hạn = đỏ', the)
ok((await a('GET', '/sx/trang-so?trang=ho-so-pl')).j.items.length === 4, 'StatRow trang Hồ sơ pháp lý 4 thẻ')
ok((await a('GET', '/sx/thong-bao')).j.items.some((t) => t.k === 'het-han'), 'chuông: hồ sơ sắp hết hạn')
// file PDF
const mid = 'tp' + randomBytes(6).toString('hex'), pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF')
ok((await call(A, 'PUT', '/media/' + mid, null, { type: 'application/pdf', body: pdf })).s === 201, 'tải PDF lên máy chủ')
ok((await call(A, 'PUT', '/media/x' + mid, null, { type: 'application/pdf', body: Buffer.from('<html>') })).s === 400, 'PDF giả (không có %PDF-) → chặn')
ok((await call(A, 'PUT', '/media/y' + mid, null, { type: 'text/html', body: Buffer.from('<html>') })).s === 400, 'file HTML → chặn')
const t1 = await a('POST', '/sx/tep', { bang: 'ho-so', ban_ghi_id: h1.j.item.id, ten: 'phuong-an.pdf', media_id: mid, mime: 'application/pdf', kich_thuoc: pdf.length }); ok(t1.s === 201, 'đính kèm PDF vào hồ sơ', t1.j)
ok((await a('GET', `/sx/tep?bang=ho-so&id=${h1.j.item.id}`)).j.items.length === 1, 'danh sách file của hồ sơ')
ok((await a('POST', '/sx/tep', { bang: 'ho-so', ban_ghi_id: h1.j.item.id, ten: 'x', media_id: 'khongco' + stamp })).s === 409, 'đính kèm file chưa tải lên → chặn')
const g = await fetch(BASE + '/media/' + mid, { headers: { authorization: 'Bearer ' + A } }); ok(g.status === 200 && g.headers.get('content-security-policy') === 'sandbox', 'tải PDF về: có CSP sandbox')
// quyền: kế toán mẫu (chưa được cấp Hồ sơ pháp lý) không xem được hồ sơ, vẫn xem được hạn của NV
const sdt = '05' + String(stamp).slice(-8), mk = randomBytes(9).toString('base64url')
const nh = await a('POST', '/tai-khoan/nhap', { rows: [{ ten: 'KT hồ sơ thử', sdt, vai_tro: 'ke-toan', bo_phan: 'van-phong', key: await keyOf(sdt, mk) }] })
const vt = Object.fromEntries((await a('GET', '/sx/phan-quyen')).j.vai_tro.map((v) => [v.ma, v])); await a('POST', '/sx/phan-quyen/gan', { user_id: nh.j.items[0].user_id, vai_tro_id: vt['ke-toan'].id })
let kt = (await call('', 'POST', '/login', { phone: sdt, key: await keyOf(sdt, mk), as: 'owner' })).j.token; const k2 = await keyOf(sdt, randomBytes(9).toString('base64url')); await call(kt, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: await keyOf(sdt, mk), key_moi: k2 }); kt = (await call('', 'POST', '/login', { phone: sdt, key: k2, as: 'owner' })).j.token
ok((await call(kt, 'GET', '/sx/ho-so')).s === 403, 'kế toán mẫu: không xem Hồ sơ pháp lý (giữ nguyên quyền kế toán)')
ok((await call(kt, 'GET', `/sx/tep?bang=ho-so&id=${h1.j.item.id}`)).s === 403, 'kế toán: không xem file của hồ sơ pháp lý')
const hk = (await call(kt, 'GET', '/sx/het-han')).j; ok(hk && !hk.items.some((x) => x.nguon === 'giay-to') && hk.items.some((x) => x.nguon === 'nhan-vien'), 'kế toán: trang hạn chỉ thấy phần mình có quyền (NV), không thấy giấy tờ', hk)
