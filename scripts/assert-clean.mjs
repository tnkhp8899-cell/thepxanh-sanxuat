// Chặn bản build còn source map, bí mật hoặc liên kết tới tài nguyên của app khác.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
const BAD = [/sourceMappingURL=/, /sk_(live|test)_/, /PRIVATE KEY/, /TURNSTILE_SECRET/, /workers\.dev/, /fleetpro-(db|media)/]
const bad = []
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f)
  if (statSync(p).isDirectory()) return walk(p)
  if (p.endsWith('.map')) return bad.push(p + ' (source map)')
  if (/\.(html|js|css|json|webmanifest|txt)$/.test(p)) { const s = readFileSync(p, 'utf8'); BAD.forEach((r) => r.test(s) && bad.push(`${p}: ${r}`)) } })
walk('dist')
if (bad.length) { console.error('KHÔNG ĐẠT chuẩn bảo mật bản build:\n' + bad.join('\n')); process.exit(1) }
console.log('assert-clean: OK')
