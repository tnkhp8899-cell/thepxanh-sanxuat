// Sinh migration tạo tài khoản quản trị (CMS) dưới dạng HASH — không ghi mật khẩu thô ra đâu cả.
// Cách băm: máy khách PBKDF2-SHA256 100.000 vòng (muối project.config.json › muoiMatKhau + tên đăng nhập)
// → máy chủ PBKDF2-SHA256 thêm 100.000 vòng với muối ngẫu nhiên 16 byte, lưu dạng pbkdf2$<vòng>$<muối>$<băm>.
// Dùng:  node scripts/seed-admin.mjs  (hỏi mật khẩu, không hiện ra màn hình)  hoặc SEED_PASSWORD='…' [SEED_USER=admin]  → server/migrations/0003_seed_admin.sql
// Đổi mật khẩu sau này: chạy lại với mật khẩu mới rồi áp migration (UPDATE theo id), hoặc đổi trong Cài đặt › Người dùng.
import { webcrypto as crypto } from 'node:crypto'
import fs from 'node:fs'
import { DU_AN } from './du-an.mjs'
/** Hỏi mật khẩu trên terminal, không in ký tự gõ. */
function hoiMatKhau(q) {
  return new Promise((ok) => { process.stdout.write(q); const i = process.stdin; let v = ''; i.setRawMode?.(true); i.resume(); i.setEncoding('utf8')
    i.on('data', function f(c) { for (const ch of c) { if (ch === '\r' || ch === '\n') { i.setRawMode?.(false); i.pause(); i.off('data', f); process.stdout.write('\n'); return ok(v) } if (ch === '\u0003') process.exit(130); if (ch === '\u007f') v = v.slice(0, -1); else v += ch } }) })
}
const user = String(process.env.SEED_USER || 'admin').trim().toLowerCase()
let pw = process.env.SEED_PASSWORD
if (!pw) { pw = await hoiMatKhau(`Mật khẩu cho ${user}: `); if (pw !== await hoiMatKhau('Nhập lại: ')) { console.error('Hai lần nhập không khớp'); process.exit(2) } }
if (!pw || pw.length < 8) { console.error('Mật khẩu tối thiểu 8 ký tự'); process.exit(2) }
if (!/^[a-z][a-z0-9_.-]{2,31}$/.test(user)) { console.error('Tên đăng nhập không hợp lệ'); process.exit(2) }
const enc = new TextEncoder(), b64 = (u) => Buffer.from(u).toString('base64')
async function pbkdf2(secret, salt, iter) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256))
}
const clientKey = b64(await pbkdf2(pw, enc.encode(DU_AN.muoiMatKhau + user), 100_000))
const salt = crypto.getRandomValues(new Uint8Array(16)), SRV_ITER = 100000
const stored = `pbkdf2$${SRV_ITER}$${b64(salt)}$${b64(await pbkdf2(clientKey, salt, SRV_ITER))}`
const now = Date.now(), tid = DU_AN.tenantMacDinh, uidv = 'u-admin'
const tenant = { id: tid, tenantId: tid, name: DU_AN.tenCongTy, plan: 'pro', createdAt: new Date(now + 7 * 3600e3).toISOString().slice(0, 10), updatedAt: now, profile: { legalName: '', shortName: DU_AN.tenHoa, taxCode: '', address: '', phone: '', email: '', bankAccount: '', bankName: '', director: '', chiefAccountant: '', cashier: '', branches: [] } }
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'"
const sql = `-- Tài khoản quản trị (CMS) "${user}". Mật khẩu chỉ lưu dạng băm PBKDF2 (không có mật khẩu thô). Sinh bởi scripts/seed-admin.mjs.
INSERT OR IGNORE INTO tenants(id,name,created_at) VALUES(${q(tid)},${q(DU_AN.tenCongTy)},${now});
INSERT OR IGNORE INTO counters(tenant_id,seq) VALUES(${q(tid)},1);
INSERT OR IGNORE INTO rows(tenant_id,coll,id,data,updated_at,deleted,seq) VALUES(${q(tid)},'tenants',${q(tid)},${q(JSON.stringify(tenant))},${now},0,1);
INSERT INTO users(id,tenant_id,phone,pw,name,role,active,updated_at) VALUES(${q(uidv)},${q(tid)},${q(user)},${q(stored)},'Quản trị hệ thống','owner',1,${now})
  ON CONFLICT(id) DO UPDATE SET pw=excluded.pw, updated_at=excluded.updated_at;
`
fs.writeFileSync(new URL('../server/migrations/0003_seed_admin.sql', import.meta.url), sql)
console.log('Đã ghi server/migrations/0003_seed_admin.sql cho tài khoản', user)
