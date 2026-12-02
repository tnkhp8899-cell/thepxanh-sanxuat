// Ảnh trước/sau đợt "làm gọn giao diện". Dùng: SHOT_USER/SHOT_PASSWORD (không ghi ra đâu) node scripts/screens-gon.mjs truoc|sau
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { DU_AN, prefix } from './du-an.mjs'
const KIEU = process.argv[2] === 'truoc' ? 'truoc' : 'sau'
const BASE = `http://127.0.0.1:${DU_AN.cong.vite}${prefix()}`, dir = new URL('../docs/screens/gon/', import.meta.url).pathname
fs.mkdirSync(dir, { recursive: true })
const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell')).map((d) => `${process.env.HOME}/.cache/ms-playwright/${d}/chrome-headless-shell-linux64/chrome-headless-shell`).find((p) => fs.existsSync(p))
const b = await chromium.launch({ executablePath: exe })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
await p.fill('input[name=username]', process.env.SHOT_USER || 'admin'); await p.fill('input[name=password]', process.env.SHOT_PASSWORD || '')
await p.click('button[type=submit]'); await p.waitForURL(/\/owner/, { timeout: 20000 })
const chup = async (duong, ten) => { await p.goto(BASE + duong, { waitUntil: 'networkidle' }); await p.waitForTimeout(900); await p.screenshot({ path: `${dir}${KIEU}-${ten}.png` }); console.log('ảnh', KIEU, ten) }
const TRANG = [['/owner', 'tong-quan'], ['/owner/giam-sat', 'giam-sat'], ['/owner/kiem-soat/duyet', 'duyet'], ['/owner/kiem-soat/canh-bao', 'canh-bao'], ['/owner/san-xuat', 'nhom-san-xuat'], ['/owner/tai-chinh', 'nhom-tai-chinh'], ['/owner/nhan-su', 'nhom-nhan-su'], ['/owner/lenh-sx', 'lenh-sx'], ['/owner/nhan-vien', 'nhan-vien'], ['/owner/thu-chi', 'thu-chi']]
for (const [d, t] of TRANG) await chup(d, t)
await p.setViewportSize({ width: 390, height: 844 })
for (const [d, t] of [['/owner/giam-sat', 'giam-sat-dt'], ['/owner/san-xuat', 'nhom-san-xuat-dt'], ['/owner/lenh-sx', 'lenh-sx-dt']]) await chup(d, t)
console.log('lỗi console:', errs.length ? errs.slice(0, 5) : 'không')
await b.close()
