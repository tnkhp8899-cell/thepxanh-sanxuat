// Chụp màn hình bản dev (npm run dev + npm run api:local). Mật khẩu lấy từ SHOT_PASSWORD (không ghi trong mã).
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.vite}${prefix()}`, dir = new URL('../docs/screens/', import.meta.url).pathname
const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell')).map((d) => `${process.env.HOME}/.cache/ms-playwright/${d}/chrome-headless-shell-linux64/chrome-headless-shell`).find((p) => fs.existsSync(p))
const b = await chromium.launch({ executablePath: exe })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
const errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
const shot = async (path, name) => { await p.goto(BASE + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(700); await p.screenshot({ path: dir + name + '.png' }); console.log('chụp', name) }
await shot('/login', '01-dang-nhap')
await p.fill('input[name=username]', process.env.SHOT_USER || 'admin'); await p.fill('input[name=password]', process.env.SHOT_PASSWORD || '')
await p.click('button[type=submit]'); await p.waitForURL(/\/owner/, { timeout: 20000 })
await shot('/owner', '02-tong-quan')
await shot('/owner/san-xuat', '11-san-xuat-hub')
await shot('/owner/lenh-sx', '03-lenh-san-xuat')
await shot('/owner/lenh-sx/bao-san-luong', '04-bao-san-luong')
await shot('/owner/kho-day', '05-kho-day')
await shot('/owner/gia-cong', '06-day-gia-cong')
await shot('/owner/cong-doan/dinh-muc', '07-dinh-muc')
await shot('/owner/bao-cao', '08-gia-von-chenh-lech')
await shot('/owner/ncc/cong-no', '13-cong-no-ncc')
await shot('/owner/kho-day/nhap', '14-phieu-nhap-day')
await shot('/owner/lenh-sx/tien-do', '15-tien-do-cong-doan')
await shot('/owner/thanh-pham/giao-hang', '16-giao-hang')
await shot('/owner/don-hang/cong-no', '17-cong-no-khach')
await shot('/owner/thu-chi', '18-so-quy')
await shot('/owner/cai-dat/nguoi-dung', '09-quan-tri-nguoi-dung')
await p.setViewportSize({ width: 390, height: 844 }); await shot('/owner', '10-tong-quan-dien-thoai')
console.log('lỗi console:', errs.length ? errs.slice(0, 5) : 'không có')
await b.close()
