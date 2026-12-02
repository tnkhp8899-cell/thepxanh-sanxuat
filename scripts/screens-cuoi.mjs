// Ảnh ĐỢT CUỐI (báo giá/hợp đồng, chuyến xe, sổ tài sản, hồ sơ khách, chỉ tiêu). SHOT_USER/SHOT_PASSWORD (không ghi ra đâu) node scripts/screens-cuoi.mjs
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = `http://127.0.0.1:${DU_AN.cong.vite}${prefix()}`, dir = new URL('../docs/screens/dot-cuoi/', import.meta.url).pathname
fs.mkdirSync(dir, { recursive: true })
const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell')).map((d) => `${process.env.HOME}/.cache/ms-playwright/${d}/chrome-headless-shell-linux64/chrome-headless-shell`).find((p) => fs.existsSync(p))
const b = await chromium.launch({ executablePath: exe })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
await p.fill('input[name=username]', process.env.SHOT_USER || 'admin'); await p.fill('input[name=password]', process.env.SHOT_PASSWORD || '')
await p.click('button[type=submit]'); await p.waitForURL(/\/owner/, { timeout: 20000 })
const anh = async (ten, pg = p) => { await pg.screenshot({ path: `${dir}sau-${ten}.png` }); console.log('ảnh', ten) }
const chup = async (duong, ten) => { await p.goto(BASE + duong, { waitUntil: 'networkidle' }); await p.waitForTimeout(1000); await anh(ten) }
const popup = async (nut, ten) => { const [w] = await Promise.all([p.waitForEvent('popup'), p.click(nut)]); await w.waitForLoadState('networkidle'); await w.setViewportSize({ width: 900, height: 1100 }); await w.waitForTimeout(1200); await anh(ten, w); await w.close() }
for (const [d, t] of [['/owner/tai-chinh', 'nhom-tai-chinh'], ['/owner/don-hang/bao-gia', 'bao-gia'], ['/owner/thanh-pham/chuyen', 'chuyen-xe'], ['/owner/thanh-pham/chi-phi-giao', 'chi-phi-giao'], ['/owner/thanh-pham/xe', 'xe'], ['/owner/dau-tu/tai-san', 'so-tai-san'], ['/owner/chi-tieu', 'chi-tieu']]) await chup(d, t)
await p.goto(BASE + '/owner/don-hang/bao-gia', { waitUntil: 'networkidle' }); await p.waitForTimeout(700); await p.click('tbody tr >> nth=0'); await p.waitForTimeout(900); await anh('bao-gia-chi-tiet')
await popup('text=In báo giá', 'in-bao-gia'); await p.keyboard.press('Escape')
await p.goto(BASE + '/owner/don-hang/don', { waitUntil: 'networkidle' }); await p.waitForTimeout(700); await p.click('tbody tr >> nth=0'); await p.waitForTimeout(900); await anh('don-chi-tiet')
await popup('text=In hợp đồng', 'in-hop-dong'); await p.keyboard.press('Escape')
await p.goto(BASE + '/owner/khach-hang/ho-so', { waitUntil: 'networkidle' }); await p.waitForTimeout(700)
{ const v = await p.$$eval('select option', (os) => (os.filter((o) => /Khách BG/.test(o.textContent || '')).pop() || os[1])?.value); if (v) await p.selectOption('select', v) } await p.waitForTimeout(1000); await anh('ho-so-khach')
await p.goto(BASE + '/owner/dau-tu/tai-san', { waitUntil: 'networkidle' }); await p.waitForTimeout(700); await p.click('text=Thanh lý >> nth=0').catch(() => {}); await p.waitForTimeout(700); await anh('thanh-ly'); await p.keyboard.press('Escape')
await p.setViewportSize({ width: 390, height: 844 })
for (const [d, t] of [['/owner/don-hang/bao-gia', 'bao-gia-dt'], ['/owner/thanh-pham/chuyen', 'chuyen-xe-dt'], ['/owner/chi-tieu', 'chi-tieu-dt']]) await chup(d, t)
console.log('lỗi console:', errs.length ? errs.slice(0, 5) : 'không')
await b.close()
