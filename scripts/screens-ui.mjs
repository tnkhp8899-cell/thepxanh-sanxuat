// Ảnh trước/sau nâng giao diện (StatRow đầu trang). NHAN=truoc|sau. npm run dev + api:local; mật khẩu từ SHOT_PASSWORD (không ghi ra file).
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.vite}${prefix()}`, NHAN = process.env.NHAN || 'sau', dir = new URL('../docs/screens/ui/', import.meta.url).pathname
const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell')).map((d) => `${process.env.HOME}/.cache/ms-playwright/${d}/chrome-headless-shell-linux64/chrome-headless-shell`).find((p) => fs.existsSync(p))
const TRANG = ['nhan-su', 'nhan-vien', 'cham-cong', 'luong', 'ung-tien', 'tai-chinh', 'thu-chi', 'ket-qua', 'dau-tu', 'khach-hang', 'ncc', 'nk-lo', 'kho-day', 'gia-cong', 'lenh-sx', 'don-hang', 'thanh-pham', 'bao-cao', 'may-moc', 'chat-luong', 'danh-muc-hang', 'cong-doan']
const b = await chromium.launch({ executablePath: exe })
const run = async (vp, list, hau = '') => {
  const p = await b.newPage({ viewport: vp }), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
  await p.fill('input[name=username]', process.env.SHOT_USER || 'admin'); await p.fill('input[name=password]', process.env.SHOT_PASSWORD || '')
  await p.click('button[type=submit]'); await p.waitForURL(/\/owner/, { timeout: 20000 })
  for (const k of list) {
    await p.goto(BASE + '/owner/' + k, { waitUntil: 'networkidle' }); await p.waitForTimeout(900)
    await p.screenshot({ path: `${dir}${NHAN}-${k}${hau}.png` })
    const tran = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); if (tran) console.log('TRÀN NGANG', k, hau)
  }
  if (errs.length) console.log('LỖI console:', errs.slice(0, 5))
  await p.close()
}
await run({ width: 1440, height: 900 }, process.env.TRANG ? process.env.TRANG.split(',') : TRANG)
await run({ width: 390, height: 844 }, ['thu-chi', 'lenh-sx', 'nhan-vien'], '-dt')
await b.close(); console.log('xong', NHAN)
