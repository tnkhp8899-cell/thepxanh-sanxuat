// Sinh migration tạo tài khoản quản trị (CMS) dưới dạng HASH — không ghi mật khẩu thô ra đâu cả.
// Cách băm giống app gốc: máy khách PBKDF2-SHA256 100.000 vòng (muối 'thepxanh-sx:v1:' + tên đăng nhập)
// → máy chủ PBKDF2-SHA256 thêm 5.000 vòng với muối ngẫu nhiên 16 byte, lưu dạng pbkdf2$<vòng>$<muối>$<băm>.
// Dùng:  SEED_PASSWORD='…' [SEED_USER=admin] node scripts/seed-admin.mjs  → server/migrations/0003_seed_admin.sql
// Đổi mật khẩu sau này: chạy lại với mật khẩu mới rồi áp migration (UPDATE theo id), hoặc đổi trong Cài đặt › Người dùng.
import { webcrypto as crypto } from 'node:crypto'
import fs from 'node:fs'
const user = String(process.env.SEED_USER || 'admin').trim().toLowerCase(), pw = process.env.SEED_PASSWORD
if (!pw) { console.error('Thiếu biến SEED_PASSWORD'); process.exit(2) }
if (!/^[a-z][a-z0-9_.-]{2,31}$/.test(user)) { console.error('Tên đăng nhập không hợp lệ'); process.exit(2) }
const enc = new TextEncoder(), b64 = (u) => Buffer.from(u).toString('base64')
async function pbkdf2(secret, salt, iter) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256))
}
const clientKey = b64(await pbkdf2(pw, enc.encode('thepxanh-sx:v1:' + user), 100_000))
const salt = crypto.getRandomValues(new Uint8Array(16)), SRV_ITER = 5000
const stored = `pbkdf2$${SRV_ITER}$${b64(salt)}$${b64(await pbkdf2(clientKey, salt, SRV_ITER))}`
const now = Date.now(), tid = 'dn-thepxanh', uidv = 'u-admin'
const tenant = { id: tid, tenantId: tid, name: 'Thép Xanh', plan: 'pro', createdAt: new Date(now + 7 * 3600e3).toISOString().slice(0, 10), updatedAt: now, profile: { legalName: '', shortName: 'THÉP XANH', taxCode: '', address: '', phone: '', email: '', bankAccount: '', bankName: '', director: '', chiefAccountant: '', cashier: '', branches: [] } }
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'"
const sql = `-- Tài khoản quản trị (CMS) "${user}". Mật khẩu chỉ lưu dạng băm PBKDF2 (không có mật khẩu thô). Sinh bởi scripts/seed-admin.mjs.
INSERT OR IGNORE INTO tenants(id,name,created_at) VALUES(${q(tid)},'Thép Xanh',${now});
INSERT OR IGNORE INTO counters(tenant_id,seq) VALUES(${q(tid)},1);
INSERT OR IGNORE INTO rows(tenant_id,coll,id,data,updated_at,deleted,seq) VALUES(${q(tid)},'tenants',${q(tid)},${q(JSON.stringify(tenant))},${now},0,1);
INSERT INTO users(id,tenant_id,phone,pw,name,role,active,updated_at) VALUES(${q(uidv)},${q(tid)},${q(user)},${q(stored)},'Quản trị hệ thống','owner',1,${now})
  ON CONFLICT(id) DO UPDATE SET pw=excluded.pw, updated_at=excluded.updated_at;
`
fs.writeFileSync(new URL('../server/migrations/0003_seed_admin.sql', import.meta.url), sql)
console.log('Đã ghi server/migrations/0003_seed_admin.sql cho tài khoản', user)
