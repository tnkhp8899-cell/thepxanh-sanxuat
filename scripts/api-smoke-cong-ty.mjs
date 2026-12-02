// Kiểm thử ĐA CÔNG TY: công ty = tenant; phiên gắn công ty đang chọn; dữ liệu mỗi công ty tách riêng; hợp nhất cho chủ;
// người ngoài công ty không vào được; thành viên từ công ty khác; ẩn công ty. Mật khẩu: SMOKE_PASSWORD; tài khoản thử sinh ngẫu nhiên, không in ra.
import { webcrypto as crypto, randomBytes } from 'node:crypto'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, pw = process.env.SMOKE_PASSWORD
if (!pw) { console.error('Thiếu SMOKE_PASSWORD'); process.exit(2) }
const enc = new TextEncoder(), stamp = Date.now(), TH = '2025-06'
const keyOf = async (u, p) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + u), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const call = async (tok, m, p, b) => { const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t } return { s: r.status, j } }
const ok = (c, msg, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + msg + (!c && extra ? ' ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) process.exitCode = 1 }
const U = process.env.SMOKE_USER || 'admin', dangNhap = async () => (await call('', 'POST', '/login', { phone: U, key: await keyOf(U, pw), as: 'owner' })).j.token
let A = await dangNhap()
const me0 = (await call(A, 'GET', '/me')).j, GOC = me0.user.tenantId
const ds0 = (await call(A, 'GET', '/cong-ty')).j; ok(ds0.items?.some((c) => c.id === GOC) && ds0.hien_tai === GOC, 'danh sách công ty có công ty gốc', ds0)
// dữ liệu công ty gốc
const qA = (await call(A, 'POST', '/sx/quy', { ma: 'QA-' + stamp, ten: 'Quỹ công ty gốc' })).j.item
const nvA = (await call(A, 'POST', '/sx/nhan-vien', { ma: 'NA' + stamp, ten: 'NV gốc', bo_phan: 'van-phong', kieu_luong: 'co-dinh' })).j.item
ok(qA && nvA && JSON.parse(nvA.mang)[0] === 'ro-da', 'NV không chọn hạng mục → tự gán hạng mục chính Rọ đá', nvA)
ok((await call(A, 'POST', '/sx/nhan-vien', { ma: 'NX' + stamp, ten: 'NV lỗi', bo_phan: 'van-phong', kieu_luong: 'co-dinh', mang: '[]' })).s === 400, 'NV phải có hạng mục chính')
// kế toán của công ty gốc
const kt = { ten: 'KT thử đa công ty', sdt: '06' + String(stamp).slice(-8), vai_tro: 'ke-toan', bo_phan: 'van-phong', mk: randomBytes(9).toString('base64url') }
kt.key = await keyOf(kt.sdt, kt.mk)
const nh = await call(A, 'POST', '/tai-khoan/nhap', { rows: [{ ten: kt.ten, sdt: kt.sdt, vai_tro: kt.vai_tro, bo_phan: kt.bo_phan, key: kt.key }] }); ok(nh.j.tao === 1, 'tạo tài khoản kế toán thử', nh.j)
kt.tok = (await call('', 'POST', '/login', { phone: kt.sdt, key: kt.key, as: 'owner' })).j.token
const k2 = await keyOf(kt.sdt, randomBytes(9).toString('base64url')); await call(kt.tok, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: kt.key, key_moi: k2 }); kt.key = k2
// thêm công ty B
const B = (await call(A, 'POST', '/cong-ty', { ten: 'Công ty thử ' + stamp, mst: '' })).j.item; ok(B?.id && B.id !== GOC, 'chủ thêm công ty mới', B)
ok((await call(kt.tok, 'POST', '/cong-ty', { ten: 'Không được' })).s === 403, 'kế toán không thêm được công ty')
ok((await call(kt.tok, 'POST', '/cong-ty/chon', { id: B.id })).s === 403, 'kế toán chưa được thêm → không vào được công ty B')
ok(!(await call(kt.tok, 'GET', '/cong-ty')).j.items?.some((c) => c.id === B.id), 'kế toán không thấy công ty B trong danh sách')
ok((await call(kt.tok, 'GET', '/cong-ty/hop-nhat')).s === 403, 'kế toán không xem được hợp nhất')
// chủ chuyển sang B
const ch = await call(A, 'POST', '/cong-ty/chon', { id: B.id }); const TB = ch.j.token
ok(ch.s === 200 && ch.j.user.tenantId === B.id && ch.j.user.role === 'owner', 'chủ chuyển sang công ty B (phiên mới, vẫn là chủ)', ch.j)
ok((await call(A, 'GET', '/me')).s === 401, 'phiên cũ hết hiệu lực sau khi đổi công ty')
const qb = (await call(TB, 'GET', '/sx/quy')).j.items || []; ok(!qb.some((x) => x.id === qA.id), 'công ty B không thấy quỹ của công ty gốc')
ok(!((await call(TB, 'GET', '/sx/nhan-vien')).j.items || []).some((x) => x.id === nvA.id), 'công ty B không thấy nhân viên công ty gốc')
ok((await call(TB, 'GET', '/sx/quy/' + qA.id)).s === 404, 'mở quỹ công ty gốc theo id từ công ty B → không thấy')
ok((await call(TB, 'PATCH', '/sx/quy/' + qA.id, { ten: 'sửa trộm' })).s === 404, 'sửa quỹ công ty gốc từ công ty B → không được')
const qB = (await call(TB, 'POST', '/sx/quy', { ma: 'QB-' + stamp, ten: 'Quỹ công ty B', so_du_dau: 5_000_000 })).j.item
const nvB = (await call(TB, 'POST', '/sx/nhan-vien', { ma: 'NB' + stamp, ten: 'NV công ty B', bo_phan: 'van-phong', kieu_luong: 'co-dinh', mang: '["nhap-khau"]' })).j.item
await call(TB, 'POST', '/sx/thu-chi', { ngay: TH + '-05', loai: 'thu', hang_muc: 'thu-khac', quy_id: qB.id, so_tien: 2_000_000, mang: 'nhap-khau', noi_dung: 'Thu thử công ty B' })
ok(qB && nvB, 'tạo quỹ + NV + phiếu thu ở công ty B')
const kqB = (await call(TB, 'GET', '/sx/kqkd?thang=' + TH)).j; ok(kqB.mang?.some((m) => m.id === 'nhap-khau'), 'KQKD công ty B có hạng mục riêng', kqB)
// về công ty gốc: không thấy dữ liệu B
A = (await call(TB, 'POST', '/cong-ty/chon', { id: GOC })).j.token
ok(!((await call(A, 'GET', '/sx/quy')).j.items || []).some((x) => x.id === qB.id), 'công ty gốc không thấy quỹ công ty B')
ok((await call(TB, 'GET', '/me')).s === 401, 'phiên công ty B hết hiệu lực khi đổi về')
// hợp nhất
const hn = (await call(A, 'GET', '/cong-ty/hop-nhat?thang=' + TH)).j, iB = hn.items?.find((c) => c.id === B.id)
ok(hn.items?.some((c) => c.id === GOC) && iB && iB.quy === 7_000_000 && hn.tong.quy === hn.items.reduce((a, c) => a + c.quy, 0), 'hợp nhất: mọi công ty + tổng = cộng từng công ty', hn)
ok(iB?.hang_muc?.some((h) => h.id === 'nhap-khau'), 'hợp nhất: xem từng hạng mục của công ty')
// thành viên từ công ty khác
ok((await call(A, 'POST', `/cong-ty/${B.id}/thanh-vien`, { phone: '0999999999', role: 'accountant' })).s === 404, 'không thêm được tài khoản ngoài nhóm công ty')
ok((await call(A, 'POST', `/cong-ty/${B.id}/thanh-vien`, { phone: kt.sdt, role: 'accountant', mang: ['nhap-khau'] })).s === 201, 'chủ thêm kế toán vào công ty B (chỉ hạng mục Nhập khẩu)')
const kb = await call(kt.tok, 'POST', '/cong-ty/chon', { id: B.id }); const KB = kb.j.token
ok(kb.s === 200 && kb.j.user.role === 'accountant', 'kế toán vào được công ty B', kb.j)
ok(JSON.stringify((await call(KB, 'GET', '/sx/quyen-cua-toi')).j.mang) === '["nhap-khau"]', 'quyền ở công ty B: chỉ hạng mục Nhập khẩu')
const nvKb = (await call(KB, 'GET', '/sx/nhan-vien')).j.items || []
ok(nvKb.some((x) => x.id === nvB.id) && !nvKb.some((x) => x.id === nvA.id), 'kế toán ở công ty B chỉ thấy NV công ty B')
ok((await call(KB, 'POST', '/cong-ty', { ten: 'x' })).s === 403, 'thành viên kế toán không quản lý công ty')
ok((await call(A, 'DELETE', `/cong-ty/${B.id}/thanh-vien/${nh.j.items[0].user_id}`)).s === 200 && (await call(KB, 'GET', '/me')).s === 401, 'bỏ quyền → phiên công ty B của kế toán hết hiệu lực')
// ẩn công ty
ok((await call(A, 'DELETE', '/cong-ty/' + GOC)).s === 409, 'không ẩn được công ty gốc')
ok((await call(A, 'DELETE', '/cong-ty/' + B.id)).s === 200 && !(await call(A, 'GET', '/cong-ty')).j.items.some((c) => c.id === B.id), 'ẩn công ty B (dữ liệu giữ nguyên)')
ok((await call(A, 'POST', '/cong-ty/chon', { id: B.id })).s === 403, 'công ty đã ẩn không vào được')
await call(A, 'PATCH', '/users/' + nh.j.items[0].user_id, { active: false })   // khoá tài khoản thử
