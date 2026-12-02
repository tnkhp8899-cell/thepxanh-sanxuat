// Ảnh đợt thuế & hoá đơn (trang mới). SHOT_USER/SHOT_PASSWORD (không ghi ra đâu) node scripts/screens-thue.mjs [file XML mẫu…]
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = `http://127.0.0.1:${DU_AN.cong.vite}${prefix()}`, dir = new URL('../docs/screens/thue/', import.meta.url).pathname, xml = process.argv.slice(2)
fs.mkdirSync(dir, { recursive: true })
const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell')).map((d) => `${process.env.HOME}/.cache/ms-playwright/${d}/chrome-headless-shell-linux64/chrome-headless-shell`).find((p) => fs.existsSync(p))
const b = await chromium.launch({ executablePath: exe })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
await p.fill('input[name=username]', process.env.SHOT_USER || 'admin'); await p.fill('input[name=password]', process.env.SHOT_PASSWORD || '')
await p.click('button[type=submit]'); await p.waitForURL(/\/owner/, { timeout: 20000 })
const anh = async (ten) => { await p.screenshot({ path: `${dir}sau-${ten}.png` }); console.log('ảnh', ten) }
const chup = async (duong, ten) => { await p.goto(BASE + duong, { waitUntil: 'networkidle' }); await p.waitForTimeout(900); await anh(ten) }
for (const [d, t] of [['/owner/thue', 'muc-thue'], ['/owner/hoa-don/vao', 'hoa-don-vao'], ['/owner/hoa-don/ra', 'hoa-don-ra'], ['/owner/hoa-don/vat', 'vat-tam-tinh'], ['/owner/hoa-don/xuat', 'xuat-ke-toan'], ['/owner/tham-so/hoa-don', 'cau-hinh-hoa-don']]) await chup(d, t)
await p.goto(BASE + '/owner/hoa-don/vao', { waitUntil: 'networkidle' }); await p.waitForTimeout(700); await p.click('table tbody tr >> nth=0'); await p.waitForTimeout(1200); await anh('chi-tiet-gan-phieu')
await p.keyboard.press('Escape'); await p.waitForTimeout(400)
await p.goto(BASE + '/owner/hoa-don/ra', { waitUntil: 'networkidle' }); await p.waitForTimeout(500); await p.click('text=Nhập tay'); await p.waitForTimeout(800); await anh('nhap-tay'); await p.keyboard.press('Escape')
if (xml.length) { await p.goto(BASE + '/owner/hoa-don/vao', { waitUntil: 'networkidle' }); await p.waitForTimeout(500); await p.setInputFiles('input[accept*="xml"]', xml); await p.waitForTimeout(1500); await anh('nhap-xml') }
await p.setViewportSize({ width: 390, height: 844 })
for (const [d, t] of [['/owner/thue', 'muc-thue-dt'], ['/owner/hoa-don/vao', 'hoa-don-vao-dt'], ['/owner/hoa-don/vat', 'vat-dt']]) await chup(d, t)
console.log('lỗi console:', errs.length ? errs.slice(0, 5) : 'không')
await b.close()
