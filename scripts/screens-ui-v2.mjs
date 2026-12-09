// E2E giao diện v2 (7 nhóm theo file Excel): mở mọi nhóm + trang mới trên máy tính và điện thoại, đếm lỗi trang (pageerror + console error), lưu ảnh nhỏ vào docs/screens/ui-v2/.
// Chạy với bản dev/preview + API cục bộ (dữ liệu máy dev/bản sao, KHÔNG phải dữ liệu thật). Mật khẩu từ SHOT_PASSWORD (không ghi ra file).
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://localhost:${DU_AN.cong.vite}${prefix()}`, dir = new URL('../docs/screens/ui-v2/', import.meta.url).pathname
const exe = fs.readdirSync(process.env.HOME + '/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell')).map((d) => `${process.env.HOME}/.cache/ms-playwright/${d}/chrome-headless-shell-linux64/chrome-headless-shell`)[0]
const TRANG = ['', 'nhom-dieu-huong', 'dieu-huong/bao-cao-ngay', 'dieu-huong/huong-dan', 'nhom-danh-muc', 'nhom-nhap-lieu', 'kho-sx/hao-hut', 'kho-sx/phe-lieu', 'kho-sx/kiem-ke', 'nhom-kd-sx', 'kd-sx/ke-hoach', 'kd-sx/bang-gia', 'kd-sx/phan-bo-cp',
  'nhom-kho', 'kho-sx/tong-hop', 'kho-day', 'nhom-cong-no', 'cong-no-sx/tong-hop', 'cong-no-sx/tuoi-khach', 'cong-no-sx/can-tru', 'cong-no-sx/doi-chieu', 'nhom-bao-cao', 'bao-cao-tc/so-sanh', 'bao-cao-tc/cdkt', 'bao-cao-tc/lctt', 'bao-cao-tc/phan-tich-tc', 'bao-cao-tc/du-bao', 'bao-cao-tc/vay', 'ket-qua', 'thu-chi/phieu']
const ANH = new Set(['', 'nhom-dieu-huong', 'dieu-huong/bao-cao-ngay', 'nhom-nhap-lieu', 'kho-sx/kiem-ke', 'kd-sx/ke-hoach', 'kd-sx/bang-gia', 'kho-sx/tong-hop', 'cong-no-sx/tuoi-khach', 'cong-no-sx/can-tru', 'nhom-bao-cao', 'bao-cao-tc/so-sanh', 'bao-cao-tc/cdkt'])
const b = await chromium.launch({ executablePath: exe }); let tong = 0
const run = async (vp, list, hau) => {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 }), errs = []
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
  await p.fill('input[name=username]', process.env.SHOT_USER || 'admin'); await p.fill('input[name=password]', process.env.SHOT_PASSWORD || '')
  await p.click('button[type=submit]'); await p.waitForURL(/\/owner/, { timeout: 20000 })
  for (const k of list) {
    const n0 = errs.length
    await p.goto(BASE + '/owner/' + k, { waitUntil: 'networkidle' }); await p.waitForTimeout(700)
    const loi = await p.locator('text=Không tải được nội dung').count()
    if (loi) errs.push('ErrorState ' + k)
    if (ANH.has(k)) await p.screenshot({ path: `${dir}${(k || 'tong-quan').replace(/\//g, '_')}${hau}.jpg`, type: 'jpeg', quality: 62 })
    const tran = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); if (tran) console.log('TRÀN NGANG', k, hau)
    console.log((errs.length > n0 ? 'LỖI ' : 'ĐẠT ') + (k || 'tong-quan') + hau + (errs.length > n0 ? ' ' + errs.slice(n0).join(' | ').slice(0, 300) : ''))
  }
  tong += errs.length; await p.close()
}
await run({ width: 1366, height: 820 }, TRANG, '')
await run({ width: 390, height: 844 }, TRANG, '-dt')
await b.close(); console.log('Tổng lỗi trang:', tong); if (tong) process.exitCode = 1
