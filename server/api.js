import { apCongTy, congTyRoute } from './cong-ty.js';
import { sxRoute } from './sx.js';
import { SRV_ITER, b64, hashKey, verifyKey, keyOk } from './mat-khau.js';
import { taiKhoan } from './tai-khoan.js';
import { quanTriTaiKhoan } from './quan-tri-tk.js';
// ===== API lõi quản lý sản xuất (Cloudflare Worker + D1 + R2, hoặc server-node + SQLite) — thông tin dự án lấy từ env / project.config.json =====
// Mọi bản ghi gắn tenant_id lấy từ phiên đăng nhập (không tin tenantId do máy khách gửi).
const ORIGINS = new Set(['https://vkwebapp.com', 'https://www.vkwebapp.com']);
const COLLS = new Set(['tenants', 'vehicles', 'drivers', 'trips', 'costs', 'incidents', 'maintenance', 'customers', 'routes', 'trailers', 'cargoTypes', 'tyres', 'etcStations', 'etcTxns', 'suppliers', 'funds', 'vouchers', 'advances', 'fuelPrices', 'allocations', 'plans', 'quotes', 'cashCounts', 'tasks', 'hist', 'assets', 'handovers', 'attendance', 'payItems', 'payPaid', 'leaves', 'notices', 'inspections', 'workOrders', 'driveLogs', 'vehicleDocs', 'driverScores', 'bankAccounts', 'payslips', 'audit', 'chats', 'staff']);
// Lái xe: không thấy sổ quỹ/kế hoạch/báo giá; chỉ đọc danh mục; chỉ thấy & sửa bản ghi của chính mình.
const DRIVER_HIDE = new Set(['staff', 'funds', 'vouchers', 'allocations', 'plans', 'quotes', 'cashCounts', 'hist', 'audit']);
const DRIVER_RO = new Set(['tenants', 'customers', 'routes', 'suppliers', 'fuelPrices', 'cargoTypes', 'etcStations', 'payItems', 'payPaid', 'trailers', 'tasks', 'drivers', 'maintenance', 'tyres', 'assets', 'vehicleDocs', 'driverScores']);
const ROLES = new Set(['owner', 'manager', 'dispatcher', 'accountant', 'driver']);
const ADMIN = new Set(['owner', 'manager']);
// PMQL-3 – lương, rút tiền/ứng lương, tài khoản ngân hàng: quyền kiểm tra ở MÁY CHỦ (không tin máy khách).
const SRV_PERMS = { manager: ['a:advance', 'a:trip', 'm:chuyen', 'm:xe', 'a:catalog', 'm:cong-no'], accountant: ['a:advance', 'a:payroll', 'a:catalog', 'm:cong-no'], dispatcher: ['a:trip', 'm:chuyen', 'm:xe'], driver: [] }; // mặc định khi chủ chưa chỉnh ma trận quyền (khớp src/core/perm.ts)
const permOk = (ten, role, key) => role === 'owner' || ((ten && ten.perms && Array.isArray(ten.perms[role])) ? ten.perms[role] : (SRV_PERMS[role] || [])).includes(key);
// Quyền cần để ghi: add = tạo/xoá, edit = sửa (khớp ma trận mặc định src/core/perm.ts; chủ chỉnh được theo doanh nghiệp).
const ROLE_GUARD = { trips: { add: ['a:trip'], edit: ['a:trip', 'm:chuyen'] }, vehicles: { add: ['m:xe'], edit: ['m:xe'] }, customers: { add: ['a:catalog', 'm:cong-no'], edit: ['a:catalog', 'm:cong-no'] }, staff: { add: ['a:payroll', 'a:catalog'], edit: ['a:payroll', 'a:catalog'] } };
const MONEY = new Set(['bankAccounts', 'payslips', 'audit']); // chỉ người có quyền lương/duyệt ứng mới nhận
const AUDITED = new Set(['bankAccounts', 'advances', 'payslips', 'payPaid', 'payItems']);
const ADV_DECIDED = new Set(['duyet', 'da_chi', 'da_ung', 'tu_choi', 'da_qt']);
const maskAcc = (a) => { const x = String(a || ''); return x.length > 4 ? '•••' + x.slice(-4) : x; };
const SUMMARY = {
  bankAccounts: (d) => d ? `TK ${maskAcc(d.account)} · ${d.status === 'xac-minh' ? 'đã xác minh' : d.status === 'tu-choi' ? 'từ chối' : 'chờ xác minh'}` : 'xoá tài khoản',
  advances: (d) => d ? `${d.code || ''} ${d.kind === 'ung-luong' ? 'rút tiền/ứng lương' : 'tạm ứng'} ${Number(d.amount || 0).toLocaleString('vi-VN')}đ → ${d.status}` : 'xoá đề nghị',
  payslips: (d) => d ? `Phiếu lương T${String(d.month || '').slice(5)} thực lĩnh ${Number(d.net || 0).toLocaleString('vi-VN')}đ → ${d.status}` : 'xoá phiếu lương',
  payPaid: (d) => d ? `Trả lương T${String(d.month || '').slice(5)} ${Number(d.amount || 0).toLocaleString('vi-VN')}đ (${d.method})` : 'xoá ghi nhận trả lương',
  payItems: (d) => d ? `${d.type} ${Number(d.amount || 0).toLocaleString('vi-VN')}đ T${String(d.month || '').slice(5)}` : 'xoá khoản lương',
};
async function writeAudit(env, me, list) {
  if (!list.length) return;
  const base = await nextSeq(env, me.tenant_id, list.length), now = Date.now();
  await env.DB.batch(list.map((x, i) => { const id = rid('au'); const d = { id, tenantId: me.tenant_id, updatedAt: now, at: now, userId: me.id, userName: me.name, role: me.role, coll: x.coll, recId: x.id, action: x.action, summary: x.summary, driverId: x.driverId || undefined };
    return env.DB.prepare("INSERT INTO rows(tenant_id,coll,id,data,updated_at,deleted,driver_id,seq) VALUES(?,'audit',?,?,?,0,NULL,?)").bind(me.tenant_id, id, JSON.stringify(d), now, base + i); }));
}
const SESSION_DAYS = 60, MAX_PUSH = 300, PULL_LIMIT = 800;
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const rid = (p) => p + Date.now().toString(36) + b64(crypto.getRandomValues(new Uint8Array(6))).replace(/[^a-z0-9]/gi, '').slice(0, 6).toLowerCase();
const normPhone = (v) => { const d = String(v || '').replace(/\D/g, ''); return d.startsWith('84') && d.length >= 11 ? '0' + d.slice(2) : d; };
const phoneOk = (v) => /^0\d{9}$/.test(v);
const USERNAME = /^[a-z][a-z0-9_.-]{2,31}$/i;
const str = (v, n = 120) => String(v ?? '').trim().slice(0, n);


function cors(req) {
  const o = req.headers.get('origin');
  const h = { 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'access-control-allow-headers': 'authorization,content-type', 'access-control-max-age': '86400', vary: 'origin' };
  if (o && ORIGINS.has(o)) h['access-control-allow-origin'] = o;
  return h;
}
const J = (req, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', ...cors(req) } });
const E = (req, msg, status = 400) => J(req, { error: msg }, status);
const pubUser = (u) => ({ id: u.id, tenantId: u.tenant_id, phone: u.phone, name: u.name, role: u.role, mustChange: !!u.doi_mk || undefined, vaiTroId: u.vai_tro_id || undefined, driverId: u.driver_id || undefined, branch: u.branch || undefined, active: !!u.active, updatedAt: u.updated_at });

// ---- giới hạn số lần thử ----
async function limited(env, k, max, winMs) {
  const r = await env.DB.prepare('SELECT n, since FROM attempts WHERE k=?').bind(k).first();
  if (!r || Date.now() - r.since > winMs) return 0;
  return r.n >= max ? Math.ceil((r.since + winMs - Date.now()) / 60000) : 0;
}
async function bump(env, k, winMs) {
  const now = Date.now();
  await env.DB.prepare('INSERT INTO attempts(k,n,since) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN ?-since > ? THEN 1 ELSE n+1 END, since = CASE WHEN ?-since > ? THEN ? ELSE since END').bind(k, now, now, winMs, now, winMs, now).run();
}

async function newSession(env, u) {
  const raw = b64(crypto.getRandomValues(new Uint8Array(32))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' }[c]));
  await env.DB.prepare('INSERT INTO sessions(token,user_id,tenant_id,expires) VALUES(?,?,?,?)').bind(await sha(raw), u.id, u.tenant_id, Date.now() + SESSION_DAYS * 864e5).run();
  return raw;
}
async function auth(req, env) {
  const m = /^Bearer\s+([A-Za-z0-9_-]{20,})$/.exec(req.headers.get('authorization') || '');
  if (!m) return null;
  const r = await env.DB.prepare('SELECT u.*, s.token AS tok, s.tenant_id AS s_tid FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token=? AND s.expires>? AND u.active=1').bind(await sha(m[1]), Date.now()).first();
  return r ? await apCongTy(env, r) : null;   // đa công ty: phiên gắn công ty đang chọn (server/cong-ty.js)
}
async function tenantRow(env, tid) { const r = await env.DB.prepare("SELECT data FROM rows WHERE tenant_id=? AND coll='tenants' AND id=?").bind(tid, tid).first(); return r ? JSON.parse(r.data) : null; }
async function nextSeq(env, tid, n) {
  const r = await env.DB.prepare('INSERT INTO counters(tenant_id,seq) VALUES(?,?) ON CONFLICT(tenant_id) DO UPDATE SET seq = seq + ? RETURNING seq').bind(tid, n, n).first();
  return r.seq - n + 1;
}

async function register(req, env, body) {
  const ip = req.headers.get('cf-connecting-ip') || '?';
  const wait = await limited(env, 'reg:' + ip, 20, 3600e3); if (wait) return E(req, `Thử lại sau ${wait} phút`, 429);
  await bump(env, 'reg:' + ip, 3600e3);
  const company = str(body.company), owner = str(body.owner, 80), phone = normPhone(body.phone);
  if (!company || !owner) return E(req, 'Nhập tên công ty và họ tên');
  if (!phoneOk(phone)) return E(req, 'Số điện thoại chưa đúng');
  if (!keyOk(body.key)) return E(req, 'Mật khẩu không hợp lệ');
  if (await env.DB.prepare('SELECT 1 FROM users WHERE phone=?').bind(phone).first()) return E(req, 'Số điện thoại này đã có tài khoản – hãy đăng nhập', 409);
  const now = Date.now(), tid = rid('dn'), uidv = rid('u');
  const t = body.tenant && typeof body.tenant === 'object' ? body.tenant : {};
  const tenant = { ...t, id: tid, name: company, plan: 'pro', createdAt: new Date(now + 7 * 3600e3).toISOString().slice(0, 10), tenantId: tid, updatedAt: now };
  const seq = await nextSeq(env, tid, 1);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').bind(tid, company, now),
    env.DB.prepare("INSERT INTO users(id,tenant_id,phone,pw,name,role,active,duyet,updated_at,created_at) VALUES(?,?,?,?,?,'owner',0,'cho',?,?)").bind(uidv, tid, phone, await hashKey(body.key), owner, now, now),
    env.DB.prepare("INSERT INTO rows(tenant_id,coll,id,data,updated_at,deleted,seq) VALUES(?,'tenants',?,?,?,0,?)").bind(tid, tid, JSON.stringify(tenant), now, seq),
  ]);
  // Tự đăng ký: chờ admin (chủ công ty gốc) duyệt ở Cài đặt chung › Tài khoản đăng nhập › Tất cả tài khoản đã đăng ký.
  return J(req, { cho_duyet: true, thong_bao: 'Đã gửi đăng ký. Quản trị viên duyệt xong thì anh/chị đăng nhập được.' }, 201);
}

async function login(req, env, body) {
  // Đăng nhập bằng SĐT hoặc tên đăng nhập (vd "admin" cho trang quản trị). Tên đăng nhập lưu ở cột phone (chữ thường).
  const raw = String(body.phone || '').trim(), isName = USERNAME.test(raw);
  const ip = req.headers.get('cf-connecting-ip') || '?', phone = isName ? raw.toLowerCase() : normPhone(raw);
  const w1 = await limited(env, 'ph:' + phone, 6, 900e3), w2 = await limited(env, 'ip:' + ip, 30, 900e3);
  if (w1 || w2) return E(req, `Sai quá nhiều lần. Thử lại sau ${Math.max(w1, w2)} phút`, 429);
  const u = (isName || phoneOk(phone)) && keyOk(body.key) ? await env.DB.prepare('SELECT * FROM users WHERE phone=?').bind(phone).first() : null;
  const ok = u && u.active && await verifyKey(body.key, u.pw);
  if (!ok) { await bump(env, 'ph:' + phone, 900e3); await bump(env, 'ip:' + ip, 900e3); return E(req, u && !u.active && await verifyKey(body.key, u.pw) ? (u.duyet === 'cho' ? 'Tài khoản đang chờ quản trị viên duyệt' : 'Tài khoản đã bị khoá – liên hệ chủ doanh nghiệp') : 'Sai tên đăng nhập / số điện thoại hoặc mật khẩu', 401); }
  await env.DB.prepare('DELETE FROM attempts WHERE k=?').bind('ph:' + phone).run();
  // Hash cũ ít vòng hơn (vd 5.000) → băm lại 100.000 vòng ngay khi đăng nhập đúng.
  if (Number(String(u.pw).split('$')[1]) < SRV_ITER) await env.DB.prepare('UPDATE users SET pw=? WHERE id=?').bind(await hashKey(body.key), u.id).run();
  // Đúng tab đăng nhập: chủ dùng tab "Chủ / Công ty", lái xe dùng tab "Nhân viên / Lái xe" (không tạo phiên nếu sai tab)
  if (body.as === 'staff' && u.role === 'owner') return E(req, 'Đây là tài khoản chủ công ty – hãy chọn tab "Chủ / Công ty" để đăng nhập.', 409);
  if (body.as === 'owner' && u.role === 'driver') return E(req, 'Đây là tài khoản công nhân – hãy chọn tab "Nhân viên / Công nhân" để đăng nhập.', 409);
  return J(req, { token: await newSession(env, u), user: pubUser(u), tenant: await tenantRow(env, u.tenant_id) });
}

async function users(req, env, me, method, id, body) {
  if (method === 'GET') {
    const q = me.role === 'driver' ? env.DB.prepare('SELECT * FROM users WHERE id=?').bind(me.id) : env.DB.prepare('SELECT * FROM users WHERE tenant_id=? ORDER BY updated_at').bind(me.tenant_id);
    return J(req, { users: (await q.all()).results.map(pubUser) });
  }
  if (!ADMIN.has(me.role)) return E(req, 'Chỉ chủ / quản lý được quản lý tài khoản', 403);
  const now = Date.now();
  if (method === 'POST') {
    const phone = normPhone(body.phone), role = String(body.role || 'driver'), name = str(body.name, 80);
    if (!name || !phoneOk(phone)) return E(req, 'Nhập họ tên và số điện thoại đúng');
    if (!ROLES.has(role) || role === 'owner') return E(req, 'Vai trò không hợp lệ');
    if (role === 'manager' && me.role !== 'owner') return E(req, 'Chỉ chủ được tạo quản lý', 403);
    if (!keyOk(body.key)) return E(req, 'Mật khẩu không hợp lệ');
    if (await env.DB.prepare('SELECT 1 FROM users WHERE phone=?').bind(phone).first()) return E(req, 'Số điện thoại này đã có tài khoản', 409);
    const nid = rid('u');
    await env.DB.prepare('INSERT INTO users(id,tenant_id,phone,pw,name,role,driver_id,branch,active,doi_mk,updated_at) VALUES(?,?,?,?,?,?,?,?,1,1,?)').bind(nid, me.tenant_id, phone, await hashKey(body.key), name, role, role === 'driver' ? str(body.driverId, 60) || null : null, str(body.branch, 60) || null, now).run(); // người khác đặt mật khẩu → phải đổi lần đầu
    await writeAudit(env, me, [{ coll: 'users', id: nid, action: 'tạo', summary: `Tạo tài khoản ${name} (${role})` }]);
    return J(req, { user: pubUser(await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(nid).first()) }, 201);
  }
  if (method === 'PATCH' && id) {
    const u = await env.DB.prepare('SELECT * FROM users WHERE id=? AND tenant_id=?').bind(id, me.tenant_id).first();
    if (!u) return E(req, 'Không tìm thấy tài khoản', 404);
    if (u.role === 'owner' && u.id !== me.id) return E(req, 'Không thể sửa tài khoản chủ', 403);
    if (u.role === 'manager' && me.role !== 'owner') return E(req, 'Chỉ chủ được sửa quản lý', 403);
    const set = { role: u.role, active: u.active, branch: u.branch, name: u.name, driver_id: u.driver_id, pw: u.pw };
    if (body.role !== undefined && u.id !== me.id) { if (!ROLES.has(body.role) || body.role === 'owner' || (body.role === 'manager' && me.role !== 'owner')) return E(req, 'Vai trò không hợp lệ'); set.role = body.role; }
    if (body.active !== undefined && u.id !== me.id) set.active = body.active ? 1 : 0;
    if (body.branch !== undefined) set.branch = str(body.branch, 60) || null;
    if (body.name !== undefined && str(body.name, 80)) set.name = str(body.name, 80);
    if (body.driverId !== undefined) set.driver_id = str(body.driverId, 60) || null;
    if (body.key !== undefined) { if (!keyOk(body.key)) return E(req, 'Mật khẩu không hợp lệ'); set.pw = await hashKey(body.key); }
    const st = [env.DB.prepare('UPDATE users SET role=?,active=?,branch=?,name=?,driver_id=?,pw=?,vai_tro_id=?,doi_mk=?,updated_at=? WHERE id=?').bind(set.role, set.active, set.branch, set.name, set.driver_id, set.pw, set.role !== u.role ? null : u.vai_tro_id ?? null, body.key !== undefined && u.id !== me.id ? 1 : u.doi_mk ?? 0, now, id)];
    if (!set.active || body.key !== undefined) st.push(env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id)); // khoá / đổi mật khẩu → đăng xuất mọi máy
    await env.DB.batch(st);
    await writeAudit(env, me, [{ coll: 'users', id, action: 'sửa', summary: `Sửa tài khoản ${set.name}: ${[set.role !== u.role ? 'vai trò ' + set.role : '', set.active !== u.active ? (set.active ? 'mở khoá' : 'khoá') : '', body.key !== undefined ? 'đổi mật khẩu' : ''].filter(Boolean).join(', ') || 'thông tin'}` }]);
    return J(req, { user: pubUser(await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first()) });
  }
  return E(req, 'Không hỗ trợ', 405);
}

function ownerOf(coll, id, data) { return coll === 'drivers' ? id : (data && typeof data.driverId === 'string' ? data.driverId : null); }

async function sync(req, env, me, body) {
  const tid = me.tenant_id, isDrv = me.role === 'driver', mine = me.driver_id || '__none__';
  const ten = isDrv ? null : await tenantRow(env, tid);
  const changes = Array.isArray(body.changes) ? body.changes.slice(0, MAX_PUSH) : [];
  const applied = [], rejected = [];
  const ok = [];
  for (const c of changes) {
    const coll = String(c.c || ''), id = String(c.id || '').slice(0, 80), u = Number(c.u) || Date.now();
    if (!COLLS.has(coll) || !id) { rejected.push([coll, id, 'bad']); continue; }
    if (coll === 'tenants' && (id !== tid || !ADMIN.has(me.role))) { rejected.push([coll, id, 'perm']); continue; }
    const data = c.d && typeof c.d === 'object' ? { ...c.d, id, tenantId: tid, updatedAt: u } : null;
    if (coll === 'tenants' && !data) { rejected.push([coll, id, 'perm']); continue; }
    if (coll === 'tenants') delete data.synced;
    const drv = ownerOf(coll, id, data);
    // Việc được giao (tasks): lái xe chỉ được cập nhật việc giao cho chính mình (bấm Đã xong), không tạo/xoá.
    const ownTask = isDrv && coll === 'tasks' && drv === mine && data;
    if (ownTask) { const prev = await env.DB.prepare('SELECT data FROM rows WHERE tenant_id=? AND coll=? AND id=? AND deleted=0').bind(tid, coll, id).first(); const pd = prev ? JSON.parse(prev.data) : null; if (!pd || pd.driverId !== mine || !['open', 'done'].includes(data.status)) { rejected.push([coll, id, 'perm']); continue; } for (const k of Object.keys(data)) delete data[k]; Object.assign(data, pd, { status: c.d.status, id, tenantId: tid, updatedAt: u }); }
    if (isDrv && !ownTask && (DRIVER_HIDE.has(coll) || DRIVER_RO.has(coll) || (drv && drv !== mine))) { rejected.push([coll, id, 'perm']); continue; }
    if (isDrv && coll === 'driveLogs') {
      // Giờ lái là dữ liệu pháp lý: lái xe không được xoá, không được sửa đoạn đã đóng, không ghi giờ tương lai.
      const now = Date.now(), st = Number(data && data.start), en = data && data.end != null ? Number(data.end) : null;
      if (!data || !(st > 0) || st > now + 600000 || (en != null && (!(en >= st) || en > now + 600000))) { rejected.push([coll, id, 'perm']); continue; }
      const prev = await env.DB.prepare('SELECT data FROM rows WHERE tenant_id=? AND coll=? AND id=?').bind(tid, coll, id).first();
      if (prev) { const p = JSON.parse(prev.data); if (p.start !== st || (p.end != null && p.end !== en)) { rejected.push([coll, id, 'perm']); continue; } }
    }
    // ---- Lương / rút tiền / tài khoản ngân hàng (PMQL-3) ----
    if (coll === 'audit') { rejected.push([coll, id, 'perm']); continue; }
    let prevD = null;
    if (AUDITED.has(coll) || coll === 'chats' || coll === 'incidents' || coll === 'trips' || coll === 'notices' || (!isDrv && ROLE_GUARD[coll])) { const pr = await env.DB.prepare('SELECT data FROM rows WHERE tenant_id=? AND coll=? AND id=? AND deleted=0').bind(tid, coll, id).first(); prevD = pr ? JSON.parse(pr.data) : null; }
    if ((coll === 'bankAccounts' || coll === 'payslips' || coll === 'chats') && data && typeof data.driverId !== 'string') { rejected.push([coll, id, 'bad']); continue; }
    if (isDrv) {
      if (coll === 'bankAccounts') {
        if (!data) { if (prevD && prevD.status === 'xac-minh') { rejected.push([coll, id, 'perm']); continue; } }
        else if (prevD && prevD.bin === data.bin && prevD.account === data.account && prevD.holder === data.holder) { data.status = prevD.status; data.verifiedBy = prevD.verifiedBy; data.verifiedAt = prevD.verifiedAt; }
        else { data.status = 'cho'; delete data.verifiedBy; delete data.verifiedAt; }
      }
      if (coll === 'advances') {
        if (!data) { rejected.push([coll, id, 'perm']); continue; }
        if (!prevD) { if (data.status !== 'cho' || !(Number(data.amount) > 0)) { rejected.push([coll, id, 'perm']); continue; } }
        else {
          const okMove = (prevD.status === 'cho' && data.status === 'huy') || (prevD.status === 'da_ung' && data.status === 'cho_qt') || prevD.status === data.status;
          if (!okMove || prevD.driverId !== mine) { rejected.push([coll, id, 'perm']); continue; }
          const keep = { status: data.status, spent: data.spent, receiptPhotoIds: data.receiptPhotoIds, settleNote: data.settleNote, submittedAt: data.submittedAt };
          for (const k of Object.keys(data)) delete data[k]; Object.assign(data, prevD, prevD.status === 'da_ung' || prevD.status === 'cho_qt' ? keep : { status: keep.status }, { id, tenantId: tid, updatedAt: u });
        }
      }
      if (coll === 'chats') {
        // Lái xe: chỉ gửi tin của chính mình (from=driver) hoặc đánh dấu đã đọc tin của chủ; không sửa/xoá nội dung.
        if (!data) { rejected.push([coll, id, 'perm']); continue; }
        if (!prevD) { if (data.from !== 'driver' || data.driverId !== mine || !str(data.text, 2000) && !(Array.isArray(data.photoIds) && data.photoIds.length)) { rejected.push([coll, id, 'perm']); continue; } data.text = str(data.text, 2000); data.byUserId = me.id; data.byName = me.name; }
        else { const rd = Number(data.readAt) || undefined; for (const k of Object.keys(data)) delete data[k]; Object.assign(data, prevD, { id, tenantId: tid, updatedAt: u }, prevD.from === 'staff' && rd ? { readAt: rd } : {}); }
      }
      if (coll === 'incidents') {
        // Lái xe: chỉ báo sự cố mới (trạng thái "Mới báo"); không tự đóng, không xoá, không sửa phần xử lý của văn phòng.
        if (!data) { rejected.push([coll, id, 'perm']); continue; }
        if (!prevD) { if (data.driverId !== mine) { rejected.push([coll, id, 'perm']); continue; } data.status = 'open'; for (const k of ['handledBy', 'handledAt', 'resolveNote', 'resolvedBy', 'resolvedAt']) delete data[k]; }
        else { const keep = { photoIds: Array.isArray(data.photoIds) ? data.photoIds.slice(0, 6) : prevD.photoIds, description: str(data.description, 2000) }; for (const k of Object.keys(data)) delete data[k]; Object.assign(data, prevD, prevD.status === 'open' ? keep : {}, { id, tenantId: tid, updatedAt: u }); }
      }
      if (coll === 'payslips') {
        const ok2 = data && prevD && prevD.driverId === mine && ['gui', 'khieu-nai'].includes(prevD.status) && ['xac-nhan', 'khieu-nai'].includes(data.status) && (data.status !== 'khieu-nai' || str(data.complaint, 500).length >= 3);
        if (!ok2) { rejected.push([coll, id, 'perm']); continue; }
        const st = data.status, cm = str(data.complaint, 500);
        for (const k of Object.keys(data)) delete data[k];
        Object.assign(data, prevD, { status: st, id, tenantId: tid, updatedAt: u }, st === 'xac-nhan' ? { confirmedAt: Date.now() } : { complaint: cm, complainedAt: Date.now() });
      }
    } else {
      const pay = permOk(ten, me.role, 'a:payroll'), adv = permOk(ten, me.role, 'a:advance');
      // Phân quyền theo vai trò ở máy chủ (kế toán, điều xe, quản lý): khách hàng, xe, chuyến – không chỉ ẩn trên giao diện.
      const g = ROLE_GUARD[coll];
      if (g && me.role !== 'owner') { const need = !prevD || !data ? g.add : g.edit; if (!need.some((k) => permOk(ten, me.role, k))) { rejected.push([coll, id, 'perm']); continue; } }
      if ((coll === 'payslips' || coll === 'payPaid') && !pay) { rejected.push([coll, id, 'perm']); continue; }
      if ((coll === 'bankAccounts' || coll === 'payItems') && !pay && !adv) { rejected.push([coll, id, 'perm']); continue; }
      if (coll === 'advances' && !adv && ((data && ADV_DECIDED.has(data.status) && (!prevD || prevD.status !== data.status)) || (!data && prevD))) { rejected.push([coll, id, 'perm']); continue; }
      if (coll === 'payslips' && prevD && (prevD.status === 'khoa' || prevD.status === 'da-tra') && (!data || (data.status !== 'da-tra' && data.status !== prevD.status) || data.net !== prevD.net)) { rejected.push([coll, id, 'locked']); continue; }
    }
    // Giấy vận tải (NĐ 158/2024 Điều 8 khoản 11): lưu tối thiểu 3 năm → xoá chuyến chỉ ẩn, giữ nguyên dữ liệu trong D1; lái xe không xoá chuyến;
    // xác nhận khối lượng đã xếp (chữ ký chủ hàng) không ai sửa được sau khi ký.
    if (coll === 'trips') {
      if (!data && isDrv) { rejected.push([coll, id, 'perm']); continue; }
      if (data && prevD && prevD.loadConfirm) data.loadConfirm = prevD.loadConfirm;
      // Chữ ký người nhận: đã ký thì không ai sửa/xoá được (ảnh chữ ký trên R2 + họ tên, SĐT, giờ ký).
      if (data && prevD && prevD.signatureId) { data.signatureId = prevD.signatureId; data.signedBy = prevD.signedBy; }
      else if (data && data.signatureId) { if (!/^[A-Za-z0-9_-]{4,80}$/.test(String(data.signatureId))) delete data.signatureId; const sb = data.signedBy || {}; data.signedBy = { name: str(sb.name, 120), phone: str(sb.phone, 20).replace(/[^0-9+]/g, '') || undefined, at: Number(sb.at) || Date.now() }; }
      if (data) { for (const k of ['trackToken', 'trackExp']) { if (prevD && prevD[k] != null) data[k] = prevD[k]; else delete data[k]; } } // link theo dõi: chỉ máy chủ cấp
      if (data) { if (prevD && prevD.shareToken) data.shareToken = prevD.shareToken; else delete data.shareToken; } // mã link biên nhận chỉ máy chủ cấp (POST /api/bien-nhan-link)
      if (data && data.loadConfirm && !prevD?.loadConfirm) { const lc = data.loadConfirm; data.loadConfirm = { name: str(lc.name, 120), kg: Math.max(0, Math.round(Number(lc.kg) || 0)), signatureId: /^[A-Za-z0-9_-]{4,80}$/.test(String(lc.signatureId || '')) ? lc.signatureId : undefined, signature: typeof lc.signature === 'string' && lc.signature.startsWith('data:image/') && lc.signature.length < 120000 ? lc.signature : undefined, at: Number(lc.at) || Date.now(), lat: Number.isFinite(lc.lat) ? lc.lat : undefined, lng: Number.isFinite(lc.lng) ? lc.lng : undefined, by: me.name }; }
    }
    const json = data ? JSON.stringify(data) : (coll === 'trips' && prevD ? JSON.stringify({ ...prevD, deletedAt: Date.now(), deletedBy: me.name }) : '{}');
    if (json.length > 200000) { rejected.push([coll, id, 'size']); continue; }
    const isNewNotice = coll === 'notices' && data && !prevD && !data.read && Number(data.at || u) > Date.now() - 6 * 3600e3;
    ok.push({ coll, id, u, json, del: data ? 0 : 1, drv, nn: isNewNotice ? data : null, aud: AUDITED.has(coll) ? { coll, id, driverId: drv, action: !data ? 'xoá' : prevD ? 'sửa' : 'tạo', summary: SUMMARY[coll](data), same: !!data && !!prevD && JSON.stringify({ ...prevD, updatedAt: 0 }) === JSON.stringify({ ...data, updatedAt: 0 }) } : null });
  }
  if (ok.length) {
    const base = await nextSeq(env, tid, ok.length);
    // Ghi theo "bản mới nhất thắng" (so updated_at); lái xe không được ghi đè bản ghi của người khác.
    const st = ok.map((x, i) => env.DB.prepare(`INSERT INTO rows(tenant_id,coll,id,data,updated_at,deleted,driver_id,seq) VALUES(?,?,?,?,?,?,?,?)
      ON CONFLICT(tenant_id,coll,id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at, deleted=excluded.deleted, driver_id=excluded.driver_id, seq=excluded.seq
      WHERE excluded.updated_at >= rows.updated_at AND (? = 0 OR rows.driver_id IS NULL OR rows.driver_id = ?)`).bind(tid, x.coll, x.id, x.json, x.u, x.del, x.drv, base + i, isDrv ? 1 : 0, mine));
    for (let i = 0; i < st.length; i += 50) {
      const res = await env.DB.batch(st.slice(i, i + 50));
      res.forEach((r, j) => { const x = ok[i + j]; if (r.meta.changes > 0) applied.push([x.coll, x.id]); else rejected.push([x.coll, x.id, 'stale']); });
    }
    const fresh = ok.filter((x) => x.nn && applied.some((a) => a[0] === 'notices' && a[1] === x.id)).slice(0, 30);
    if (fresh.length) await Promise.all(fresh.map((x) => pushNotice(env, tid, x.nn, me.id).catch(() => 0)));
    const aud = ok.filter((x) => x.aud && !x.aud.same && applied.some((a) => a[0] === x.coll && a[1] === x.id)).map((x) => x.aud);
    await writeAudit(env, me, aud.slice(0, 200));
  }
  // Kéo dữ liệu mới (theo con trỏ seq). Lái xe chỉ nhận bản ghi chung hoặc của chính mình.
  const since = Math.max(0, Number(body.since) || 0);
  let q = 'SELECT coll,id,data,updated_at,deleted,seq FROM rows WHERE tenant_id=? AND seq>?';
  const args = [tid, since];
  if (!isDrv && !permOk(ten, me.role, 'a:payroll') && !permOk(ten, me.role, 'a:advance')) { q += ` AND coll NOT IN (${[...MONEY].map(() => '?').join(',')})`; args.push(...MONEY); }
  if (isDrv) { q += ` AND coll NOT IN (${[...DRIVER_HIDE].map(() => '?').join(',')}) AND (driver_id IS NULL OR driver_id=?)`; args.push(...DRIVER_HIDE, mine); }
  q += ' ORDER BY seq LIMIT ' + PULL_LIMIT;
  const rows = (await env.DB.prepare(q).bind(...args).all()).results;
  // bản ghi bị từ chối do cũ hơn → trả bản hiện hành để máy khách cập nhật
  const stale = [];
  for (const r of rejected.filter((x) => x[2] === 'stale' || x[2] === 'perm' || x[2] === 'locked').slice(0, 100)) { // trả bản hiện hành để máy khách quay về đúng dữ liệu
    const cur = await env.DB.prepare('SELECT coll,id,data,updated_at,deleted,seq,driver_id FROM rows WHERE tenant_id=? AND coll=? AND id=?').bind(tid, r[0], r[1]).first();
    if (cur && !isDrv && MONEY.has(cur.coll) && !permOk(ten, me.role, 'a:payroll') && !permOk(ten, me.role, 'a:advance')) continue;
    if (cur && (!isDrv || (!DRIVER_HIDE.has(cur.coll) && (!cur.driver_id || cur.driver_id === mine)))) stale.push(cur);
  }
  const out = (r) => ({ c: r.coll, id: r.id, u: r.updated_at, d: r.deleted ? null : JSON.parse(r.data) });
  const uq = isDrv ? env.DB.prepare('SELECT * FROM users WHERE id=?').bind(me.id) : env.DB.prepare('SELECT * FROM users WHERE tenant_id=?').bind(tid);
  return J(req, {
    applied, rejected, rows: rows.map(out), stale: stale.map(out),
    cursor: rows.length ? rows[rows.length - 1].seq : since, more: rows.length === PULL_LIMIT,
    users: (await uq.all()).results.map(pubUser), me: pubUser(me), now: Date.now(),
  });
}

async function media(req, env, me, method, id) {
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(id || '')) return E(req, 'Mã ảnh không hợp lệ');
  const key = `${me.tenant_id}/${id}`;
  if (method === 'PUT') {
    const len = Number(req.headers.get('content-length') || 0), type = req.headers.get('content-type') || 'application/octet-stream';
    const pdf = type === 'application/pdf', MAX = (pdf ? 10 : 6) * 1024 * 1024;   // ảnh hoặc PDF (hồ sơ, hợp đồng, hoá đơn)
    if (!/^image\/(jpeg|jpg|png|webp|gif|heic|heif)$/.test(type) && !pdf) return E(req, 'Chỉ nhận ảnh hoặc PDF');
    if (len > MAX) return E(req, `File quá lớn (tối đa ${pdf ? 10 : 6} MB)`, 413);
    const buf = await req.arrayBuffer(); if (buf.byteLength > MAX) return E(req, 'File quá lớn', 413);
    if (pdf && new TextDecoder().decode(new Uint8Array(buf.slice(0, 5))) !== '%PDF-') return E(req, 'File PDF không hợp lệ');
    await env.MEDIA.put(key, buf, { httpMetadata: { contentType: type } });
    await env.DB.prepare('INSERT INTO media(id,tenant_id,mime,size,created_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(key, me.tenant_id, type, buf.byteLength, Date.now()).run();
    return J(req, { ok: true, id }, 201);
  }
  if (method === 'GET') {
    const o = await env.MEDIA.get(key); if (!o) return E(req, 'Không có ảnh', 404);
    const ct = o.httpMetadata?.contentType || 'image/webp';
    return new Response(o.body, { headers: { 'content-type': ct, 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', ...(ct === 'application/pdf' ? { 'content-security-policy': 'sandbox', 'content-disposition': 'inline' } : {}), ...cors(req) } });
  }
  return E(req, 'Không hỗ trợ', 405);
}

export { cronBaoCaoThang } from './nv-ho-so.js'
export async function api(req, env, url) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  const o = req.headers.get('origin');
  if (o && !ORIGINS.has(o) && o !== url.origin) return E(req, 'Nguồn truy cập không được phép', 403);
  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const [r0, r1] = parts, m = req.method;
  try {
    if (r0 === 'health') return J(req, { ok: true, now: Date.now() });
    let body = {};
    if ((m === 'POST' || m === 'PATCH') ) { const t = await req.text(); if (t.length > 4e6) return E(req, 'Dữ liệu quá lớn', 413); try { body = t ? JSON.parse(t) : {}; } catch { return E(req, 'Dữ liệu gửi lên không hợp lệ', 400); } }
    if (r0 === 'register' && m === 'POST') return await register(req, env, body);
    if (r0 === 'login' && m === 'POST') return await login(req, env, body);
    if (r0 === 'bien-nhan' && m === 'GET') return await receipt(req, env, parts.slice(1));
    if (r0 === 'theo-doi' && m === 'GET') return await trackPublic(req, env, parts.slice(1));
    const me = await auth(req, env);
    if (!me) return E(req, 'Phiên đăng nhập hết hạn – vui lòng đăng nhập lại', 401);
    if (r0 === 'logout' && m === 'POST') { await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(me.tok).run(); return J(req, { ok: true }); }
    if (r0 === 'tai-khoan') return await taiKhoan(req, env, me, m, r1, body, J, E);
    if (r0 === 'quan-tri' && r1 === 'tai-khoan') return await quanTriTaiKhoan(req, env, me, m, parts[2], body, J, E);
    // Mật khẩu ban đầu / vừa đặt lại: phải đổi trước khi dùng mọi chức năng khác
    if (me.doi_mk && r0 !== 'me') return E(req, 'Bạn cần đổi mật khẩu lần đầu trước khi dùng app', 428);
    if (r0 === 'me') return J(req, { user: pubUser(me), tenant: await tenantRow(env, me.tenant_id) });
    if (r0 === 'users') return await users(req, env, me, m, r1, body);
    if (r0 === 'tenant' && r1 === 'purge' && m === 'POST') return await purgeTest(req, env, me, body);
    if (r0 === 'sync' && m === 'POST') return await sync(req, env, me, body);
    if (r0 === 'bien-nhan-link' && m === 'POST') return await receiptLink(req, env, me, body);
    if (r0 === 'theo-doi-link' && m === 'POST') return await trackLink(req, env, me, body);
    if (r0 === 'geocode' && m === 'GET') return await geocode(req, env, me, url);
    if (r0 === 'push') return await pushRoute(req, env, me, r1, body);
    if (r0 === 'gps') return await gpsRoute(req, env, me, r1, body, url);
    if (r0 === 'cong-ty') return await congTyRoute(req, env, me, m, parts.slice(1), body, { J, E, newSession, pubUser, tenantRow, nextSeq });
    if (r0 === 'sx') { let ps; try { ps = parts.slice(1).map(decodeURIComponent) } catch { return E(req, 'Đường dẫn không hợp lệ') } return await sxRoute(req, env, me, m, ps, body, J, E); }   // id có dấu / khoảng trắng (dữ liệu mẫu Excel)
    if (r0 === 'media') return await media(req, env, me, m, r1);
    // Quyết định 03/12/2026: toàn bộ app KHÔNG dùng AI (không tốn token) — tắt trợ lý giọng nói / AI của khung gốc.
    if (r0 === 'stt' || r0 === 'ai' || r0 === 'tts') return E(req, 'Chức năng AI đã tắt', 404);
    if (r0 === 'stt' && m === 'POST') return await stt(req, env, me, body);
    if (r0 === 'ai' && m === 'POST') return await aiRoute(req, env, me, body);
    if (r0 === 'tts' && m === 'GET') return await tts(req, env, me, url);
    return E(req, 'Không tìm thấy', 404);
  } catch (e) {
    console.error('api', e && e.stack || e);
    return E(req, 'Lỗi máy chủ, vui lòng thử lại', 500);
  }
}

// Nghe giọng nói → chữ (dùng khi trình duyệt không tự nhận giọng, vd iPhone). Giới hạn: ≤ ~2 MB âm thanh/lần, 150 lần/người/ngày.
const HALLU = /(subscribe|đăng ký kênh|đăng kí kênh|hãy like|ghiền mì gõ|cảm ơn các bạn đã (theo dõi|xem)|hẹn gặp lại các bạn|vietsub|phụ đề)/i;
async function stt(req, env, me, body) {
  if (!env.AI) return E(req, 'Chưa bật dịch vụ nhận giọng nói', 501);
  const a = typeof body.audio === 'string' ? body.audio : '';
  if (a.length < 800) return J(req, { text: '' });
  if (a.length > 2.8e6) return E(req, 'Đoạn ghi âm quá dài – hỏi ngắn hơn (dưới 30 giây)', 413);
  const k = 'stt:' + me.id, day = 864e5;
  if (await limited(env, k, 150, day)) return E(req, 'Đã dùng hết lượt hỏi bằng giọng nói hôm nay – vui lòng gõ câu hỏi', 429);
  await bump(env, k, day);
  const r = await env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio: a, language: 'vi', task: 'transcribe', vad_filter: true, initial_prompt: 'Câu hỏi về đội xe: chi phí, xăng dầu, doanh thu, lãi lỗ, chuyến, tài xế, đăng kiểm, biển số xe.' });
  let text = String(r?.text || '').trim();
  if (HALLU.test(text) || text.length < 2) text = '';
  return J(req, { text });
}

// Giọng đọc miền Nam (proxy máy đọc NÚT HOME, VieNeu-TTS Apache-2.0). Chỉ đệm R2 khi X-TTS-Provider=south.
// Nếu máy đọc trên box tắt, NÚT HOME trả giọng Google — Worker trả 503 để app dùng giọng tiếng Việt của máy.
const SOUTH = ['Thùy Dung', 'Thục Đoan', 'Mỹ Duyên', 'Kim Thanh', 'Adam', 'Thái Sơn', 'Minh Triết', 'Đức Trí'];
function splitTts(t) {
  const parts = [];
  for (const raw of t.match(/[^.!?;…\n]+[.!?;…\n]?/g) ?? [t]) {
    let y = raw.trim();
    if (!y) continue;
    while (y.length > 380) {
      const cut = y.slice(0, 380), sp = cut.lastIndexOf(' '), n = sp > 80 ? sp : 380;
      parts.push(y.slice(0, n).trim()); y = y.slice(n).trim();
    }
    if (!y) continue;
    if (parts.length && (parts[parts.length - 1] + ' ' + y).length <= 380) parts[parts.length - 1] += ' ' + y;
    else parts.push(y);
  }
  return parts.length ? parts : [t.slice(0, 380)];
}
function concatBuf(arr) {
  const n = arr.reduce((s, b) => s + b.byteLength, 0), out = new Uint8Array(n);
  let o = 0; for (const b of arr) { out.set(new Uint8Array(b), o); o += b.byteLength; }
  return out.buffer;
}
async function upstreamTts(env, t, v) {
  const base = env.TTS_URL || 'https://vkwebapp.com/nuthome/api/tts';
  const url = `${base}${base.includes('?') ? '&' : '?'}t=${encodeURIComponent(t)}&v=${encodeURIComponent(v)}`;
  const headers = env.TTS_KEY ? { authorization: 'Bearer ' + env.TTS_KEY, 'x-tts-key': env.TTS_KEY } : {};
  let r, lastErr;
  for (let i = 0; i < 3; i++) {
    try { r = await fetch(url, { headers, signal: AbortSignal.timeout(18000) }); }
    catch (e) { lastErr = e; if (i < 2) { await new Promise((ok) => setTimeout(ok, 400 * (i + 1))); continue; } break; }
    if (r.status === 525 || r.status === 502 || r.status === 504) {
      if (i < 2) { await new Promise((ok) => setTimeout(ok, 500 * (i + 1))); continue; }
    }
    return r;
  }
  if (r) return r;
  throw lastErr || new Error('tts_upstream');
}
async function tts(req, env, me, url) {
  const t = str(url.searchParams.get('t'), 2000).replace(/\s+/g, ' ');
  const rawV = url.searchParams.get('v') || '';
  const v = SOUTH.includes(rawV) ? rawV : 'Thùy Dung';
  if (!t) return E(req, 'Thiếu nội dung', 400);
  const parts = splitTts(t);
  const hdr = () => ({ ...cors(req), 'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=2592000', 'x-content-type-options': 'nosniff', 'access-control-expose-headers': 'x-tts, x-tts-voice, x-tts-provider', 'x-tts-voice': v, 'x-tts-provider': 'south' });
  const send = (body, c) => new Response(body, { headers: { ...hdr(), 'x-tts': c } });
  const bufs = [];
  let anyMiss = false;
  try {
    for (const p of parts) {
      const key = `_tts/${hex(await crypto.subtle.digest('SHA-1', enc.encode('v3t|' + v + '|' + p)))}.mp3`;
      const hit = await env.MEDIA.get(key);
      if (hit) { bufs.push(await hit.arrayBuffer()); continue; }
      anyMiss = true;
      const k = 'tts:' + me.tenant_id, day = 864e5;
      if (await limited(env, k, 2000, day)) return E(req, 'Hết lượt đọc hôm nay', 429);
      await bump(env, k, day);
      const r = await upstreamTts(env, p, v);
      const prov = (r.headers.get('x-tts-provider') || '').toLowerCase();
      // Chỉ nhận và đệm giọng miền Nam. Nguồn google (box tắt) → 503, không lưu R2.
      if (!r.ok || !/audio\//.test(r.headers.get('content-type') || '') || prov !== 'south') return E(req, 'Máy đọc giọng miền Nam đang tắt', 503);
      const buf = await r.arrayBuffer(); if (buf.byteLength < 300) return E(req, 'Máy đọc lỗi', 503);
      await env.MEDIA.put(key, buf, { httpMetadata: { contentType: 'audio/mpeg' } });
      bufs.push(buf);
    }
  } catch { return E(req, 'Máy đọc giọng miền Nam đang tắt', 503); }
  return send(bufs.length === 1 ? bufs[0] : concatBuf(bufs), anyMiss ? 'miss' : 'hit');
}

// Trợ lý: mô hình ngôn ngữ CHỈ chọn công cụ báo cáo + khoảng thời gian; không nhận dữ liệu công ty, không tạo con số.
const AI_TOOLS = ['pnl', 'revenue', 'cost', 'fuel', 'trips', 'vehicles', 'drivers', 'debts', 'expiring', 'safety', 'hours', 'anomaly', 'status', 'where', 'maint', 'dispatch', 'brief', 'none'];
// Lái xe: chỉ các công cụ về dữ liệu CỦA CHÍNH HỌ (ngoai = hỏi về công ty/người khác → từ chối).
const AI_DTOOLS = ['xe', 'chuyen', 'chiphi', 'ung', 'luong', 'giolai', 'giayto', 'viec', 'diemgiao', 'baoduong', 'ngoai', 'none'];
async function aiRoute(req, env, me, body) {
  if (!env.AI) return J(req, { tool: null });
  const q = str(body.q, 300); if (!q) return J(req, { tool: null });
  const k = 'ai:' + me.id, day = 864e5;
  if (await limited(env, k, 300, day)) return J(req, { tool: null });
  await bump(env, k, day);
  const drv = me.role === 'driver', tools = drv ? AI_DTOOLS : AI_TOOLS;
  const sys = drv ? 'Bạn phân loại câu hỏi tiếng Việt của một LÁI XE về dữ liệu của chính mình. Chỉ trả về JSON một dòng: {"tool":"...","period":"month","plate":""}.\n' +
    'tool: xe=xe tôi được giao; chuyen=số chuyến, km của tôi; chiphi=chi phí, đổ dầu tôi đã ghi; ung=yêu cầu ứng tiền, hoàn chi; luong=lương, phiếu lương; giolai=giờ lái, nghỉ; giayto=giấy tờ xe hết hạn; viec=việc được giao; diemgiao=điểm giao tiếp theo, địa chỉ, người nhận, còn bao xa, mấy giờ tới, dẫn đường; baoduong=bảo dưỡng, thay dầu máy, lốp, odo xe tôi; ngoai=hỏi về lãi lỗ/doanh thu công ty hay thông tin của người khác, xe khác; none=không liên quan.\n' +
    'Ví dụ: "tháng này tôi được bao nhiêu tiền" → {"tool":"luong","period":"month","plate":""}; "giao hàng cho ông nào" → {"tool":"diemgiao","period":"month","plate":""}; "xe sắp phải đi thay nhớt chưa" → {"tool":"baoduong","period":"month","plate":""}; "công ty tháng này lời bao nhiêu" → {"tool":"ngoai","period":"month","plate":""}; "lương của anh Tuấn bao nhiêu" → {"tool":"ngoai","period":"month","plate":""}.'
    : 'Bạn phân loại câu hỏi tiếng Việt của chủ doanh nghiệp vận tải. Chỉ trả về JSON một dòng: {"tool":"...","period":"...","plate":"..."}.\n' +
    'tool: pnl=lãi lỗ/lợi nhuận; revenue=doanh thu; cost=chi phí theo loại; fuel=dầu, nhiên liệu, định mức; trips=số chuyến, đúng giờ; vehicles=xếp hạng xe theo lãi; drivers=xếp hạng lái xe theo số chuyến; debts=công nợ khách hàng; expiring=giấy tờ, đăng kiểm, bảo hiểm, bảo dưỡng sắp hết hạn; safety=điểm lái an toàn; hours=giờ lái, vi phạm giờ lái; anomaly=chi phí bất thường; status=số xe đang chạy/dừng/mất tín hiệu; where=xe đang ở đâu, vị trí, bao giờ tới, còn bao xa; maint=bảo dưỡng theo km, thay dầu máy, thay/đảo lốp, odo; dispatch=lịch điều xe theo ngày, xe nào trống/rảnh, trùng giờ, chuyến chưa gán xe; brief=tóm tắt tình hình hôm nay, có gì cần lo; none=không liên quan. (expiring chỉ dùng cho giấy tờ/đăng kiểm/bảo hiểm theo ngày).\n' +
    'period: today|week|month|lastMonth|quarter|year (mặc định month). plate: biển số xe nếu có, không có thì "".\n' +
    'Ví dụ: "kiếm được bao nhiêu tiền quý này" → {"tool":"pnl","period":"quarter","plate":""}; "xe nào ăn dầu nhiều" → {"tool":"fuel","period":"month","plate":""}; "ai chạy nhiều nhất tuần rồi" → {"tool":"drivers","period":"week","plate":""}; "tiền vào bao nhiêu năm nay" → {"tool":"revenue","period":"year","plate":""}; "tốn tiền vào đâu" → {"tool":"cost","period":"month","plate":""}; "xe 29C-123.45 tháng trước thế nào" → {"tool":"pnl","period":"lastMonth","plate":"29C-123.45"}; "hôm nay trời đẹp không" → {"tool":"none","period":"month","plate":""}; "có cần đưa xe nào đi thay nhớt không" → {"tool":"maint","period":"month","plate":""}; "con 15C-368.68 lăn bánh tới khúc nào rồi" → {"tool":"where","period":"today","plate":"15C-368.68"}; "mai còn con nào nằm không" → {"tool":"dispatch","period":"today","plate":""}; "sáng nay mọi thứ ổn không" → {"tool":"brief","period":"today","plate":""}. Câu hỏi về tiền/kiếm/lời mà không nói rõ thì chọn pnl. Câu về xăng/dầu/uống xăng thì chọn fuel.';
  try {
    const r = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', { messages: [{ role: 'system', content: sys }, { role: 'user', content: q }], max_tokens: 80, temperature: 0, response_format: { type: 'json_schema', json_schema: { type: 'object', properties: { tool: { type: 'string', enum: tools }, period: { type: 'string', enum: ['today', 'week', 'month', 'lastMonth', 'quarter', 'year'] }, plate: { type: 'string' } }, required: ['tool', 'period'] } } });
    const resp = r?.response; let j = resp && typeof resp === 'object' ? resp : {}; if (typeof resp === 'string') { const m = resp.match(/\{[^}]*\}/); try { j = m ? JSON.parse(m[0]) : {}; } catch { j = {}; } }
    const tool = tools.includes(j.tool) && j.tool !== 'none' ? j.tool : null;
    return J(req, { tool, period: typeof j.period === 'string' ? j.period : 'month', plate: typeof j.plate === 'string' ? j.plate.slice(0, 15) : '', ...(body.debug ? { raw: JSON.stringify(resp).slice(0, 300) } : {}) });
  } catch (e) { console.error('ai', e); return J(req, { tool: null }); }
}

// Kiểm thử tự dọn: CHỈ chủ của công ty có tên chứa "Kiểm Thử" xoá được chính công ty đó (DB + ảnh R2 dưới mã công ty).
async function purgeTest(req, env, me, body) {
  const t = await env.DB.prepare('SELECT * FROM tenants WHERE id=?').bind(me.tenant_id).first();
  if (me.role !== 'owner' || !t || !/Kiểm Thử/.test(t.name) || body.confirm !== t.name) return E(req, 'Không được phép', 403);
  const tid = t.id;
  let cursor; do { const l = await env.MEDIA.list({ prefix: tid + '/', cursor }); if (l.objects.length) await env.MEDIA.delete(l.objects.map((o) => o.key)); cursor = l.truncated ? l.cursor : undefined; } while (cursor);
  await env.DB.batch(['sessions', 'rows', 'counters', 'media', 'users', 'push_subs', 'gps_pings', 'gps_km'].map((tb) => env.DB.prepare(`DELETE FROM ${tb} WHERE tenant_id=?`).bind(tid)).concat([env.DB.prepare('DELETE FROM tenants WHERE id=?').bind(tid)]));
  return J(req, { ok: true, purged: tid });
}

// Sao lưu D1 → R2 mỗi ngày (giữ 30 bản).
export async function backup(env) {
  const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), out = {};
  for (const t of ['tenants', 'users', 'rows', 'counters', 'media']) {
    out[t] = []; let off = 0;
    for (;;) { const r = (await env.DB.prepare(`SELECT * FROM ${t} LIMIT 2000 OFFSET ${off}`).all()).results; out[t].push(...r); if (r.length < 2000) break; off += 2000; }
  }
  const gz = new Response(new Blob([JSON.stringify({ at: Date.now(), ...out })]).stream().pipeThrough(new CompressionStream('gzip')));
  await env.MEDIA.put(`_backup/${env.APP_SLUG || 'app'}-db-${day}.json.gz`, await gz.arrayBuffer(), { httpMetadata: { contentType: 'application/gzip' } });
  const list = await env.MEDIA.list({ prefix: '_backup/' });
  const old = list.objects.map((o) => o.key).sort().slice(0, -30);
  if (old.length) await env.MEDIA.delete(old);
  await env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(Date.now()).run();
  await env.DB.prepare('DELETE FROM attempts WHERE since < ?').bind(Date.now() - 864e5).run();
  return { day, rows: out.rows.length };
}

// Biên nhận giao hàng công khai cho khách (không cần đăng nhập) – chỉ mở được khi đúng mã bí mật của chuyến; không cho máy tìm kiếm lập chỉ mục.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function receipt(req, env, [tid, tripId, tok, kind, photoId]) {
  const no = () => new Response('Không tìm thấy biên nhận hoặc link đã hết hiệu lực.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex, nofollow' } });
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(tid || '') || !/^[A-Za-z0-9_-]{2,80}$/.test(tripId || '') || !/^[a-z0-9]{16,40}$/.test(tok || '')) return no();
  const r = await env.DB.prepare("SELECT data FROM rows WHERE tenant_id=? AND coll='trips' AND id=? AND deleted=0").bind(tid, tripId).first();
  if (!r) return no();
  const t = JSON.parse(r.data); if (t.shareToken !== tok) return no();
  const base = `/api/bien-nhan/${tid}/${tripId}/${tok}`;
  if (kind === 'img') {
    const ok = [t.signatureId, ...(Array.isArray(t.podPhotoIds) ? t.podPhotoIds : [])].includes(photoId); if (!ok) return no();
    const o = await env.MEDIA.get(`${tid}/${photoId}`); if (!o) return no();
    return new Response(o.body, { headers: { 'content-type': o.httpMetadata?.contentType || 'image/webp', 'cache-control': 'private, max-age=86400', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff' } });
  }
  const ten = await env.DB.prepare("SELECT data FROM rows WHERE tenant_id=? AND coll='tenants' AND id=?").bind(tid, tid).first(), td = ten ? JSON.parse(ten.data) : {}, P = td.profile || {};
  const veh = t.vehicleId ? await env.DB.prepare("SELECT data FROM rows WHERE tenant_id=? AND coll='vehicles' AND id=?").bind(tid, t.vehicleId).first() : null, plate = veh ? JSON.parse(veh.data).plate : '';
  const sb = t.signedBy, vn = (ms) => new Date(Number(ms) + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 16).replace(/^(\d+)-(\d+)-(\d+)/, '$3/$2/$1');
  const img = (id, alt, cls) => `<img src="${base}/img/${esc(id)}" alt="${esc(alt)}" class="${cls}">`;
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Biên nhận giao hàng ${esc(t.orderNo || t.code)}</title>
<style>body{font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;margin:0;background:#eef2f7;color:#0f172a}main{max-width:640px;margin:0 auto;background:#fff;padding:20px 18px 28px}h1{font-size:20px;margin:6px 0 2px;color:#0b2a5b}.mu{color:#64748b;font-size:13px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{text-align:left;padding:7px 4px;border-bottom:1px solid #e2e8f0;vertical-align:top}th{width:36%;color:#475569;font-weight:600}.sig{border:1px solid #cbd5e1;border-radius:8px;height:110px;width:100%;object-fit:contain;background:#fff}.ph{width:30%;aspect-ratio:1;object-fit:cover;border-radius:8px;margin:4px 1% 0 0}.ok{background:#dcfce7;color:#166534;border-radius:8px;padding:8px 10px;margin-top:14px;font-weight:600}button{margin-top:16px;height:44px;padding:0 18px;border:0;border-radius:10px;background:#1d5fe0;color:#fff;font-size:15px}@media print{button{display:none}body{background:#fff}}</style></head>
<body><main data-testid="public-receipt"><div class="mu">${esc(P.legalName || td.name || '')}${P.phone ? ' · ĐT ' + esc(P.phone) : ''}</div><h1>BIÊN NHẬN GIAO HÀNG</h1><div class="mu">Lệnh ${esc(t.orderNo || t.code)} · ngày ${esc(String(t.date || '').split('-').reverse().join('/'))}</div>
<table><tr><th>Khách hàng</th><td>${esc(t.customer)}</td></tr><tr><th>Tuyến</th><td>${esc(t.from)} → ${esc(t.deliveryAddress || t.to)}</td></tr><tr><th>Xe</th><td>${esc(plate)}</td></tr><tr><th>Khối lượng</th><td>${t.weighKg ? esc(Number(t.weighKg).toLocaleString('vi-VN')) + ' kg' : esc(t.weightTons) + ' tấn'}</td></tr>
<tr><th>Trạng thái</th><td>${t.status === 'delivered' ? 'Đã giao' + (t.completedAt ? ' lúc ' + esc(vn(t.completedAt)) : '') : 'Đang giao'}</td></tr></table>
${sb ? `<div class="ok">Người nhận: ${esc(sb.name)}${sb.phone ? ' · ' + esc(sb.phone) : ''} · ký lúc ${esc(vn(sb.at))}</div>` : ''}
${t.signatureId ? `<p class="mu" style="margin:12px 0 4px">Chữ ký người nhận</p>${img(t.signatureId, 'Chữ ký người nhận', 'sig')}` : '<p class="mu">Chưa có chữ ký người nhận.</p>'}
${Array.isArray(t.podPhotoIds) && t.podPhotoIds.length ? `<p class="mu" style="margin:12px 0 0">Ảnh giao hàng</p>${t.podPhotoIds.slice(0, 6).map((p) => img(p, 'Ảnh giao hàng', 'ph')).join('')}` : ''}
<button onclick="print()">In / Lưu PDF</button></main></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'" } });
}

// Cấp link biên nhận cho 1 chuyến (lái xe của chuyến hoặc nhân viên văn phòng cùng doanh nghiệp). Mã ngẫu nhiên lưu trong chuyến, không đổi về sau.
async function receiptLink(req, env, me, body) {
  const id = str(body.tripId, 80), tid = me.tenant_id;
  const r = await env.DB.prepare("SELECT data, driver_id FROM rows WHERE tenant_id=? AND coll='trips' AND id=? AND deleted=0").bind(tid, id).first();
  if (!r) return E(req, 'Chuyến chưa lên máy chủ – thử lại khi có mạng', 404);
  if (me.role === 'driver' && r.driver_id !== me.driver_id) return E(req, 'Không được phép', 403);
  const t = JSON.parse(r.data);
  if (!t.shareToken) {
    const a = new Uint8Array(16); crypto.getRandomValues(a); t.shareToken = Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
    await env.DB.prepare("UPDATE rows SET data=? WHERE tenant_id=? AND coll='trips' AND id=?").bind(JSON.stringify(t), tid, id).run();
  }
  return J(req, { url: `${new URL(req.url).origin}/api/bien-nhan/${tid}/${id}/${t.shareToken}` });
}

// ---------------- Thông báo đẩy (Web Push, VAPID) ----------------
// Khoá VAPID là bí mật của Worker (VAPID_PUBLIC, VAPID_PRIVATE_JWK, VAPID_SUBJECT) – không nằm trong mã.
// Đăng ký lưu ở bảng D1 push_subs. Mỗi thông báo (notices) mới tạo → đẩy tới máy của người nhận; giấy tờ sắp hết hạn → đẩy mỗi sáng 8:00.
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)), (c) => c.charCodeAt(0));
const cat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const te = new TextEncoder();
async function hkdf(salt, ikm, info, len) { const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']); return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8)); }
let vapidKey = null;
export async function vapidAuth(env, endpoint) {
  if (!vapidKey) vapidKey = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))), body = b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT || 'mailto:admin@vkwebapp.com' })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, vapidKey, te.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${env.VAPID_PUBLIC}`;
}
/** Mã hoá nội dung theo RFC 8291 (aes128gcm). */
export async function encryptPush(p256dh, auth, payload) {
  const ua = unb64u(p256dh), au = unb64u(auth);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(au, shared, cat(te.encode('WebPush: info\0'), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(te.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
async function sendPush(env, sub, msg, urgent) {
  try {
    const body = await encryptPush(sub.p256dh, sub.auth, JSON.stringify(msg));
    const r = await fetch(sub.endpoint, { method: 'POST', headers: { authorization: await vapidAuth(env, sub.endpoint), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: urgent ? 'high' : 'normal' }, body });
    if (r.status === 404 || r.status === 410) await env.DB.prepare('DELETE FROM push_subs WHERE endpoint=?').bind(sub.endpoint).run();
    return r.status;
  } catch (e) { console.error('push', e && e.message); return 0; }
}
/** Đẩy 1 thông báo tới đúng người nhận: userId / lái xe (driverId) / cả vai trò trong doanh nghiệp. Bỏ qua máy của chính người gửi. */
async function pushNotice(env, tid, n, exceptUser) {
  if (!env.VAPID_PRIVATE_JWK || !env.VAPID_PUBLIC) return 0;
  let q, a;
  if (n.userId) { q = 'SELECT * FROM push_subs WHERE tenant_id=? AND user_id=?'; a = [tid, n.userId]; }
  else if (n.driverId) { q = "SELECT * FROM push_subs WHERE tenant_id=? AND role='driver' AND driver_id=?"; a = [tid, n.driverId]; }
  else if (n.role) { q = 'SELECT * FROM push_subs WHERE tenant_id=? AND role=?'; a = [tid, n.role]; }
  else return 0;
  const subs = (await env.DB.prepare(q).bind(...a).all()).results.filter((s) => s.user_id !== exceptUser).slice(0, 20);
  const msg = { title: str(n.title, 120), body: str(n.body, 240), url: str(n.to || '', 200), level: n.level || 'thuong', tag: str(n.id || n.title, 80) };
  const st = await Promise.all(subs.map((s) => sendPush(env, s, msg, n.level === 'khan')));
  return st.filter((x) => x >= 200 && x < 300).length;
}
async function pushRoute(req, env, me, sub, body) {
  if (sub === 'key') return J(req, { key: env.VAPID_PUBLIC || '' });
  if (sub === 'subscribe') {
    const ep = str(body.endpoint, 600), k = body.keys || {};
    if (!/^https:\/\//.test(ep) || !/^[A-Za-z0-9_-]{60,120}$/.test(k.p256dh || '') || !/^[A-Za-z0-9_-]{16,40}$/.test(k.auth || '')) return E(req, 'Đăng ký thông báo không hợp lệ');
    await env.DB.prepare('INSERT INTO push_subs(endpoint,tenant_id,user_id,role,driver_id,p256dh,auth,ua,created_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET tenant_id=excluded.tenant_id,user_id=excluded.user_id,role=excluded.role,driver_id=excluded.driver_id,p256dh=excluded.p256dh,auth=excluded.auth,ua=excluded.ua')
      .bind(ep, me.tenant_id, me.id, me.role, me.driver_id || null, k.p256dh, k.auth, str(req.headers.get('user-agent'), 160), Date.now()).run();
    return J(req, { ok: true });
  }
  if (sub === 'unsubscribe') { await env.DB.prepare('DELETE FROM push_subs WHERE endpoint=? AND user_id=?').bind(str(body.endpoint, 600), me.id).run(); return J(req, { ok: true }); }
  if (sub === 'expiring' && me.role === 'owner') return J(req, { sent: await pushExpiring(env, me.tenant_id) }); // chạy thử nhắc hạn cho riêng doanh nghiệp mình
  if (sub === 'test') { const n = await pushNotice(env, me.tenant_id, { userId: me.id, level: 'cao', title: 'Thử thông báo Manager Car', body: 'Máy này đã nhận được thông báo đẩy.', to: me.role === 'driver' ? '/driver/thong-bao' : '/owner' }); return J(req, { sent: n }); }
  return E(req, 'Không tìm thấy', 404);
}
/** Mỗi sáng: giấy tờ xe / bằng lái còn 30, 7, 3, 1, 0 ngày hoặc đã quá hạn (nhắc mỗi thứ Hai) → đẩy cho chủ, quản lý, điều xe; bằng lái → cả lái xe. */
export async function pushExpiring(env, only) {
  if (!env.VAPID_PRIVATE_JWK) return 0;
  let sent = 0;
  const tids = only ? [only] : (await env.DB.prepare('SELECT DISTINCT tenant_id FROM push_subs').all()).results.map((r) => r.tenant_id);
  const today = new Date(Date.now() + 7 * 3600e3), d0 = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()), monday = today.getUTCDay() === 1;
  const left = (iso) => { const t = Date.parse(String(iso || '').slice(0, 10) + 'T00:00:00Z'); return Number.isFinite(t) ? Math.round((t - d0) / 864e5) : null; };
  const due = (n) => n != null && ([30, 7, 3, 1, 0].includes(n) || (n < 0 && monday));
  for (const tid of tids) {
    const rows = (await env.DB.prepare("SELECT coll,data FROM rows WHERE tenant_id=? AND deleted=0 AND coll IN ('vehicles','vehicleDocs','drivers')").bind(tid).all()).results.map((r) => ({ c: r.coll, d: JSON.parse(r.data) }));
    const plate = (id) => rows.find((r) => r.c === 'vehicles' && r.d.id === id)?.d.plate || '';
    const items = [];
    for (const { c, d } of rows) {
      if (c === 'vehicles') { for (const [k, l] of [['registrationDue', 'Đăng kiểm'], ['insuranceDue', 'Bảo hiểm']]) { const n = left(d[k]); if (due(n)) items.push({ what: `${l} xe ${d.plate}`, n, driverId: d.driverId }); } }
      if (c === 'vehicleDocs') { const n = left(d.expires); if (due(n)) items.push({ what: `Giấy tờ ${d.no || d.kind || ''} xe ${plate(d.vehicleId)}`, n }); }
      if (c === 'drivers') { const n = left(d.licenseDue); if (due(n)) items.push({ what: `Bằng lái ${d.name}`, n, driverId: d.id, own: true }); }
    }
    for (const it of items.slice(0, 40)) {
      const body = it.n < 0 ? `Đã quá hạn ${-it.n} ngày – gia hạn ngay` : it.n === 0 ? 'Hết hạn hôm nay' : `Còn ${it.n} ngày`;
      const n = { level: it.n <= 3 ? 'khan' : 'cao', title: `${it.what} sắp hết hạn`, body, to: '/owner/xe/giay-to', id: `exp-${it.what}-${it.n}` };
      for (const role of ['owner', 'manager', 'dispatcher']) sent += await pushNotice(env, tid, { ...n, role });
      if (it.own && it.driverId) sent += await pushNotice(env, tid, { ...n, driverId: it.driverId, to: '/driver/giay-to' });
    }
    // Bảo dưỡng / lốp theo km: odo ước tính = odo nhập tay + km GPS các ngày sau lần nhập. Còn ≤ 500 km: nhắc mỗi sáng; quá mốc: nhắc thứ Hai.
    const kmRows = (await env.DB.prepare('SELECT vehicle_id, day, km FROM gps_km WHERE tenant_id=?').bind(tid).all()).results;
    for (const { c, d } of rows) {
      if (c !== 'vehicles') continue;
      const est = estOdoSrv(d, kmRows);
      for (const it of maintItemsSrv(d)) {
        const rem = Math.round(it.dueKm - est); if (!(rem <= 500 && (rem > 0 || monday))) continue;
        const n = { level: rem <= 0 ? 'khan' : 'cao', title: `${it.label} xe ${d.plate}`, body: rem <= 0 ? `Đã quá mốc ${(-rem).toLocaleString('vi-VN')} km (odo ~${Math.round(est).toLocaleString('vi-VN')} km)` : `Còn ${rem.toLocaleString('vi-VN')} km (odo ~${Math.round(est).toLocaleString('vi-VN')} km)`, to: '/owner/xe/theo-km', id: `km-${d.id}-${it.id}` };
        for (const role of ['owner', 'manager', 'dispatcher']) sent += await pushNotice(env, tid, { ...n, role });
      }
    }
  }
  return sent;
}
const vnDay = (ms) => new Date(Number(ms) + 7 * 3600e3).toISOString().slice(0, 10);
export function estOdoSrv(v, kmRows) { const d0 = v.odoAt ? vnDay(v.odoAt) : ''; return (Number(v.odometerKm) || 0) + kmRows.filter((r) => r.vehicle_id === v.id && r.day > d0).reduce((a, r) => a + r.km, 0); }
export function maintItemsSrv(v) {
  const plan = Array.isArray(v.maintPlan) ? v.maintPlan : [];
  const out = plan.filter((x) => Number(x.everyKm) > 0).map((x) => ({ id: String(x.id), label: String(x.label || 'Bảo dưỡng').slice(0, 60), dueKm: (Number(x.lastKm) || 0) + Number(x.everyKm) }));
  if (!out.length && Number(v.nextServiceKm) > 0) out.push({ id: 'next', label: 'Bảo dưỡng định kỳ', dueKm: Number(v.nextServiceKm) });
  return out;
}

// ---------- GPS điện thoại lái xe ----------
// Lái xe đang chạy chuyến / đang lái: app gửi gói điểm (mỗi 1–2 phút). Lưu bảng gps_pings (giữ 90 ngày).
// Vị trí trực tiếp KHÔNG ghi vào bản ghi xe (tránh đè chỉnh sửa của văn phòng); chủ xe đọc /api/gps/live.
const GPS_KEEP_DAYS = 90;
async function gpsRoute(req, env, me, sub, body, url) {
  const tid = me.tenant_id, now = Date.now();
  if (sub === 'ping' && req.method === 'POST') {
    if (me.role !== 'driver' || !me.driver_id) return E(req, 'Chỉ app lái xe gửi vị trí', 403);
    const vid = str(body.vehicleId, 40), trip = str(body.tripId || '', 40) || null;
    const drow = await env.DB.prepare("SELECT data FROM rows WHERE tenant_id=? AND coll='drivers' AND id=? AND deleted=0").bind(tid, me.driver_id).first();
    const dd = drow ? JSON.parse(drow.data) : {};
    const mineV = [dd.vehicleId, ...(dd.vehicleIds || [])].filter(Boolean);
    if (!vid || !mineV.includes(vid)) return E(req, 'Xe không được giao cho bạn', 403);
    const pts = (Array.isArray(body.pts) ? body.pts : []).slice(-60).map((p) => ({ at: Math.round(Number(p.at)), lat: Number(p.lat), lng: Number(p.lng), speed: Number(p.speed) || 0, acc: Number(p.acc) || null }))
      .filter((p) => p.at > now - 24 * 3600e3 && p.at < now + 300e3 && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 && (p.lat || p.lng) && p.speed >= 0 && p.speed < 250);
    // Cộng km theo ngày (giờ VN) cho odo ước tính: nối với điểm cuối đã lưu; bỏ đoạn "nhảy" (> 130 km/h) hoặc cách quá 3 giờ.
    if (pts.length) {
      const sorted = [...pts].sort((a, b) => a.at - b.at), prev = await env.DB.prepare('SELECT at, lat, lng FROM gps_pings WHERE tenant_id=? AND vehicle_id=? AND at<? ORDER BY at DESC LIMIT 1').bind(tid, vid, sorted[0].at).first();
      const byDay = {}; let a = prev;
      for (const b of sorted) { if (a && b.at > a.at) { const km = hav(a, b), h = (b.at - a.at) / 3600e3; if (km > 0.02 && h < 3 && km / Math.max(h, 1 / 3600) <= 130) { const d = new Date(b.at + 7 * 3600e3).toISOString().slice(0, 10); byDay[d] = (byDay[d] || 0) + km; } } a = b; }
      const ds = Object.entries(byDay); if (ds.length) await env.DB.batch(ds.map(([d, km]) => env.DB.prepare('INSERT INTO gps_km(tenant_id,vehicle_id,day,km) VALUES(?,?,?,?) ON CONFLICT(tenant_id,vehicle_id,day) DO UPDATE SET km=km+excluded.km').bind(tid, vid, d, Math.round(km * 1000) / 1000)));
    }
    if (pts.length) await env.DB.batch(pts.map((p) => env.DB.prepare('INSERT INTO gps_pings(tenant_id,driver_id,vehicle_id,trip_id,at,lat,lng,speed,acc,src) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind(tid, me.driver_id, vid, trip, p.at, Math.round(p.lat * 1e6) / 1e6, Math.round(p.lng * 1e6) / 1e6, Math.round(p.speed * 10) / 10, p.acc, 'phone')));
    return J(req, { ok: true, saved: pts.length });
  }
  if (sub === 'km' && req.method === 'GET' && me.role === 'driver') { // lái xe: chỉ km của xe mình được giao (trợ lý hỏi bảo dưỡng)
    if (!me.driver_id) return J(req, { days: [] });
    const drow = await env.DB.prepare("SELECT data FROM rows WHERE tenant_id=? AND coll='drivers' AND id=? AND deleted=0").bind(tid, me.driver_id).first();
    const dd = drow ? JSON.parse(drow.data) : {};
    const vr = (await env.DB.prepare("SELECT id FROM rows WHERE tenant_id=? AND coll='vehicles' AND deleted=0 AND json_extract(data,'$.driverId')=?").bind(tid, me.driver_id).all()).results.map((x) => x.id);
    const mine = [...new Set([dd.vehicleId, ...(dd.vehicleIds || []), ...vr].filter(Boolean))].slice(0, 10);
    if (!mine.length) return J(req, { days: [] });
    const from = new Date(now + 7 * 3600e3 - 400 * 864e5).toISOString().slice(0, 10);
    const r = await env.DB.prepare(`SELECT vehicle_id, day, km FROM gps_km WHERE tenant_id=? AND day>=? AND vehicle_id IN (${mine.map(() => '?').join(',')})`).bind(tid, from, ...mine).all();
    return J(req, { days: r.results });
  }
  if (me.role === 'driver') return E(req, 'Không được phép', 403);
  if (sub === 'live') {
    const since = now - 24 * 3600e3;
    const r = await env.DB.prepare(`SELECT g.vehicle_id, g.driver_id, g.trip_id, g.at, g.lat, g.lng, g.speed, g.acc, g.src FROM gps_pings g
      JOIN (SELECT vehicle_id, MAX(at) m FROM gps_pings WHERE tenant_id=? AND at>? GROUP BY vehicle_id) x ON g.vehicle_id=x.vehicle_id AND g.at=x.m WHERE g.tenant_id=?`).bind(tid, since, tid).all();
    const av = await env.DB.prepare('SELECT vehicle_id, AVG(speed) a FROM gps_pings WHERE tenant_id=? AND at>? AND speed>5 GROUP BY vehicle_id').bind(tid, now - 30 * 60e3).all();
    const am = Object.fromEntries(av.results.map((x) => [x.vehicle_id, Math.round(x.a)]));
    return J(req, { now, live: r.results.map((x) => ({ ...x, avg30: am[x.vehicle_id] || null })) });
  }
  if (sub === 'km') { // km GPS theo ngày từng xe (400 ngày gần nhất) – cộng vào odo nhập tay để nhắc bảo dưỡng theo km
    const from = new Date(now + 7 * 3600e3 - 400 * 864e5).toISOString().slice(0, 10);
    const r = await env.DB.prepare('SELECT vehicle_id, day, km FROM gps_km WHERE tenant_id=? AND day>=? ORDER BY day').bind(tid, from).all();
    return J(req, { days: r.results });
  }
  if (sub === 'track') {
    // Xem lại hành trình: theo chuyến (t=) hoặc theo xe + khoảng thời gian (v=, from=, to=). Tối đa 5000 điểm.
    const vid = str(url.searchParams.get('v') || '', 40), trip = str(url.searchParams.get('t') || '', 40);
    const from = Math.max(Number(url.searchParams.get('from')) || now - 12 * 3600e3, now - GPS_KEEP_DAYS * 864e5), to = Number(url.searchParams.get('to')) || now + 60e3;
    const r = trip
      ? await env.DB.prepare('SELECT at, lat, lng, speed, trip_id, vehicle_id FROM gps_pings WHERE tenant_id=? AND trip_id=? ORDER BY at LIMIT 5000').bind(tid, trip).all()
      : await env.DB.prepare('SELECT at, lat, lng, speed, trip_id, vehicle_id FROM gps_pings WHERE tenant_id=? AND vehicle_id=? AND at>=? AND at<? ORDER BY at LIMIT 5000').bind(tid, vid, from, to).all();
    return J(req, { pts: r.results });
  }
  return E(req, 'Không tìm thấy', 404);
}
export async function gpsCleanup(env) { await env.DB.prepare('DELETE FROM gps_pings WHERE at<?').bind(Date.now() - GPS_KEEP_DAYS * 864e5).run(); }

// ---------- Hàng rào địa lý, giờ đến dự kiến, link theo dõi cho khách ----------
const hav = (a, b) => { const R = 6371, r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
/** Giờ đến dự kiến: đường chim bay × 1,3 (đường bộ) ÷ tốc độ chạy trung bình 30 phút gần nhất (giới hạn 25–60 km/h, mặc định 40). */
export function etaOf(pos, dest, avg) { const km = hav(pos, dest) * 1.3, v = Math.max(25, Math.min(60, Number(avg) || 40)); return { km: Math.round(km * 10) / 10, at: Number(pos.at || Date.now()) + (km / v) * 3600e3 }; }
async function trackLink(req, env, me, body) {
  if (me.role === 'driver') return E(req, 'Không được phép', 403);
  const id = str(body.tripId, 80), tid = me.tenant_id, hours = Math.max(1, Math.min(72, Number(body.hours) || 24));
  const r = await env.DB.prepare("SELECT data FROM rows WHERE tenant_id=? AND coll='trips' AND id=? AND deleted=0").bind(tid, id).first();
  if (!r) return E(req, 'Chuyến chưa lên máy chủ – thử lại khi có mạng', 404);
  const t = JSON.parse(r.data);
  if (t.status === 'cancelled' || t.status === 'delivered') return E(req, 'Chuyến đã kết thúc – không cần theo dõi', 409);
  if (!t.trackToken || !(t.trackExp > Date.now())) { const a = new Uint8Array(16); crypto.getRandomValues(a); t.trackToken = Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24); }
  t.trackExp = Date.now() + hours * 3600e3;
  await env.DB.prepare("UPDATE rows SET data=? WHERE tenant_id=? AND coll='trips' AND id=?").bind(JSON.stringify(t), tid, id).run();
  return J(req, { url: `${new URL(req.url).origin}/api/theo-doi/${tid}/${id}/${t.trackToken}`, exp: t.trackExp });
}
async function trackPublic(req, env, [tid, tripId, tok, kind]) {
  const H = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' };
  const no = (m = 'Link theo dõi không đúng hoặc đã hết hạn.') => kind === 'data' ? new Response(JSON.stringify({ error: m }), { status: 404, headers: { ...H, 'content-type': 'application/json; charset=utf-8' } }) : new Response(m, { status: 404, headers: { ...H, 'content-type': 'text/plain; charset=utf-8' } });
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(tid || '') || !/^[A-Za-z0-9_-]{2,80}$/.test(tripId || '') || !/^[a-z0-9]{16,40}$/.test(tok || '')) return no();
  const r = await env.DB.prepare("SELECT data FROM rows WHERE tenant_id=? AND coll='trips' AND id=? AND deleted=0").bind(tid, tripId).first();
  if (!r) return no();
  const t = JSON.parse(r.data); if (!t.trackToken || t.trackToken !== tok) return no();
  if (!(t.trackExp > Date.now())) return no('Link theo dõi đã hết hạn. Vui lòng liên hệ đơn vị vận tải để lấy link mới.');
  if (kind === 'data') {
    // CHỈ trả vị trí + giờ đến dự kiến của đúng chuyến này. Không biển số, không tên lái xe, không hàng hoá, không giá.
    const dest = Number.isFinite(t.destLat) && Number.isFinite(t.destLng) ? { lat: t.destLat, lng: t.destLng } : null;
    if (t.status === 'delivered') return new Response(JSON.stringify({ status: 'delivered', at: t.completedAt || null }), { headers: { ...H, 'content-type': 'application/json; charset=utf-8' } });
    if (t.status === 'cancelled') return no();
    const p = t.status === 'running' ? await env.DB.prepare('SELECT at, lat, lng, speed FROM gps_pings WHERE tenant_id=? AND trip_id=? AND at>? ORDER BY at DESC LIMIT 1').bind(tid, tripId, Date.now() - 6 * 3600e3).first() : null;
    let eta = null;
    if (p && dest) { const av = await env.DB.prepare('SELECT AVG(speed) a FROM gps_pings WHERE tenant_id=? AND trip_id=? AND at>? AND speed>5').bind(tid, tripId, Date.now() - 30 * 60e3).first(); eta = etaOf(p, dest, av?.a); }
    const out = { status: t.arrivedAt ? 'arrived' : t.status === 'running' ? 'running' : 'pending', pos: p ? { lat: p.lat, lng: p.lng, at: p.at } : null, dest, eta: t.arrivedAt ? null : eta, arrivedAt: t.arrivedAt || null, exp: t.trackExp };
    return new Response(JSON.stringify(out), { headers: { ...H, 'content-type': 'application/json; charset=utf-8' } });
  }
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Theo dõi xe giao hàng</title>
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css">
<style>html,body{margin:0;height:100%;font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0f172a;background:#eef2f7}#map{position:absolute;inset:0}.box{position:absolute;left:10px;right:10px;bottom:34px;max-width:460px;margin:0 auto;background:#fff;border-radius:14px;box-shadow:0 4px 18px rgba(0,0,0,.18);padding:14px 16px}h1{font-size:17px;margin:0 0 4px}.big{font-size:22px;font-weight:700;color:#0b5bd3}.mu{color:#64748b;font-size:13px}.ok{color:#15803d}</style></head>
<body><div id="map"></div><div class="box" data-testid="track-box"><h1>Theo dõi xe giao hàng</h1><div id="st" class="big">Đang tải…</div><div id="sub" class="mu"></div><div class="mu" style="margin-top:6px">Tự cập nhật mỗi 30 giây · chỉ hiện vị trí xe và giờ đến dự kiến.</div></div>
<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<script>
const U=location.pathname.replace(/[/]$/,'')+'/data';let m,car,pin;const hm=(x)=>new Date(x).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'});
const ago=(x)=>{const n=Math.round((Date.now()-x)/6e4);return n<1?'vừa xong':n<60?n+' phút trước':Math.round(n/60)+' giờ trước'};
function dot(c){const e=document.createElement('div');e.style.cssText='width:22px;height:22px;border-radius:50%;background:'+c+';border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)';return e}
async function tick(){let d;try{const r=await fetch(U,{cache:'no-store'});d=await r.json();if(!r.ok)throw new Error(d.error)}catch(e){document.getElementById('st').textContent=e.message||'Mất kết nối';return}
const st=document.getElementById('st'),sub=document.getElementById('sub');document.body.dataset.status=d.status;
if(d.status==='delivered'){st.textContent='Đã giao hàng';st.className='big ok';sub.textContent=d.at?'Lúc '+hm(d.at):'';if(car)car.remove();return}
if(d.status==='arrived'){st.textContent='Xe đã đến điểm giao';st.className='big ok';sub.textContent='Lúc '+hm(d.arrivedAt)}
else if(d.eta){st.textContent='Dự kiến đến khoảng '+hm(d.eta.at);sub.textContent='Còn khoảng '+String(d.eta.km).replace('.',',')+' km · vị trí cập nhật '+ago(d.pos.at)}
else if(d.pos){st.textContent='Xe đang trên đường';sub.textContent='Vị trí cập nhật '+ago(d.pos.at)}
else{st.textContent=d.status==='pending'?'Xe chưa xuất phát':'Chưa có vị trí xe';sub.textContent='Trang sẽ tự cập nhật khi có vị trí.'}
if(!window.maplibregl)return;const c=d.pos||d.dest;if(!c)return;
if(!m){m=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/positron',center:[c.lng,c.lat],zoom:11,attributionControl:{compact:true}})}
if(d.dest&&!pin)pin=new maplibregl.Marker({element:dot('#c2410c')}).setLngLat([d.dest.lng,d.dest.lat]).addTo(m);
if(d.pos){if(!car)car=new maplibregl.Marker({element:dot('#1d5fe0')}).setLngLat([d.pos.lng,d.pos.lat]).addTo(m);else car.setLngLat([d.pos.lng,d.pos.lat]);
if(d.dest){const b=new maplibregl.LngLatBounds([d.pos.lng,d.pos.lat],[d.pos.lng,d.pos.lat]);b.extend([d.dest.lng,d.dest.lat]);m.fitBounds(b,{padding:{top:40,left:40,right:40,bottom:170},maxZoom:14,duration:0})}}}
tick();setInterval(tick,30000);
</script></body></html>`;
  return new Response(html, { headers: { ...H, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; script-src 'unsafe-inline' https://unpkg.com; style-src 'unsafe-inline' https://unpkg.com; img-src data: blob: https:; connect-src 'self' https://tiles.openfreemap.org; worker-src blob:; font-src https://tiles.openfreemap.org; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" } });
}
// Tìm toạ độ theo địa chỉ (OpenStreetMap Nominatim – miễn phí, không cần tài khoản; giới hạn 100 lần/ngày/doanh nghiệp).
async function geocode(req, env, me, url) {
  if (me.role === 'driver') return E(req, 'Không được phép', 403);
  const q = str(url.searchParams.get('q') || '', 200).trim(); if (q.length < 4) return E(req, 'Nhập địa chỉ cụ thể hơn');
  const k = 'geo:' + me.tenant_id, day = 864e5; if (await limited(env, k, 100, day)) return E(req, 'Hết lượt tìm hôm nay', 429); await bump(env, k, day);
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=vn&accept-language=vi&q=' + encodeURIComponent(q), { headers: { 'user-agent': 'FleetPro/1.0 (admin@vkwebapp.com)' }, signal: AbortSignal.timeout(8000) });
    const j = r.ok ? await r.json() : []; if (!j[0]) return J(req, { found: false });
    return J(req, { found: true, lat: +(+j[0].lat).toFixed(6), lng: +(+j[0].lon).toFixed(6), label: str(j[0].display_name, 200) });
  } catch { return E(req, 'Máy chủ bản đồ không phản hồi', 503); }
}
