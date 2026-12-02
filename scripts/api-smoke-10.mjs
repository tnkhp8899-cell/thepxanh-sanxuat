// Kiểm thử ĐỢT KANBAN / QR / ANDON / OEE: andon dừng máy (máy → dừng, chặn trùng, thẻ đỏ, chuông), đóng (máy chạy lại), OEE = A × P × Q từ sản lượng + giờ làm + năng suất chuẩn + giờ dừng,
// Pareto lý do dừng + lỗi QC (loai_loi), Kanban = đổi trạng thái lệnh. Mật khẩu: SMOKE_PASSWORD.
import { webcrypto as crypto, randomBytes } from 'node:crypto'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, pw = process.env.SMOKE_PASSWORD
if (!pw) { console.error('Thiếu SMOKE_PASSWORD'); process.exit(2) }
const enc = new TextEncoder(), stamp = Date.now()
const keyOf = async (u, p) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + u), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const call = async (tok, m, p, b) => { const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {} return { s: r.status, j, t, h: r.headers } }
const ok = (c, msg, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + msg + (!c && extra ? ' ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) process.exitCode = 1 }
const A = (await call('', 'POST', '/login', { phone: process.env.SMOKE_USER || 'admin', key: await keyOf(process.env.SMOKE_USER || 'admin', pw), as: 'owner' })).j.token
const a = (m, p, b) => call(A, m, p, b)
const hom = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
const cd = (await a('POST', '/sx/cong-doan', { ma: 'CDT' + stamp, ten: 'Đan thử ' + stamp, nang_suat_gio: 100, tru_kho: 0, thu_tu: 99 })).j.item; ok(!!cd?.id, 'công đoạn thử có năng suất chuẩn 100/giờ', cd)
const may = (await a('POST', '/sx/may', { ten: 'Máy OEE ' + stamp, cong_doan_id: cd.id, trang_thai: 'chay' })).j.item; ok(!!may?.id, 'máy thử')
const le = (await a('POST', '/sx/lenh', { so: 'LT' + stamp, so_luong: 1000, trang_thai: 'moi', ngay_bat_dau: hom })).j.item; ok(!!le?.id, 'lệnh thử')
// Kanban: kéo thẻ = đổi trạng thái lệnh
ok((await a('PATCH', '/sx/lenh/' + le.id, { trang_thai: 'dang-sx' })).j.item?.trang_thai === 'dang-sx', 'Kanban: chuyển lệnh sang Đang SX')
ok((await a('PATCH', '/sx/lenh/' + le.id, { trang_thai: 'abc' })).s === 400, 'Kanban: cột lạ → chặn')
const s1 = await a('POST', '/sx/san-luong', { lenh_id: le.id, cong_doan_id: cd.id, may_id: may.id, ngay: hom, sl_dat: 540, sl_loi: 60, gio_lam: 8 }); ok(s1.s === 201, 'báo sản lượng có máy + giờ làm', s1.j)
// andon
const a1 = await a('POST', '/sx/andon', { may_id: may.id, loai: 'dung-may', ly_do: 'Đứt dây ' + stamp, lenh_id: le.id }); ok(a1.s === 201 && a1.j.item.dung_may === 1, 'mở andon dừng máy', a1.j)
ok((await a('GET', '/sx/may/' + may.id)).j.item.trang_thai === 'dung', 'máy chuyển sang Dừng')
ok((await a('POST', '/sx/andon', { may_id: may.id, loai: 'dung-may' })).s === 409, 'báo trùng cùng máy + loại khi đang mở → chặn')
ok((await a('POST', '/sx/andon', { loai: 'dung-may' })).s === 400 && (await a('POST', '/sx/andon', { may_id: may.id, loai: 'abc' })).s === 400, 'thiếu máy / loại lạ → chặn')
const a2 = await a('POST', '/sx/andon', { loai: 'chat-luong', ly_do: 'Mắt lưới lệch', lenh_id: le.id }); ok(a2.s === 201 && a2.j.item.dung_may === 0, 'andon chất lượng (không dừng máy)')
ok((await a('GET', '/sx/andon?mo=1')).j.items.filter((x) => [a1.j.item.id, a2.j.item.id].includes(x.id)).length === 2, 'danh sách andon đang mở')
const the = (await a('GET', '/sx/chi-so?nhom=san-xuat')).j.items.find((t) => t.k === 'andon'); ok(the?.mau === 'do' && the.so >= 2, 'thẻ Andon đỏ ở nhóm Sản xuất', the)
ok((await a('GET', '/sx/thong-bao')).j.items.some((t) => t.k === 'andon'), 'chuông: andon đang mở')
ok((await a('PATCH', '/sx/andon/' + a1.j.item.id, { bat_dau: Date.now() - 2 * 3600e3 })).s === 200, 'sửa giờ bắt đầu (dừng 2 giờ)')
const x1 = await a('POST', `/sx/andon/${a1.j.item.id}/xong`, { xu_ly: 'Nối dây' }); ok(x1.s === 200 && x1.j.phut >= 119, 'đóng andon, tính số phút dừng', x1.j)
ok((await a('GET', '/sx/may/' + may.id)).j.item.trang_thai === 'chay', 'máy chạy lại khi hết sự cố dừng máy')
ok((await a('POST', `/sx/andon/${a1.j.item.id}/xong`, {})).s === 409, 'đóng lại lần 2 → chặn')
await a('POST', `/sx/andon/${a2.j.item.id}/xong`, { xu_ly: 'Chỉnh khuôn' })
// QC lỗi
ok((await a('POST', '/sx/qc', { lenh_id: le.id, ngay: hom, ket_qua: 'khong-dat', sl_kiem: 100, sl_loi: 7, loai_loi: 'Lệch mắt ' + stamp })).s === 201, 'QC có loại lỗi')
// OEE
const o = (await a('GET', `/sx/oee?tu=${hom}&den=${hom}`)).j, r = o.items?.find((x) => x.may_id === may.id)
ok(r && Math.abs(r.gio_kh - 10) < 0.05 && Math.abs(r.gio_dung - 2) < 0.05 && Math.abs(r.A - 0.8) < 0.01 && Math.abs(r.P - 0.75) < 0.01 && Math.abs(r.Q - 0.9) < 0.001 && Math.abs(r.oee - 0.54) < 0.01, 'OEE máy = 0,8 × 0,75 × 0,9 = 54%', r)
ok(o.pareto_dung.some((p) => p.ly_do === 'Đứt dây ' + stamp && Math.abs(p.gio - 2) < 0.05), 'Pareto lý do dừng (giờ)', o.pareto_dung)
ok(o.pareto_loi.some((p) => p.loai_loi === 'Lệch mắt ' + stamp && p.sl_loi === 7), 'Pareto lỗi QC theo loại lỗi')
ok((await a('GET', '/sx/oee?tu=2026-12-05&den=2026-12-01')).s === 400, 'khoảng ngày sai → chặn')
// app NV: công nhân báo andon từ xưởng
const ph = '09' + String(stamp).slice(-8), k1 = await keyOf(ph, randomBytes(9).toString('base64url')), k2 = await keyOf(ph, randomBytes(9).toString('base64url'))
await a('POST', '/users', { name: 'CN andon thử', phone: ph, key: k1, role: 'driver' }); await a('POST', '/sx/nhan-vien', { ten: 'CN andon thử ' + stamp, sdt: ph, bo_phan: 'san-xuat', mang: ['ro-da'], kieu_luong: 'sx' })
let w = (await call('', 'POST', '/login', { phone: ph, key: k1, as: 'staff' })).j.token; await call(w, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: k1, key_moi: k2 }); w = (await call('', 'POST', '/login', { phone: ph, key: k2, as: 'staff' })).j.token
const wa = await call(w, 'POST', '/sx/toi/andon', { may_id: may.id, loai: 'thieu-vat-tu', ly_do: 'Hết dây 2.7' }); ok(wa.s === 201 && wa.j.item.dung_may === 1, 'app NV: báo thiếu vật tư (dừng máy)', wa.j)
ok((await call(w, 'GET', '/sx/toi/andon')).j.items.some((x) => x.id === wa.j.item.id), 'app NV: thấy sự cố mình báo')
ok((await call(w, 'POST', `/sx/andon/${wa.j.item.id}/xong`, {})).s === 403, 'app NV: không tự đóng sự cố (quản lý đóng)')
await a('POST', `/sx/andon/${wa.j.item.id}/xong`, { xu_ly: 'Cấp dây' })
// dọn
await a('PATCH', '/sx/lenh/' + le.id, { trang_thai: 'huy' }); await a('PATCH', '/sx/may/' + may.id, { trang_thai: 'thanh-ly' })
