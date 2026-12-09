// Chạy api-smoke nếu có SMOKE_PASSWORD và API cục bộ đang chạy (npm run api:local); không thì bỏ qua, báo rõ.
import { spawnSync } from 'node:child_process'
import { DU_AN, prefix } from './du-an.mjs'
if (!process.env.SMOKE_PASSWORD) { console.log('BỎ QUA api-smoke (chưa đặt SMOKE_PASSWORD)'); process.exit(0) }
const ok = await fetch(`http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api/health`).then(() => true, () => false)
if (!ok) { console.log('BỎ QUA api-smoke (API cục bộ chưa chạy: npm run api:local)'); process.exit(0) }
let st = 0
for (const f of ['./api-smoke.mjs', './api-smoke-3.mjs', './api-smoke-mang.mjs', './api-smoke-cong-ty.mjs', './api-smoke-4.mjs', './api-smoke-12.mjs']) st = st || (spawnSync(process.execPath, [new URL(f, import.meta.url).pathname], { stdio: 'inherit' }).status ?? 1)
process.exit(st)
