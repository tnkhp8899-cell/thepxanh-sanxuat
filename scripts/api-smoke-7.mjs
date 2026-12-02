// Kiểm thử ĐỢT GIÁM SÁT: duyệt nhiều cấp (đề nghị chi theo ngưỡng, ứng lương, giảm giá trên đơn), người lập không tự duyệt, mỗi người 1 cấp,
// màn chỉ huy, cảnh báo nhập liệu, nhật ký lọc. Mật khẩu: SMOKE_PASSWORD; tài khoản thử ngẫu nhiên, không in ra.
import { webcrypto as crypto, randomBytes } from 'node:crypto'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, pw = process.env.SMOKE_PASSWORD
if (!pw) { console.error('Thiếu SMOKE_PASSWORD'); process.exit(2) }
const enc = new TextEncoder(), stamp = Date.now()
const keyOf = async (u, p) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + u), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const call = async (tok, m, p, b) => { const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); let j = null; try { j = await r.json() } catch {} return { s: r.status, j } }
const ok = (c, msg, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + msg + (!c && extra ? ' ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) process.exitCode = 1 }
const A = (await call('', 'POST', '/login', { phone: process.env.SMOKE_USER || 'admin', key: await keyOf(process.env.SMOKE_USER || 'admin', pw), as: 'owner' })).j.token
const a = (m, p, b) => call(A, m, p, b)
const homNay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
const pwd = () => randomBytes(9).toString('base64url')
// tài khoản thử: kế toán + giám đốc (không giới hạn hạng mục)
const ds = [['ke-toan', 'KT giám sát thử'], ['giam-doc', 'GĐ giám sát thử']].map(([v, ten], i) => ({ ten, sdt: '04' + String(stamp + i).slice(-8), vai_tro: v, bo_phan: 'van-phong', mk: pwd() }))
for (const r of ds) r.key = await keyOf(r.sdt, r.mk)
const nh = await a('POST', '/tai-khoan/nhap', { rows: ds.map(({ mk, ...r }) => r) }); ok(nh.j?.tao === 2, 'tạo kế toán + giám đốc thử', nh.j)
const vt = Object.fromEntries((await a('GET', '/sx/phan-quyen')).j.vai_tro.map((v) => [v.ma, v]))
for (const [i, r] of ds.entries()) await a('POST', '/sx/phan-quyen/gan', { user_id: nh.j.items[i].user_id, vai_tro_id: vt[r.vai_tro].id })
for (const r of ds) { r.tok = (await call('', 'POST', '/login', { phone: r.sdt, key: r.key, as: 'owner' })).j.token; const k = await keyOf(r.sdt, pwd()); await call(r.tok, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: r.key, key_moi: k }); r.tok = (await call('', 'POST', '/login', { phone: r.sdt, key: k, as: 'owner' })).j.token }
const [KT, GD] = ds, kt = (m, p, b) => call(KT.tok, m, p, b), gd = (m, p, b) => call(GD.tok, m, p, b)
const quy = (await a('GET', '/sx/quy')).j.items[0], ncc = (await a('POST', '/sx/ncc', { ten: 'NCC giám sát ' + stamp })).j.item
const chi = (tien) => kt('POST', '/sx/thu-chi', { loai: 'chi', ngay: homNay, quy_id: quy.id, so_tien: tien, hang_muc: 'chi-ncc', ncc_id: ncc.id, mang: 'ro-da', noi_dung: 'Thử ' + tien })
// ---- đề nghị chi theo ngưỡng ----
const c5 = await chi(5_000_000); ok(c5.s === 201 && c5.j.item?.so, 'chi dưới ngưỡng (5tr) → ghi sổ ngay', c5.j)
const c30 = await chi(30_000_000); ok(c30.s === 202 && c30.j.cho_duyet && c30.j.cap_can === 1, 'chi 30tr → đề nghị chi 1 cấp, chưa ghi sổ', c30.j)
const c150 = await chi(150_000_000); ok(c150.s === 202 && c150.j.cap_can === 2, 'chi 150tr → đề nghị chi 2 cấp', c150.j)
ok(!(await a('GET', '/sx/thu-chi')).j.items.some((x) => x.so_tien === 30_000_000 && x.ncc_id === ncc.id), 'đề nghị chi chưa vào sổ quỹ / công nợ')
ok((await kt('POST', `/sx/duyet/${c30.j.duyet_id}/duyet`, {})).s === 403, 'người lập không tự duyệt đề nghị của mình')
const ds1 = (await gd('GET', '/sx/duyet')).j.items || []
ok(ds1.find((x) => x.id === c30.j.duyet_id)?.duoc_duyet === true, 'giám đốc thấy đề nghị và đến lượt duyệt', ds1.slice(0, 2))
const d30 = await gd('POST', `/sx/duyet/${c30.j.duyet_id}/duyet`, { ghi_chu: 'OK' })
ok(d30.s === 200 && d30.j.xong === true, 'giám đốc duyệt → đủ cấp', d30.j)
const pc = (await a('GET', '/sx/thu-chi')).j.items.find((x) => x.so_tien === 30_000_000 && x.ncc_id === ncc.id)
ok(pc && pc.nguoi_lap === nh.j.items[0].user_id && pc.duyet === 'duyet', 'duyệt đủ cấp → tự ghi phiếu chi (người lập = kế toán, đánh dấu đã duyệt)', pc)
const b1 = await gd('POST', `/sx/duyet/${c150.j.duyet_id}/duyet`, {}); ok(b1.s === 200 && b1.j.xong === false, '150tr: giám đốc duyệt cấp 1 → chờ cấp 2', b1.j)
ok((await gd('POST', `/sx/duyet/${c150.j.duyet_id}/duyet`, {})).s === 403, 'một người không duyệt 2 cấp của cùng yêu cầu')
const b2 = await a('POST', `/sx/duyet/${c150.j.duyet_id}/duyet`, {}); ok(b2.s === 200 && b2.j.xong === true, 'chủ duyệt cấp 2 → ghi phiếu chi', b2.j)
const r3 = await chi(25_000_000), tc = await gd('POST', `/sx/duyet/${r3.j.duyet_id}/tu-choi`, { ghi_chu: 'Không hợp lệ' })
ok(tc.s === 200 && tc.j.item?.trang_thai === 'tu-choi' && !(await a('GET', '/sx/thu-chi')).j.items.some((x) => x.so_tien === 25_000_000 && x.ncc_id === ncc.id), 'từ chối → không ghi phiếu chi')
// ---- ứng lương nhiều cấp ----
const nv = (await a('POST', '/sx/nhan-vien', { ten: 'NV ứng thử ' + stamp, bo_phan: 'san-xuat', kieu_luong: 'co-dinh', mang: ['ro-da'] })).j.item
const u = await kt('POST', '/sx/ung-tien', { nhan_vien_id: nv.id, so_tien: 6_000_000, ly_do: 'Thử 2 cấp' }); ok(u.s === 201, 'kế toán lập hộ ứng 6tr', u.j)
ok((await kt('POST', `/sx/ung-tien/${u.j.item.id}/duyet`, {})).s === 403, 'ứng: người lập không tự duyệt')
const u1 = await gd('POST', `/sx/ung-tien/${u.j.item.id}/duyet`, {}); ok(u1.s === 200 && u1.j.item?.trang_thai === 'cho' && u1.j.xong === false, 'ứng 6tr: duyệt cấp 1 → vẫn chờ cấp 2', u1.j)
const u2 = await a('POST', `/sx/ung-tien/${u.j.item.id}/duyet`, {}); ok(u2.s === 200 && u2.j.item?.trang_thai === 'duyet', 'ứng: duyệt cấp 2 → đã duyệt, chờ chi', u2.j)
// ---- giảm giá trên đơn ----
const sp = (await a('GET', '/sx/san-pham')).j.items[0]; await a('PATCH', '/sx/san-pham/' + sp.id, { gia_ban: 100000 })
const kh = (await a('POST', '/sx/khach', { ten: 'Khách giảm giá ' + stamp })).j.item
const don = (await kt('POST', '/sx/don-hang?nganh=' + sp.nganh_id, { khach_id: kh.id, loai: 'ban' })).j.item
const dong = await kt('POST', '/sx/don-hang-dong?nganh=' + sp.nganh_id, { don_id: don.id, san_pham_id: sp.id, so_luong: 10, don_gia: 80000 })
const don2 = (await a('GET', '/sx/don-hang/' + don.id + '?nganh=' + sp.nganh_id)).j.item
ok(dong.s === 201 && don2?.duyet === 'cho', 'đơn giá thấp hơn giá bán > 10% → đơn chờ duyệt giảm giá', [dong.j, don2?.duyet])
const yc = (await gd('GET', '/sx/duyet?loai=giam-gia')).j.items.find((x) => x.doi_tuong_id === don.id)
ok(yc && yc.so_tien === 200000, 'yêu cầu giảm giá ghi số tiền giảm', yc)
const x1 = await kt('POST', '/sx/kho-tp?nganh=' + sp.nganh_id, { loai: 'xuat', san_pham_id: sp.id, so_luong: 1, don_id: don.id })
ok(x1.s === 409, 'đơn chờ duyệt giảm giá → chưa xuất kho được', x1.j)
const g1 = await gd('POST', `/sx/duyet/${yc.id}/duyet`, {}); ok(g1.s === 200 && g1.j.xong, 'giám đốc duyệt giảm giá', g1.j)
ok((await a('GET', '/sx/don-hang/' + don.id + '?nganh=' + sp.nganh_id)).j.item?.duyet === 'duyet', 'đơn đã duyệt giảm giá')
// ---- màn chỉ huy, cảnh báo, nhật ký ----
const ch = await a('GET', '/sx/chi-so?nhom=giam-sat'); ok(ch.s === 200 && ch.j.items.some((t) => t.k === 'duyet') && ch.j.items.some((t) => t.k === 'canh-bao') && ch.j.items.length <= 8 && ch.j.items.length >= 4, 'màn chỉ huy: thẻ chờ duyệt + cảnh báo + chỉ số vận hành (≤ 8)', ch.j.items?.map((t) => t.k))
const ts = await a('GET', '/sx/trang-so?trang=kiem-soat'); ok(ts.s === 200 && ts.j.items.length === 4, 'StatRow trang Giám sát 4 thẻ', ts.j.items?.map((t) => t.k))
const tl = new Date(Date.now() + 7 * 3600e3 + 40 * 864e5).toISOString().slice(0, 10)
await a('POST', '/sx/thu-chi', { loai: 'thu', ngay: tl, quy_id: quy.id, so_tien: 1000, hang_muc: 'thu-khac', mang: 'chung', noi_dung: 'Ngày tương lai thử' })
const cb = await a('GET', '/sx/canh-bao'); ok(cb.s === 200 && cb.j.items.some((x) => x.k === 'ngay-tuong-lai'), 'cảnh báo: chứng từ ngày tương lai', cb.j.items?.map((x) => x.k))
const nk = await a('GET', `/sx/nhat-ky?tu=${homNay}&den=${homNay}&bang=duyet&hanh_dong=duyet`)
ok(nk.s === 200 && nk.j.items.length >= 3 && nk.j.items.every((x) => x.bang === 'duyet' && x.hanh_dong === 'duyet') && nk.j.items[0].ten_nguoi !== undefined, 'nhật ký lọc bảng + hành động + ngày, có tên người', nk.j.items?.length)
ok((await a('GET', `/sx/nhat-ky?tu=2000-01-01&den=2000-01-02`)).j.items.length === 0, 'nhật ký lọc khoảng ngày')
// dọn: khoá tài khoản thử
for (const it of nh.j.items) await a('PATCH', '/users/' + it.user_id, { active: false })
