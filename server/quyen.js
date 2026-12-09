// Phân quyền chi tiết phía máy chủ: nạp ma trận của người dùng, chặn MỌI nhánh /api/sx/*, lọc cột giá vốn / lương.
// Ma trận + vai trò mẫu: ../shared/quyen.js. Trang quản lý: /api/sx/phan-quyen (chỉ chủ).
import { MUC, DAC_BIET, HANH_DONG, VAI_TRO_MAU, MAU_THEO_ROLE, CO_SO, chuanHoaQuyen, coQuyen, coDacBiet, phamVi } from '../shared/quyen.js'
import { NGANH } from '../shared/nganh/index.js'
import { BANG_THEM } from './mo-dun/index.js'
import { rid, one, all, str } from './db.js'
import { nhatKy } from './audit.js'

/** Bảng/nhánh API → mục quyền (nhiều mục = có một trong các mục là được). */
const BANG = {
  'ma-day': ['danh-muc-hang', 'kho-day'], 'quy-cach': ['cong-doan', 'danh-muc-hang'], 'san-pham': ['cong-doan', 'danh-muc-hang', 'nhap-khau'], 'dinh-muc': ['cong-doan'], 'dinh-muc-cp': ['tham-so'], 'cong-doan': ['cong-doan'],
  khach: ['khach-hang'], 'don-hang': ['don-hang'], 'don-hang-dong': ['don-hang'], lenh: ['lenh-sx'], 'kho-tp': ['thanh-pham', 'nhap-khau'], 'gc-so': ['gia-cong'], 'so-gc': ['gia-cong'],
  'chi-phi-thang': ['bao-cao'], may: ['may-moc'], qc: ['chat-luong'], 'kho-day': ['kho-day'], 'ton-day': ['kho-day'], 'san-luong': ['lenh-sx'], 'tien-do': ['lenh-sx', 'ke-hoach'],
  ncc: ['ncc'], quy: ['thu-chi'], 'thu-chi': ['thu-chi'], 'so-quy': ['thu-chi'], 'cong-no': ['thu-chi', 'khach-hang', 'ncc'], 'ton-tp': ['thanh-pham', 'nhap-khau'], 'xuat-hoa-don': ['thanh-pham'], 'chenh-lech': ['bao-cao'],
  'nhan-vien': ['nhan-vien'], ca: ['cai-dat-ns'], xuong: ['cai-dat-ns'], 'don-gia-sl': ['cai-dat-ns'], 'giao-viec': ['giao-viec'], 'cham-cong': ['cham-cong'],
  'khoan-luong': ['luong'], 'bang-luong': ['luong'], 'luong-tam-tinh': ['luong'], 'ky-luong': ['luong'], 'ung-tien': ['ung-tien'],
  'dau-tu': ['dau-tu'], 'dau-tu-thang': ['dau-tu'], 'dau-tu-tong-hop': ['dau-tu'], kqkd: ['tong-quan'], 'chi-so': ['tong-quan'], 'nhat-ky': ['nhat-ky'],
  'doi-tac-hm': ['khach-hang', 'ncc', 'thu-chi'], duyet: ['giam-sat', 'thu-chi', 'ung-tien', 'don-hang'], 'canh-bao': ['giam-sat'], 'nhom-hang': ['danh-muc-hang'], dvt: ['danh-muc-hang'], 'lai-gop': ['tong-quan', 'ket-qua'], 'gia-thanh': ['bao-cao'], 'ai-lam-gi': ['bao-cao', 'giao-viec'], 'bao-cao-nv': ['luong'], anh: ['nhan-vien'], 'lich-su-nv': ['nhan-vien'],
  'ho-so-nhom': ['ho-so'], 'ho-so': ['ho-so'], bhld: ['nhan-vien'], 'tai-nan': ['nhan-vien'], 'het-han': ['ho-so', 'nhan-vien', 'may-moc', 'cai-dat-ns'],
  'nk-lo': ['nhap-khau'], 'hoa-don': ['thue'], andon: ['may-moc', 'lenh-sx'], oee: ['may-moc', 'bao-cao'], vat: ['thue'], 'xuat-ke-toan': ['thue'], 'nk-dong': ['nhap-khau'], 'nk-chi-phi': ['nhap-khau'], 'nk-gia-von': ['nhap-khau'], 'khoa-so': ['tong-quan', 'thu-chi', 'luong'],
  xe: ['thanh-pham'], 'chuyen-giao': ['thanh-pham'], 'chi-phi-giao': ['thanh-pham', 'don-hang'], 'tai-san': ['dau-tu'], 'tep-khach': ['khach-hang'], 'chi-tieu': ['chi-tieu'],
  'can-tru': ['thu-chi', 'khach-hang', 'ncc'], 'cong-no-tuoi': ['thu-chi', 'khach-hang', 'ncc'], 'hao-hut': ['kho-day', 'thanh-pham'], 'kiem-ke': ['kho-day'], 'phe-lieu': ['chat-luong', 'kho-day', 'thanh-pham'], 'phe-lieu-thang': ['chat-luong', 'kho-day', 'bao-cao'],
  'phan-bo-cp': ['dau-tu', 'thu-chi'], 'phan-bo-tinh': ['dau-tu', 'thu-chi', 'tong-quan'], vay: ['thu-chi'], 'vay-tinh': ['thu-chi', 'tong-quan'], 'bao-cao-ngay': ['tong-quan'], 'kqkd-so-sanh': ['tong-quan'], 'bc-tai-chinh': ['tong-quan'], 'bang-gia': ['don-hang', 'bao-cao'], 'ke-hoach-sx': ['ke-hoach', 'lenh-sx', 'kho-day'], 'tong-hop-kho': ['kho-day', 'thanh-pham', 'bao-cao'],
}
/** Danh mục tham chiếu (ô chọn trong nhiều trang): ai có ít nhất 1 quyền xem đều ĐỌC được; ghi vẫn theo mục. */
const DM_DOC = new Set(['ma-day', 'quy-cach', 'san-pham', 'dinh-muc', 'cong-doan', 'khach', 'ncc', 'lenh', 'may', 'ca', 'xuong', 'nhan-vien', 'don-hang', 'don-hang-dong', 'quy', 'khoa-so', 'tien-do', 'nhom-hang', 'dvt', 'ho-so-nhom', 'xe'])
const CAN_LUONG = new Set(['bang-luong', 'luong-tam-tinh', 'khoan-luong', 'ky-luong'])
const CAN_GIA_VON = new Set(['kqkd-so-sanh', 'bc-tai-chinh', 'bang-gia', 'chi-tieu', 'kqkd', 'chenh-lech', 'nk-gia-von', 'dau-tu-tong-hop', 'lai-gop', 'gia-thanh'])
const DUYET = new Set(['duyet', 'tu-choi', 'chi', 've-kho'])
const HD = { GET: 'x', POST: 't', PATCH: 's', DELETE: 'o' }, TEN_HD = Object.fromEntries(HANH_DONG), TEN_MUC = Object.fromEntries(MUC.map((x) => [x[0], x[1]]))

/** Tạo vai trò mẫu cho công ty lần đầu (không ghi đè vai trò đã sửa). */
export async function taoMau(env, tid) {
  const co = await all(env, 'SELECT ma FROM sx_vai_tro WHERE tenant_id=?', tid), now = Date.now()
  for (const v of VAI_TRO_MAU) if (!co.some((r) => r.ma === v.ma))
    await env.DB.prepare('INSERT OR IGNORE INTO sx_vai_tro(id,tenant_id,ma,ten,co_so,mau,quyen,mang,updated_at) VALUES(?,?,?,?,?,1,?,?,?)').bind(rid(), tid, v.ma, v.ten, v.co_so, JSON.stringify(v.quyen), v.mang ? JSON.stringify(v.mang) : null, now).run()
}
/** Quyền hiệu lực của người đang đăng nhập. Chưa gán vai trò → vai trò mẫu theo kiểu tài khoản. */
export async function napQuyen(env, me) {
  if (me.role === 'owner') return { chu: true, m: {}, d: [], vai_tro: { ten: 'Chủ công ty' } }
  await taoMau(env, me.tenant_id)
  const v = (me.vai_tro_id && (await one(env, 'SELECT * FROM sx_vai_tro WHERE tenant_id=? AND id=? AND deleted=0', me.tenant_id, me.vai_tro_id)))
    || (await one(env, 'SELECT * FROM sx_vai_tro WHERE tenant_id=? AND ma=? AND deleted=0', me.tenant_id, MAU_THEO_ROLE[me.role] || 'cong-nhan'))
  const q = v ? chuanHoaQuyen(JSON.parse(v.quyen || '{}')) : { m: {}, d: [] }
  return { ...q, mang: mangHopLe(me.mang) || mangHopLe(v?.mang), vai_tro: v ? { id: v.id, ma: v.ma, ten: v.ten } : null }
}
/** JSON ["ro-da",…] → danh sách hạng mục hợp lệ (null nếu trống = mọi hạng mục). */
export const mangHopLe = (v) => { try { const a = typeof v === 'string' ? JSON.parse(v) : v; const r = Array.isArray(a) ? a.filter((x) => NGANH[x]) : []; return r.length ? r : null } catch { return null } }
export { phamVi }
/** Điều kiện SQL lọc nhân viên (bí danh a) thuộc phạm vi hạng mục: cột mang dạng hạng mục hoặc object tỷ lệ. */
export const sqlNvMang = (pv, a = 'n') => [`EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(${a}.mang) THEN ${a}.mang ELSE '[]' END) j WHERE (CASE json_type(${a}.mang) WHEN 'object' THEN j.key ELSE j.value END) IN (${pv.map(() => '?').join(',')}))`, pv]
/** null = được phép; chuỗi = lý do chặn (403). */
export function kiemQuyen(q, m, name, id, act, body) {
  if (q.chu || ['quyen-cua-toi', 'toi', 'chi-so', 'trang-so', 'tong-ket', 'thong-bao', 'tep'].includes(name)) return null   // chi-so/trang-so/thong-bao tự lọc theo quyền
  if (name === 'phan-quyen') return 'Chỉ chủ công ty được phân quyền'
  if (name === 'cau-hinh' && m !== 'GET' && ['thong-bao', 'mang'].includes(body?.k)) return 'Chỉ chủ công ty sửa cấu hình này'
  if (name === 'cau-hinh') return m === 'GET' ? null : coQuyen(q, ['luong', 'ca'].includes(body?.k) ? 'cai-dat-ns' : 'tham-so', 's') ? null : 'Bạn không có quyền sửa cấu hình'
  if ((name === 'ky-luong' && m === 'POST') || (name === 'khoa-so' && m === 'POST')) return coDacBiet(q, 'khoa-so') ? null : 'Bạn không có quyền khoá sổ / chốt lương'
  const mucs = BANG[name] || BANG_THEM[name]; if (!mucs) return 'Bạn không có quyền'
  const hd = DUYET.has(String(act || '')) ? 'd' : HD[m] || 'x'
  if (hd === 'x' && DM_DOC.has(name) && Object.keys(q.m || {}).length) return null
  if (!mucs.some((mu) => coQuyen(q, mu, hd))) return `Bạn không có quyền ${TEN_HD[hd].toLowerCase()} – ${TEN_MUC[mucs[0]] || name}`
  if (m === 'GET' && CAN_LUONG.has(name) && !coDacBiet(q, 'xem-luong')) return 'Bạn không có quyền xem lương'
  if (CAN_GIA_VON.has(name) && !coDacBiet(q, 'xem-gia-von')) return 'Bạn không có quyền xem giá vốn / lãi lỗ'
  return null
}
const GIA_VON = { 'hao-hut': ['don_gia', 'gia_tri'], 'kiem-ke': ['gia_bq'], 'kho-day': ['don_gia', 'tri_gia', 'gia_bq_sau'], 'ma-day': ['gia_bq'], 'ton-day': ['gia_bq', 'gia_tri'], 'san-luong': ['gia_von_dm'], 'nk-lo': ['gia_von'], 'san-pham': ['gia_von'], 'kho-tp': ['gia_von'] }
export const LUONG_NV = ['luong_co_ban', 'luong_ngay', 'phu_cap_thang', 'bhxh_luong', 'hoa_hong_pct', 'don_gia_sl', 'don_vi_sl', 'dong_bhxh']
/** Bỏ cột giá vốn / lương khỏi dữ liệu trả về khi người xem không có quyền đặc biệt tương ứng. */
export function locDuLieu(q, name, data) {
  if (q.chu || !data || typeof data !== 'object') return data
  const bo = [...(!coDacBiet(q, 'xem-gia-von') ? GIA_VON[name] || [] : []), ...(name === 'nhan-vien' && !coDacBiet(q, 'xem-luong') ? LUONG_NV : [])]
  const bo2 = !coDacBiet(q, 'xem-gia-von') ? ['tri_gia'] : []
  const cat = (r, ks) => { if (r && typeof r === 'object') for (const k of ks) delete r[k]; return r }
  if (Array.isArray(data.items)) data.items.forEach((r) => cat(r, bo))
  if (data.item) cat(data.item, bo)
  if (Array.isArray(data.tieu_hao)) data.tieu_hao.forEach((r) => cat(r, bo2))
  return data
}
/** /api/sx/phan-quyen[/vai-tro[/<id>] | /gan] — chỉ chủ (kiemQuyen đã chặn người khác). */
export async function phanQuyen(req, env, ctx, m, sub, vid, body, J, E) {
  const { tid, now } = ctx
  await taoMau(env, tid)
  if (m === 'GET' && !sub) {
    const vt = (await all(env, 'SELECT * FROM sx_vai_tro WHERE tenant_id=? AND deleted=0 ORDER BY mau DESC, ten', tid)).map((v) => ({ ...v, quyen: chuanHoaQuyen(JSON.parse(v.quyen || '{}')) }))
    const us = await all(env, "SELECT u.id, u.name, u.phone, u.role, u.vai_tro_id, u.mang, u.active, n.ma AS nv_ma, n.ten AS nv_ten, n.bo_phan FROM users u LEFT JOIN sx_nhan_vien n ON n.tenant_id=u.tenant_id AND n.deleted=0 AND (n.user_id=u.id OR (n.sdt<>'' AND n.sdt=u.phone)) WHERE u.tenant_id=? ORDER BY u.role='owner' DESC, u.name", tid)
    return J(req, { vai_tro: vt, users: us, muc: MUC, dac_biet: DAC_BIET, hanh_dong: HANH_DONG, mau_theo_role: MAU_THEO_ROLE, mang: Object.values(NGANH).map((g) => ({ id: g.id, ten: g.ten })) })
  }
  if (sub === 'vai-tro') {
    const ten = str(body.ten, 60), coSo = CO_SO.includes(body.co_so) ? body.co_so : null, quyen = body.quyen ? JSON.stringify(chuanHoaQuyen(body.quyen)) : null
    const mg = 'mang' in body ? (mangHopLe(body.mang) ? JSON.stringify(mangHopLe(body.mang)) : null) : undefined
    if (m === 'POST' && !vid) {
      if (!ten) return E(req, 'Nhập tên vai trò')
      const nid = rid(), ma = (str(body.ma, 40) || ten).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || nid
      try { await env.DB.prepare('INSERT INTO sx_vai_tro(id,tenant_id,ma,ten,co_so,mau,quyen,mang,updated_at) VALUES(?,?,?,?,?,0,?,?,?)').bind(nid, tid, ma, ten, coSo || 'accountant', quyen || '{"m":{},"d":[]}', mg ?? null, now).run() }
      catch (e) { if (/UNIQUE/i.test(String(e && e.message))) return E(req, 'Đã có vai trò cùng mã', 409); throw e }
      const item = await one(env, 'SELECT * FROM sx_vai_tro WHERE id=?', nid); await nhatKy(env, ctx, 'vai-tro', nid, 'tao', null, item)
      return J(req, { item }, 201)
    }
    const cur = vid && (await one(env, 'SELECT * FROM sx_vai_tro WHERE tenant_id=? AND id=? AND deleted=0', tid, vid)); if (!cur) return E(req, 'Không tìm thấy vai trò', 404)
    if (m === 'PATCH') {
      await env.DB.prepare('UPDATE sx_vai_tro SET ten=?, co_so=?, quyen=?, mang=?, updated_at=? WHERE id=?').bind(ten || cur.ten, coSo || cur.co_so, quyen || cur.quyen, mg === undefined ? cur.mang : mg, now, vid).run()
      if (coSo && coSo !== cur.co_so) await env.DB.prepare("UPDATE users SET role=?, updated_at=? WHERE tenant_id=? AND vai_tro_id=? AND role<>'owner'").bind(coSo, now, tid, vid).run()
      const item = await one(env, 'SELECT * FROM sx_vai_tro WHERE id=?', vid); await nhatKy(env, ctx, 'vai-tro', vid, 'sua', cur, item)
      return J(req, { item })
    }
    if (m === 'DELETE') {
      if (cur.mau) return E(req, 'Vai trò mẫu không xoá được (sửa quyền thay vì xoá)', 409)
      if (await one(env, 'SELECT 1 FROM users WHERE tenant_id=? AND vai_tro_id=?', tid, vid)) return E(req, 'Còn tài khoản đang dùng vai trò này – gán vai trò khác trước', 409)
      await env.DB.prepare('UPDATE sx_vai_tro SET deleted=1, updated_at=? WHERE id=?').bind(now, vid).run(); await nhatKy(env, ctx, 'vai-tro', vid, 'xoa', cur, null)
      return J(req, { ok: true })
    }
  }
  if (sub === 'gan' && m === 'POST') {
    const u = await one(env, 'SELECT * FROM users WHERE tenant_id=? AND id=?', tid, String(body.user_id || '')); if (!u) return E(req, 'Không tìm thấy tài khoản', 404)
    if (u.role === 'owner') return E(req, 'Tài khoản chủ luôn đủ quyền', 409)
    const v = await one(env, 'SELECT * FROM sx_vai_tro WHERE tenant_id=? AND id=? AND deleted=0', tid, String(body.vai_tro_id || '')); if (!v) return E(req, 'Không tìm thấy vai trò', 404)
    const mg = mangHopLe(body.mang), mgS = mg ? JSON.stringify(mg) : null   // phạm vi hạng mục riêng của người này (trống = theo vai trò)
    await env.DB.prepare('UPDATE users SET vai_tro_id=?, role=?, mang=?, updated_at=? WHERE id=?').bind(v.id, v.co_so, mgS, now, u.id).run()
    await nhatKy(env, ctx, 'gan-vai-tro', u.id, 'sua', { vai_tro_id: u.vai_tro_id, role: u.role, mang: u.mang }, { vai_tro_id: v.id, role: v.co_so, mang: mgS })
    return J(req, { ok: true })
  }
  return E(req, 'Không hỗ trợ', 405)
}
