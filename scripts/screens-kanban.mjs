// Ảnh đợt Kanban / QR / andon / OEE (trang mới). SHOT_USER/SHOT_PASSWORD (không ghi ra đâu) node scripts/screens-kanban.mjs
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = `http://127.0.0.1:${DU_AN.cong.vite}${prefix()}`, dir = new URL('../docs/screens/kanban/', import.meta.url).pathname
fs.mkdirSync(dir, { recursive: true })
const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell')).map((d) => `${process.env.HOME}/.cache/ms-playwright/${d}/chrome-headless-shell-linux64/chrome-headless-shell`).find((p) => fs.existsSync(p))
const b = await chromium.launch({ executablePath: exe })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
await p.fill('input[name=username]', process.env.SHOT_USER || 'admin'); await p.fill('input[name=password]', process.env.SHOT_PASSWORD || '')
await p.click('button[type=submit]'); await p.waitForURL(/\/owner/, { timeout: 20000 })
const anh = async (ten, pg = p) => { await pg.screenshot({ path: `${dir}sau-${ten}.png` }); console.log('ảnh', ten) }
const chup = async (duong, ten) => { await p.goto(BASE + duong, { waitUntil: 'networkidle' }); await p.waitForTimeout(1000); await anh(ten) }
for (const [d, t] of [['/owner/san-xuat', 'nhom-san-xuat'], ['/owner/lenh-sx/kanban', 'kanban'], ['/owner/may-moc/andon', 'andon'], ['/owner/may-moc/oee', 'oee'], ['/owner/chat-luong', 'qc-loai-loi'], ['/owner/kho-day/ton', 'kho-day-can-mua'], ['/owner/kho-day/nhap', 'kho-day-tem-cuon']]) await chup(d, t)
await p.goto(BASE + '/owner/may-moc/andon', { waitUntil: 'networkidle' }); await p.waitForTimeout(600); await p.click('text=Báo sự cố'); await p.waitForTimeout(700); await anh('andon-bao-moi'); await p.keyboard.press('Escape')
for (const [duong, nut, ten] of [['/owner/lenh-sx/kanban', '[aria-label^="In tem QR"] >> nth=0', 'tem-lenh'], ['/owner/kho-day/nhap', 'text=Tem QR >> nth=0', 'tem-cuon']]) {
  await p.goto(BASE + duong, { waitUntil: 'networkidle' }); await p.waitForTimeout(700)
  const [w] = await Promise.all([p.waitForEvent('popup'), p.click(nut)]); await w.waitForLoadState('networkidle'); await w.setViewportSize({ width: 900, height: 700 }); await w.waitForTimeout(1200); await anh(ten, w)
  if (ten === 'tem-lenh') { const u = await w.evaluate(() => document.querySelector('[aria-label="Mã QR"]') ? 'ok' : 'thiếu'); console.log('QR', u) }
  await w.close()
}
await p.setViewportSize({ width: 390, height: 844 })
for (const [d, t] of [['/owner/lenh-sx/kanban', 'kanban-dt'], ['/owner/may-moc/andon', 'andon-dt'], ['/owner/may-moc/oee', 'oee-dt']]) await chup(d, t)
console.log('lỗi console:', errs.length ? errs.slice(0, 5) : 'không')
await b.close()
