// Tạo 1 nhân viên mẫu trên API CỤC BỘ để chụp ảnh app /nv. Chỉ chạy với 127.0.0.1. Mật khẩu lấy từ biến môi trường.
//   SMOKE_PASSWORD='…' SHOT_NV_PASSWORD='…' node scripts/demo-nv.mjs
import { webcrypto as crypto } from 'node:crypto'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, pw = process.env.SMOKE_PASSWORD, nvPw = process.env.SHOT_NV_PASSWORD, PH = process.env.SHOT_NV_PHONE || '0900000001'
if (!pw || !nvPw) { console.error('Thiếu SMOKE_PASSWORD / SHOT_NV_PASSWORD'); process.exit(2) }
const enc = new TextEncoder()
const kdf = async (p, u) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + u), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
let tok = ''
const call = async (m, p, b) => { const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) } }
tok = (await call('POST', '/login', { phone: 'admin', key: await kdf(pw, 'admin'), as: 'owner' })).j.token
const u = await call('POST', '/users', { name: 'Nguyễn Văn An', phone: PH, key: await kdf(nvPw, PH), role: 'driver' })
const nvs = (await call('GET', '/sx/nhan-vien')).j.items
let nv = nvs.find((x) => x.sdt === PH)
if (!nv) nv = (await call('POST', '/sx/nhan-vien', { ma: 'NV001', ten: 'Nguyễn Văn An', sdt: PH, bo_phan: 'san-xuat', chuc_vu: 'Công nhân hàn', mang: ['san-xuat'], kieu_luong: 'sx', luong_ngay: 300000, user_id: u.j.item?.id ?? u.j.user?.id })).j.item
const lenh = (await call('GET', '/sx/lenh')).j.items.find((l) => ['moi', 'da-duyet', 'dang-sx'].includes(l.trang_thai)), cd = (await call('GET', '/sx/cong-doan')).j.items[0]
const ngay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
if (lenh) await call('POST', '/sx/giao-viec', { ngay, nhan_vien_id: nv.id, lenh_id: lenh.id, cong_doan_id: cd?.id, sl_giao: 40, trang_thai: 'giao' })
await call('POST', '/sx/giao-viec', { ngay, nhan_vien_id: nv.id, tieu_de: 'Vệ sinh máy đan cuối ca', trang_thai: 'giao' })
console.log('Nhân viên mẫu:', nv.ma, PH)
