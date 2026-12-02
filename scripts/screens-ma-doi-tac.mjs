// Ảnh chụp đợt "mã tự sinh + khách/NCC gắn nhiều hạng mục". Cần npm run dev + api:local. SHOT_USER/SHOT_PASSWORD: tài khoản quản trị (không ghi ra đâu).
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = `http://127.0.0.1:${DU_AN.cong.vite}${prefix()}`, dir = new URL('../docs/screens/ma-doi-tac/', import.meta.url).pathname
const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell')).map((d) => `${process.env.HOME}/.cache/ms-playwright/${d}/chrome-headless-shell-linux64/chrome-headless-shell`).find((p) => fs.existsSync(p))
const b = await chromium.launch({ executablePath: exe })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
await p.fill('input[name=username]', process.env.SHOT_USER || 'admin'); await p.fill('input[name=password]', process.env.SHOT_PASSWORD || '')
await p.click('button[type=submit]'); await p.waitForURL(/\/owner/, { timeout: 20000 })
const chup = async (duong, ten) => { await p.goto(BASE + duong, { waitUntil: 'networkidle' }); await p.waitForTimeout(900); await p.screenshot({ path: `${dir}sau-${ten}.png` }); console.log('ảnh', ten) }
await chup('/owner/khach-hang', 'khach-hang')
await chup('/owner/khach-hang/theo-hang-muc', 'khach-theo-hang-muc')
await chup('/owner/ncc', 'ncc'); await chup('/owner/ncc/theo-hang-muc', 'ncc-theo-hang-muc')
await chup('/owner/tham-so/ma-so', 'tham-so-ma-tu-sinh')
await p.goto(BASE + '/owner/nhan-vien', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: /Thêm/ }).first().click(); await p.waitForTimeout(700); await p.screenshot({ path: `${dir}sau-them-nhan-vien.png` }); console.log('ảnh them-nhan-vien')
await p.goto(BASE + '/owner/khach-hang', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: /Thêm khách/ }).first().click(); await p.waitForTimeout(700); await p.screenshot({ path: `${dir}sau-them-khach.png` }); console.log('ảnh them-khach')
await p.goto(BASE + '/owner/don-hang', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: /Tạo đơn/ }).first().click().catch(() => {}); await p.waitForTimeout(700); await p.screenshot({ path: `${dir}sau-tao-don.png` }); console.log('ảnh tao-don')
console.log('lỗi console:', errs.length ? errs.slice(0, 5) : 'không')
await b.close()
