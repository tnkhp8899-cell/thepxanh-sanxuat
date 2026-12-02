// Kiểm thử đợt 3: phân quyền chi tiết (chặn ở API + lọc cột), tài khoản (nhập hàng loạt, đổi mật khẩu lần đầu, đặt lại),
// khoá sổ, ứng tiền → phiếu chi, chốt lương → phiếu chi lương, KQKD, đầu tư, nhập khẩu, gia công trả vượt, thẻ chỉ số.
// Mật khẩu: SMOKE_PASSWORD (quản trị); mật khẩu tài khoản thử sinh ngẫu nhiên trong bộ nhớ, không in ra.
import { webcrypto as crypto, randomBytes } from 'node:crypto'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, pw = process.env.SMOKE_PASSWORD
if (!pw) { console.error('Thiếu SMOKE_PASSWORD'); process.exit(2) }
const enc = new TextEncoder(), stamp = Date.now()
const keyOf = async (u, p) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + u), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const call = async (tok, m, p, b) => { const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t } return { s: r.status, j } }
const ok = (c, msg, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + msg + (!c && extra ? ' ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) process.exitCode = 1 }
const A = (await call('', 'POST', '/login', { phone: process.env.SMOKE_USER || 'admin', key: await keyOf(process.env.SMOKE_USER || 'admin', pw), as: 'owner' })).j.token
const a = (m, p, b) => call(A, m, p, b)
// ---- vai trò mẫu + nhập tài khoản hàng loạt ----
const pq = await a('GET', '/sx/phan-quyen'); const vt = Object.fromEntries((pq.j.vai_tro || []).map((v) => [v.ma, v]))
ok(['giam-doc', 'ke-toan', 'quan-doc', 'thu-kho', 'sale', 'cong-nhan'].every((k) => vt[k]), 'có 6 vai trò mẫu', pq.j)
ok(vt['giam-doc']?.quyen.d.includes('khoa-so') && vt['ke-toan']?.quyen.d.includes('khoa-so') && !vt['quan-doc']?.quyen.d.includes('khoa-so'), 'khoá sổ mặc định: Giám đốc + Kế toán')
const sdt = (i) => '08' + String(stamp + i).slice(-8), pwd = () => randomBytes(9).toString('base64url')
const ds = [['quan-doc', 'Quản đốc thử'], ['ke-toan', 'Kế toán thử'], ['thu-kho', 'Thủ kho thử']].map(([v, ten], i) => ({ ten, sdt: sdt(i), vai_tro: v, bo_phan: 'van-phong', chuc_vu: ten, mk: pwd() }))
for (const r of ds) r.key = await keyOf(r.sdt, r.mk)
const nh = await a('POST', '/tai-khoan/nhap', { rows: [...ds.map(({ mk, ...r }) => r), { ten: 'Trùng', sdt: ds[0].sdt, key: ds[0].key, vai_tro: 'sale' }] })
ok(nh.j.tao === 3 && nh.j.items[3].loi, 'nhập hàng loạt 3 tài khoản + báo dòng trùng SĐT', nh.j)
const vao = async (r) => { const l = await call('', 'POST', '/login', { phone: r.sdt, key: r.key, as: 'owner' }); r.tok = l.j.token; r.mustChange = l.j.user?.mustChange; const mk2 = pwd(), k2 = await keyOf(r.sdt, mk2); const d = await call(r.tok, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: r.key, key_moi: k2 }); r.key = k2; return d.s }
const [QD, KT, TK] = ds
ok((await vao(QD)) === 200 && QD.mustChange === true, 'quản đốc: bắt đổi mật khẩu lần đầu → đổi xong'); await vao(KT); await vao(TK)
const q = (r, m, p, b) => call(r.tok, m, p, b)
ok((await q(QD, 'GET', '/sx/quyen-cua-toi')).j.vai_tro?.ma === 'quan-doc', 'quyền của tôi = Quản đốc')
// ---- quản đốc: không lương, không tiền, không giá vốn ----
ok((await q(QD, 'GET', '/sx/luong-tam-tinh')).s === 403, 'quản đốc không xem lương (403)')
ok((await q(QD, 'GET', '/sx/so-quy')).s === 403, 'quản đốc không xem sổ quỹ (403)')
ok((await q(QD, 'POST', '/sx/khoa-so', { thang: '2025-01', khoa: 1 })).s === 403, 'quản đốc không khoá sổ (403)')
ok((await q(QD, 'GET', '/sx/phan-quyen')).s === 403, 'không phải chủ → không vào phân quyền (403)')
ok((await q(QD, 'GET', '/sx/lenh')).s === 200, 'quản đốc xem lệnh SX')
const nvs = await q(QD, 'GET', '/sx/nhan-vien'); ok(nvs.s === 200 && nvs.j.items.every((x) => !('luong_co_ban' in x)), 'danh sách NV cho quản đốc không có cột lương')
const td = await q(QD, 'GET', '/sx/ton-day'); ok(td.s === 403 || td.j.items.every((x) => !('gia_bq' in x)), 'tồn dây: quản đốc không thấy giá BQ')
const dhs = (await a('GET', '/sx/don-hang')).j.items; if (dhs[0]) ok((await q(QD, 'PATCH', '/sx/don-hang/' + dhs[0].id, { sale_id: 'x' })).s === 403, 'quản đốc không sửa đơn / NV bán (403)')
// ---- thủ kho: nhập kho được, không thấy giá vốn, không xoá khách ----
const md = (await a('GET', '/sx/ma-day')).j.items[0]
const pk = await q(TK, 'POST', '/sx/kho-day', { ngay: '2026-12-02', loai: 'nhap', ma_day_id: md.id, kg: 10, don_gia: 20000 }); ok(pk.s === 201 && !('tri_gia' in pk.j.item), 'thủ kho nhập kho (ẩn giá trị)', pk.j)
const kh = (await a('GET', '/sx/khach')).j.items[0]; ok((await q(TK, 'DELETE', '/sx/khach/' + kh.id)).s === 403, 'thủ kho không xoá khách (403)')
ok((await q(TK, 'GET', '/sx/kqkd')).s === 403, 'thủ kho không xem KQKD (403)')
// ---- vai trò tự tạo + gán ----
const vb = await a('POST', '/sx/phan-quyen/vai-tro', { ten: 'Bảo vệ ' + stamp, co_so: 'dispatcher', quyen: { m: { 'cham-cong': 'x', 'khong-co': 'x' }, d: ['bay'] } })
ok(vb.s === 201 && JSON.parse(vb.j.item.quyen).m['khong-co'] === undefined, 'tạo vai trò mới (bỏ mục/quyền không hợp lệ)')
const tkU = nh.j.items[2].user_id; ok((await a('POST', '/sx/phan-quyen/gan', { user_id: tkU, vai_tro_id: vb.j.item.id })).s === 200, 'gán vai trò cho nhân viên')
ok((await q(TK, 'GET', '/sx/kho-day')).s === 403 && (await q(TK, 'GET', '/sx/cham-cong')).s === 200, 'quyền mới có hiệu lực ngay (kho 403, chấm công 200)')
ok((await a('DELETE', '/sx/phan-quyen/vai-tro/' + vb.j.item.id)).s === 409, 'không xoá vai trò đang có người dùng')
// ---- đặt lại mật khẩu ----
const mk3 = pwd(), k3 = await keyOf(QD.sdt, mk3)
ok((await a('POST', '/tai-khoan/dat-lai', { user_id: nh.j.items[0].user_id, key: k3 })).s === 200, 'chủ đặt lại mật khẩu nhân viên')
ok((await q(QD, 'GET', '/sx/lenh')).s === 401, 'đặt lại → phiên cũ bị đăng xuất')
const l3 = await call('', 'POST', '/login', { phone: QD.sdt, key: k3, as: 'owner' }); ok(l3.j.user?.mustChange === true, 'mật khẩu đặt lại → phải đổi ở lần đăng nhập tới')
ok((await q(KT, 'POST', '/tai-khoan/dat-lai', { user_id: nh.j.items[0].user_id, key: k3 })).s === 403, 'kế toán không đặt lại mật khẩu (403)')
// ---- khoá sổ ----
const quy = (await a('POST', '/sx/quy', { ma: 'Q3-' + stamp, ten: 'Quỹ thử đợt 3', so_du_dau: 50_000_000 })).j.item
ok((await q(KT, 'POST', '/sx/khoa-so', { thang: '2025-01', khoa: 1 })).s === 200, 'kế toán khoá sổ tháng 01/2025')
ok((await a('POST', '/sx/thu-chi', { ngay: '2025-01-15', loai: 'chi', hang_muc: 'chi-khac', quy_id: quy.id, so_tien: 1000 })).s === 409, 'tháng đã khoá → không ghi thu chi (409)')
ok((await a('POST', '/sx/kho-day', { ngay: '2025-01-15', loai: 'nhap', ma_day_id: md.id, kg: 1, don_gia: 1 })).s === 409, 'tháng đã khoá → không lập phiếu kho (409)')
await q(KT, 'POST', '/sx/khoa-so', { thang: '2025-01', khoa: 0 })
// ---- ứng tiền + chốt lương (tháng 03/2025 riêng cho test) ----
const nv = (await a('POST', '/sx/nhan-vien', { ma: 'T3-' + stamp, ten: 'Thợ thử đợt 3', kieu_luong: 'sx', luong_ngay: 300000, don_gia_sl: 0 })).j.item
for (const d of ['2025-03-03', '2025-03-04']) await a('POST', '/sx/cham-cong', { nhan_vien_id: nv.id, ngay: d, cong: 1 })
const ut = await a('POST', '/sx/ung-tien', { nhan_vien_id: nv.id, so_tien: 500000, ngay: '2025-03-05', ly_do: 'thử' }); ok(ut.s === 201 && ut.j.item.trang_thai === 'cho', 'lập ứng tiền hộ NV (chờ duyệt)')
ok((await q(KT, 'POST', `/sx/ung-tien/${ut.j.item.id}/chi`, { quy_id: quy.id })).s === 409, 'chưa duyệt thì chưa chi được')
ok((await q(KT, 'POST', `/sx/ung-tien/${ut.j.item.id}/duyet`, {})).j.item?.trang_thai === 'duyet', 'kế toán duyệt ứng')
const uc = await q(KT, 'POST', `/sx/ung-tien/${ut.j.item.id}/chi`, { quy_id: quy.id, ngay: '2025-03-05' }); ok(uc.j.item?.trang_thai === 'da-chi' && uc.j.phieu_chi?.hang_muc === 'chi-ung', 'chi ứng → tự lập phiếu chi "chi-ung"', uc.j)
const ch = await q(KT, 'POST', '/sx/ky-luong/2025-03/chot', { quy_id: quy.id, ngay_chi: '2025-04-05' }); ok(ch.s === 200 && ch.j.phieu_chi >= 1, 'chốt lương 03/2025 → tự sinh phiếu chi lương', ch.j)
const bl = (await q(KT, 'GET', '/sx/bang-luong?thang=2025-03')).j.items.find((x) => x.nhan_vien_id === nv.id); ok(bl?.thuc_linh === 100000 && bl.phieu_chi_id, 'phiếu lương: 2 công × 300k − ứng 500k = 100k, có phiếu chi', bl)
ok((await a('POST', '/sx/cham-cong', { nhan_vien_id: nv.id, ngay: '2025-03-06', cong: 1 })).s === 409, 'đã chốt lương → không sửa chấm công tháng đó')
ok((await q(QD, 'GET', '/sx/ky-luong')).s === 401 || (await q(QD, 'GET', '/sx/ky-luong')).s === 403, 'quản đốc không xem kỳ lương')
const mo = await a('POST', '/sx/ky-luong/2025-03/mo'); ok(mo.j.huy_phieu_chi >= 1, 'mở lại kỳ lương → huỷ phiếu chi lương đã sinh')
// ---- KQKD, đầu tư, nhập khẩu, gia công, thẻ chỉ số ----
const kq = await q(KT, 'GET', '/sx/kqkd?thang=2026-12'); ok(kq.s === 200 && kq.j.mang.length === 4 && typeof kq.j.cong_ty.lnst === 'number', 'KQKD tháng: toàn công ty + 4 hạng mục (rọ đá, nhập khẩu, sale, chung)', kq.j)
const dt = (await a('POST', '/sx/dau-tu', { ma: 'DT-' + stamp, ten: 'Máy đan thử', von: 120_000_000, ngay_bat_dau: '2026-01-01', so_thang_khau_hao: 60, mang: 'ro-da' })).j.item
await a('POST', '/sx/dau-tu-thang', { dau_tu_id: dt.id, thang: '2026-06', doanh_thu: 10_000_000, chi_phi: 4_000_000 })
const th = (await a('GET', '/sx/dau-tu-tong-hop?thang=2026-12')).j.items.find((x) => x.id === dt.id)
ok(th?.khau_hao_thang === 2_000_000 && th.ln_luy_ke === 6_000_000 && th.mau === 'do', 'đầu tư: khấu hao 2tr/tháng, LN luỹ kế 6tr, chậm thu hồi → đỏ', th)
const spNk = (await a('POST', '/sx/san-pham?nganh=nhap-khau', { ma: 'NK-' + stamp, ten: 'Hàng nhập thử', nhom: 'Hàng nhập', dvt: 'cái' })).j.item
const lo = (await a('POST', '/sx/nk-lo?nganh=nhap-khau', { so: 'LO-' + stamp, ngay: '2026-12-01', tien_te: 'USD', ty_gia: 25000 })).j.item
await a('POST', '/sx/nk-dong', { lo_id: lo.id, san_pham_id: spNk.id, so_luong: 10, don_gia_nt: 4 }); await a('POST', '/sx/nk-chi-phi', { lo_id: lo.id, loai: 'van-chuyen', so_tien: 500000 })
const gvl = await a('GET', '/sx/nk-gia-von?lo=' + lo.id); ok(gvl.j.dong?.[0]?.gia_von === 150000, 'giá vốn lô nhập: (10 × 4 USD × 25.000 + 500.000) ÷ 10 = 150.000 đ', gvl.j)
ok((await a('POST', `/sx/nk-lo/${lo.id}/ve-kho`, { ngay: '2026-12-02' })).j.ok, 'lô về kho → phiếu nhập kho có giá vốn')
const gk = (await a('GET', '/sx/so-gc')).j.items.find((r) => r.con_lai > 0)
if (gk) ok((await a('POST', '/sx/gc-so', { khach_id: gk.khach_id, ma_day_id: gk.ma_day_id, ngay: '2026-12-02', loai: 'tra', kg: gk.con_lai + 100 })).s === 409, 'trả dây gia công vượt số còn của khách → chặn')
const cs = await a('GET', '/sx/chi-so?nhom=san-xuat'); ok(cs.j.items?.length >= 8 && cs.j.items.every((x) => ['xanh', 'vang', 'do'].includes(x.mau) && x.to), 'trang chủ Sản xuất: ≥ 8 thẻ chỉ số có màu + link', cs.j)
const csQ = await q(KT, 'GET', '/sx/chi-so?nhom=san-xuat'); ok(!csQ.j.items.some((x) => x.k === 'may'), 'thẻ chỉ số lọc theo quyền (kế toán không thấy máy móc)')
ok((await a('GET', '/sx/thong-bao')).s === 200, 'chuông thông báo trả danh sách')
ok((await q(KT, 'POST', '/sx/cau-hinh', { k: 'thong-bao', v: {} })).s === 403, 'chỉ chủ sửa cấu hình thông báo')
