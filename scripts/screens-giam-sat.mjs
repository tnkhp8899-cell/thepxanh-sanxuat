// Ảnh chụp đợt giám sát (màn chỉ huy, duyệt, cảnh báo, nhật ký). Cần npm run dev + api:local. SHOT_USER/SHOT_PASSWORD: tài khoản quản trị (không ghi ra đâu).
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = `http://127.0.0.1:${DU_AN.cong.vite}${prefix()}`, dir = new URL('../docs/screens/giam-sat/', import.meta.url).pathname
const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell')).map((d) => `${process.env.HOME}/.cache/ms-playwright/${d}/chrome-headless-shell-linux64/chrome-headless-shell`).find((p) => fs.existsSync(p))
const b = await chromium.launch({ executablePath: exe })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
await p.fill('input[name=username]', process.env.SHOT_USER || 'admin'); await p.fill('input[name=password]', process.env.SHOT_PASSWORD || '')
await p.click('button[type=submit]'); await p.waitForURL(/\/owner/, { timeout: 20000 })
const chup = async (duong, ten) => { await p.goto(BASE + duong, { waitUntil: 'networkidle' }); await p.waitForTimeout(900); await p.screenshot({ path: `${dir}sau-${ten}.png` }); console.log('ảnh', ten) }
await chup('/owner/giam-sat', 'man-chi-huy')
await chup('/owner/kiem-soat/duyet', 'duyet-nhieu-cap')
await p.goto(BASE + '/owner/kiem-soat/duyet', { waitUntil: 'networkidle' }); await p.selectOption('select >> nth=0', 'tat-ca'); await p.waitForTimeout(900); await p.screenshot({ path: dir + 'sau-duyet-tat-ca.png' }); console.log('ảnh duyet-tat-ca')
await chup('/owner/kiem-soat/canh-bao', 'canh-bao-nhap-lieu')
await chup('/owner/kiem-soat/nhat-ky', 'nhat-ky')
await chup('/owner/kiem-soat/cai-dat', 'nguong-duyet')
await p.setViewportSize({ width: 390, height: 844 }); await chup('/owner/giam-sat', 'man-chi-huy-dien-thoai'); await chup('/owner/kiem-soat/canh-bao', 'canh-bao-dien-thoai')
console.log('lỗi console:', errs.length ? errs.slice(0, 5) : 'không')
await b.close()
