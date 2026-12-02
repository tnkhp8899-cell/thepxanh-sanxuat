// Chụp màn hình đợt 3 (mảng, phân quyền, lương, lãi lỗ…). npm run dev + npm run api:local; mật khẩu từ SHOT_PASSWORD.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.vite}${prefix()}`, dir = new URL('../docs/screens/', import.meta.url).pathname
const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell')).map((d) => `${process.env.HOME}/.cache/ms-playwright/${d}/chrome-headless-shell-linux64/chrome-headless-shell`).find((p) => fs.existsSync(p))
const b = await chromium.launch({ executablePath: exe })
const run = async (vp, list) => {
  const p = await b.newPage({ viewport: vp }), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
  await p.fill('input[name=username]', process.env.SHOT_USER || 'admin'); await p.fill('input[name=password]', process.env.SHOT_PASSWORD || '')
  await p.click('button[type=submit]'); await p.waitForURL(/\/owner/, { timeout: 20000 })
  for (const [path, name, fn] of list) { await p.goto(BASE + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(900); if (fn) await fn(p); await p.screenshot({ path: dir + name + '.png', fullPage: false }); console.log('chụp', name) }
  if (errs.length) console.log('LỖI console:', errs.slice(0, 5))
  await p.close()
}
await run({ width: 1440, height: 900 }, [
  ['/owner', '30-tong-quan-that'], ['/owner/san-xuat', '31-ro-da-hub-chi-so'], ['/owner/nhan-su', '32-nhan-su-hub'], ['/owner/tai-chinh', '33-tai-chinh-hub'],
  ['/owner/phan-quyen', '34-phan-quyen'], ['/owner/phan-quyen/gan', '35-gan-vai-tro-mang'], ['/owner/mang', '36-mang-chia-lai'],
  ['/owner/ket-qua', '37-lai-lo-theo-mang'], ['/owner/ket-qua/chia-lai', '38-chia-lai'], ['/owner/luong', '39-luong-thang'], ['/owner/ung-tien', '40-ung-tien'],
  ['/owner/dau-tu', '41-dau-tu'], ['/owner/nk-lo', '42-lo-nhap-khau'], ['/owner/cai-dat-chung', '43-cai-dat-chung'],
])
await run({ width: 390, height: 844 }, [['/owner/san-xuat', '44-mobile-ro-da', async (p) => { await p.click('button[aria-label="Mở menu"]'); await p.waitForTimeout(400) }]])
await b.close()
