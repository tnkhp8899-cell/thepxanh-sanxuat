// Ảnh đợt hồ sơ pháp lý & an toàn (trang mới). SHOT_USER/SHOT_PASSWORD (không ghi ra đâu) node scripts/screens-ho-so.mjs
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { DU_AN, prefix } from './du-an.mjs'
const KIEU = 'sau'
const BASE = `http://127.0.0.1:${DU_AN.cong.vite}${prefix()}`, dir = new URL('../docs/screens/ho-so/', import.meta.url).pathname
fs.mkdirSync(dir, { recursive: true })
const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell')).map((d) => `${process.env.HOME}/.cache/ms-playwright/${d}/chrome-headless-shell-linux64/chrome-headless-shell`).find((p) => fs.existsSync(p))
const b = await chromium.launch({ executablePath: exe })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
await p.fill('input[name=username]', process.env.SHOT_USER || 'admin'); await p.fill('input[name=password]', process.env.SHOT_PASSWORD || '')
await p.click('button[type=submit]'); await p.waitForURL(/\/owner/, { timeout: 20000 })
const chup = async (duong, ten) => { await p.goto(BASE + duong, { waitUntil: 'networkidle' }); await p.waitForTimeout(900); await p.screenshot({ path: `${dir}${KIEU}-${ten}.png` }); console.log('ảnh', KIEU, ten) }
const TRANG = [['/owner/ho-so', 'muc-ho-so'], ['/owner/ho-so-pl/het-han', 'han-sap-den'], ['/owner/ho-so-pl/pccc', 'pccc'], ['/owner/ho-so-pl/giay-to', 'giay-to'], ['/owner/ho-so-pl/nhom', 'nhom'], ['/owner/an-toan/ho-so-ld', 'an-toan-ho-so-ld'], ['/owner/an-toan/bhld', 'an-toan-bhld'], ['/owner/an-toan/tai-nan', 'an-toan-tai-nan'], ['/owner/may-moc', 'may-moc-kiem-dinh'], ['/owner/bao-cao/chi-phi', 'dien-chi-phi-thang']]
for (const [d, t] of TRANG) await chup(d, t)
await p.goto(BASE + '/owner/ho-so-pl/pccc', { waitUntil: 'networkidle' }); await p.waitForTimeout(700); await p.click('table tbody tr >> nth=0'); await p.waitForTimeout(900); await p.screenshot({ path: dir + 'sau-pccc-dinh-kem.png' }); console.log('ảnh pccc-dinh-kem')
await p.setViewportSize({ width: 390, height: 844 })
for (const [d, t] of [['/owner/ho-so', 'muc-ho-so-dt'], ['/owner/ho-so-pl/het-han', 'han-sap-den-dt']]) await chup(d, t)
console.log('lỗi console:', errs.length ? errs.slice(0, 5) : 'không')
await b.close()
