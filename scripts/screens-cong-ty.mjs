// Chụp màn hình đa công ty + hạng mục kinh doanh. npm run dev + npm run api:local; mật khẩu từ SHOT_PASSWORD (không ghi ra file).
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
  for (const [path, name, fn] of list) { await p.goto(BASE + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(1200); if (fn) await fn(p); await p.screenshot({ path: dir + name + '.png', fullPage: false }); console.log('chụp', name) }
  if (errs.length) console.log('LỖI console:', errs.slice(0, 5))
  await p.close()
}
const moChon = async (p) => { await p.click('button[aria-label="Chọn công ty"]'); await p.waitForTimeout(400) }
await run({ width: 1440, height: 900 }, [
  ['/owner', '45-tong-quan-hop-nhat'], ['/owner', '46-chon-cong-ty', moChon], ['/owner/cong-ty', '47-cac-cong-ty'],
  ['/owner/mang', '36-hang-muc-kinh-doanh'], ['/owner/ket-qua', '37-lai-lo-theo-mang'],
])
await run({ width: 390, height: 844 }, [['/owner', '48-mobile-chon-cong-ty', moChon]])
await b.close()
