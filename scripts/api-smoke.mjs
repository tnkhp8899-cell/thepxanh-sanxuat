// Kiểm thử nhanh API cục bộ (npm run api:local trước). Mật khẩu lấy từ biến SMOKE_PASSWORD, không ghi trong mã.
//   SMOKE_PASSWORD='…' [SMOKE_USER=admin] [BASE=http://127.0.0.1:3820/thepxanh/api] node scripts/api-smoke.mjs
import { webcrypto as crypto } from 'node:crypto'
const BASE = process.env.BASE || 'http://127.0.0.1:3820/thepxanh/api', user = process.env.SMOKE_USER || 'admin', pw = process.env.SMOKE_PASSWORD
if (!pw) { console.error('Thiếu SMOKE_PASSWORD'); process.exit(2) }
const enc = new TextEncoder()
const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits'])
const key = Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('thepxanh-sx:v1:' + user), iterations: 100_000 }, k, 256)).toString('base64')
const stamp = Date.now()
let tok = ''
const call = async (m, p, b) => { const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t } ; return { s: r.status, j } }
const ok = (c, msg, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + msg + (!c && extra ? ' ' + JSON.stringify(extra) : '')); if (!c) process.exitCode = 1 }
const bad = await call('POST', '/login', { phone: user, key: Buffer.from('x'.repeat(32)).toString('base64') }); ok(bad.s === 401, 'sai mật khẩu → 401')
const lg = await call('POST', '/login', { phone: user, key, as: 'owner' }); ok(lg.s === 200, 'đăng nhập quản trị'); tok = lg.j.token
const md = await call('POST', '/sx/ma-day', { ma: 'D2.7-MK-T-'+Date.now(), duong_kinh_mm: 2.7, loai_ma: 'MK' }); ok(md.s === 201, 'tạo mã dây', md)
const md2 = await call('POST', '/sx/ma-day', { ma: 'D3.4-MK-T-'+Date.now(), duong_kinh_mm: 3.4, loai_ma: 'MK' })
await call('POST', '/sx/kho-day', { ngay: '2026-12-01', loai: 'nhap', ma_day_id: md.j.item.id, kg: 1000, don_gia: 20000 })
const n2 = await call('POST', '/sx/kho-day', { ngay: '2026-12-02', loai: 'nhap', ma_day_id: md.j.item.id, kg: 1000, don_gia: 22000 }); ok(n2.j.item?.gia_bq_sau === 21000, 'giá BQ di động = 21.000')
await call('POST', '/sx/kho-day', { ngay: '2026-12-02', loai: 'nhap', ma_day_id: md2.j.item.id, kg: 500, don_gia: 21000 })
const qc = await call('POST', '/sx/quy-cach', { ma: 'RD-2x1x1-T-'+stamp, ten: 'Rọ đá 2x1x1 (thử)', nhom: 'ro-da', dai_m: 2, rong_m: 1, cao_m: 1, mat_luoi: '8x10' }); ok(qc.s === 201, 'tạo quy cách', qc)
await call('POST', '/sx/dinh-muc', { quy_cach_id: qc.j.item.id, vai_tro: 'luoi', ma_day_id: md.j.item.id, kg_dv: 10 })
await call('POST', '/sx/dinh-muc', { quy_cach_id: qc.j.item.id, vai_tro: 'vien', ma_day_id: md2.j.item.id, kg_dv: 2 })
const le = await call('POST', '/sx/lenh', { so: 'LSX-T-' + Date.now(), quy_cach_id: qc.j.item.id, so_luong: 50 }); ok(le.s === 201, 'tạo lệnh SX')
const sl = await call('POST', '/sx/san-luong', { lenh_id: le.j.item.id, ngay: '2026-12-02', ca: 'Ca 1', sl_dat: 5 }); ok(sl.s === 201 && sl.j.tieu_hao.length === 2, 'báo sản lượng tự tách tiêu hao 2 mã dây')
const ton = await call('GET', '/sx/ton-day'); ok(ton.j.items.find((x) => x.ma === md.j.item.ma)?.ton_kg === 1950, 'tồn D2.7 còn 1.950 kg')
const gop = await call('GET', '/sx/ton-day?gop=loai-ma'); ok(gop.j.items.some((x) => x.loai_ma === 'MK'), 'gộp tồn theo loại mạ')
const lh = await call('POST', '/sx/san-pham', { ma: 'LH-4.0-100x100-ĐP', ten: 'Lưới hàn 4.0 ô 100x100', nhom: 'Lưới hàn' }); ok(lh.s === 400, 'lưới hàn chưa gắn quy cách → bị chặn')
const kh = await call('POST', '/sx/khach', { ma: 'KH-T-' + Date.now(), ten: 'Khách thử', sale_id: 'sale-A' })
const dh = await call('POST', '/sx/don-hang', { so: 'DH-T-' + Date.now(), ngay: '2026-12-02', khach_id: kh.j.item.id, sale_id: 'gia-mao' }); ok(dh.j.item?.sale_id === 'sale-A', 'đơn tự lấy sale của khách (bỏ qua sale máy khách gửi)')
await call('PATCH', '/sx/khach/' + kh.j.item.id, { sale_id: 'sale-B' })
const dh2 = await call('GET', '/sx/don-hang/' + dh.j.item.id); ok(dh2.j.item.sale_id === 'sale-A', 'đổi sale khách → đơn cũ giữ sale cũ')
const gcK = await call('POST', '/sx/khach', { ma: 'GC-T-' + Date.now(), ten: 'Khách gia công thử' })
await call('POST', '/sx/gc-so', { khach_id: gcK.j.item.id, ma_day_id: md.j.item.id, ngay: '2026-12-02', loai: 'nhan', kg: 40 })
const leGc = await call('POST', '/sx/lenh', { so: 'LGC-T-' + Date.now(), quy_cach_id: qc.j.item.id, so_luong: 5, gia_cong: 1, khach_gc_id: gcK.j.item.id })
await call('POST', '/sx/san-luong', { lenh_id: leGc.j.item.id, ngay: '2026-12-02', sl_dat: 5 })
const so = await call('GET', '/sx/so-gc?khach=' + gcK.j.item.id); ok(so.j.items.find((x) => x.ma_day === md.j.item.ma)?.canh_bao === 'thieu', 'sổ gia công: dùng 50 kg > nhận 40 kg → cảnh báo thiếu')
const ton2 = await call('GET', '/sx/ton-day'); ok(ton2.j.items.find((x) => x.ma === md.j.item.ma)?.ton_kg === 1950, 'lệnh gia công không trừ kho công ty')
const csv = await call('GET', '/sx/xuat-hoa-don?tu=2026-12-01&den=2026-12-31'); ok(csv.s === 200, 'xuất CSV cho phần mềm hoá đơn')
const rl = []; for (let i = 0; i < 7; i++) rl.push((await call('POST', '/login', { phone: 'khongco', key })).s); ok(rl.includes(429), 'giới hạn số lần đăng nhập sai (429)')
