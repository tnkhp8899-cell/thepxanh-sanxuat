// Ảnh chụp tính năng đợt "giống app xe" (Sale, lãi gộp, nhóm hàng, báo cáo tháng NV, ảnh & lịch sử NV, tổng kết PDF, app NV › Hồ sơ).
// Cần npm run dev + api:local. Mật khẩu: SHOT_PASSWORD (quản trị); NV mẫu dùng mật khẩu ngẫu nhiên trong bộ nhớ, không ghi ra đâu.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { webcrypto as crypto, randomBytes } from 'node:crypto'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = `http://127.0.0.1:${DU_AN.cong.vite}${prefix()}`, API = `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, dir = new URL('../docs/screens/ui/', import.meta.url).pathname
const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell')).map((d) => `${process.env.HOME}/.cache/ms-playwright/${d}/chrome-headless-shell-linux64/chrome-headless-shell`).find((p) => fs.existsSync(p))
const enc = new TextEncoder(), kdf = async (p, u) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + u), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const call = async (tok, m, p, b) => { const r = await fetch(API + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) } }
// NV mẫu có báo cáo tháng để chụp app nhân viên
const A = (await call('', 'POST', '/login', { phone: 'admin', key: await kdf(process.env.SHOT_PASSWORD || '', 'admin'), as: 'owner' })).j.token
const ph = '06' + String(Date.now()).slice(-8), mk = randomBytes(9).toString('base64url'), mk2 = randomBytes(9).toString('base64url')
await call(A, 'POST', '/users', { name: 'Trần Văn Bình', phone: ph, key: await kdf(mk, ph), role: 'driver' })
const W = (await call('', 'POST', '/login', { phone: ph, key: await kdf(mk, ph), as: 'staff' })).j.token
await call(W, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: await kdf(mk, ph), key_moi: await kdf(mk2, ph) })
const nv = (await call(A, 'POST', '/sx/nhan-vien', { ma: 'NV-B' + ph.slice(-4), ten: 'Trần Văn Bình', sdt: ph, bo_phan: 'san-xuat', chuc_vu: 'Thợ hàn', kieu_luong: 'co-dinh', luong_co_ban: 7000000 })).j.item
const th = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7)
await call(A, 'POST', '/sx/bao-cao-nv', { thang: th, nhan_vien_ids: [nv.id] }); await call(A, 'PATCH', '/sx/nhan-vien/' + nv.id, { chuc_vu: 'Tổ trưởng hàn' })

const b = await chromium.launch({ executablePath: exe })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
await p.fill('input[name=username]', 'admin'); await p.fill('input[name=password]', process.env.SHOT_PASSWORD || '')
await p.click('button[type=submit]'); await p.waitForURL(/\/owner/, { timeout: 20000 })
const chup = async (duong, ten, vp) => { if (vp) await p.setViewportSize(vp); await p.goto(BASE + duong, { waitUntil: 'networkidle' }); await p.waitForTimeout(900); await p.screenshot({ path: `${dir}sau-${ten}.png` }); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) console.log('TRÀN NGANG', ten) }
await chup('/owner/sale', 'sale-hub'); await chup('/owner/sale-don', 'sale-don'); await chup('/owner/sale-kho/lich-su', 'sale-nhap-hang-mua')
await chup('/owner/ket-qua/lai-gop', 'lai-gop'); await chup('/owner/danh-muc-hang/nhom-hang', 'nhom-hang'); await chup('/owner/danh-muc-hang', 'ma-hang-nguon')
await chup('/owner/luong/bao-cao-nv', 'bao-cao-thang-nv'); await chup('/owner/bao-cao/tong-ket', 'tong-ket-pdf')
await chup('/owner/nhan-vien', 'nhan-vien-chi-tiet'); await p.getByRole('button', { name: 'Ảnh & lịch sử' }).first().click().catch(() => {})
await p.waitForTimeout(1200); await p.screenshot({ path: `${dir}sau-nhan-vien-lich-su.png` })
await chup('/owner/sale', 'sale-hub-dt', { width: 390, height: 844 }); await chup('/owner/ket-qua/lai-gop', 'lai-gop-dt')
if (errs.length) console.log('LỖI console:', errs.slice(0, 5))
await p.close()
// app nhân viên › Hồ sơ
const q = await b.newPage({ viewport: { width: 390, height: 844 } })
await q.goto(BASE + '/login', { waitUntil: 'networkidle' }); await q.getByRole('tab', { name: /Nhân viên/ }).click()
await q.fill('input[name=username]', ph); await q.fill('input[name=password]', mk2); await q.click('button[type=submit]')
await q.waitForURL(/\/nv/, { timeout: 20000 }).catch(() => {}); await q.goto(BASE + '/nv/ho-so', { waitUntil: 'networkidle' }); await q.waitForTimeout(1200)
await q.screenshot({ path: `${dir}sau-app-nv-ho-so.png` })
await b.close(); console.log('xong')
