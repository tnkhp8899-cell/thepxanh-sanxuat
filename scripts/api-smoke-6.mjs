// Kiểm thử MÃ TỰ SINH (NV/KH/NCC/số chứng từ, đồng thời không trùng, nhập hàng loạt, chỉ quản trị sửa mã) và KHÁCH / NCC CHUNG GẮN NHIỀU HẠNG MỤC
// (tự gắn khi có đơn, sale hạng mục nào chỉ thấy khách hạng mục đó, bảng doanh số / công nợ theo hạng mục). Mật khẩu: SMOKE_PASSWORD; tài khoản thử ngẫu nhiên, không in ra.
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
const homNay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), yymm = homNay.slice(2, 4) + homNay.slice(5, 7)
const pwd = () => randomBytes(9).toString('base64url')
// ---- mã danh mục tự cấp ----
const n1 = await a('POST', '/sx/nhan-vien', { ten: 'NV tự mã ' + stamp, bo_phan: 'van-phong', kieu_luong: 'co-dinh', mang: ['ro-da'] })
ok(n1.s === 201 && /^NV\d{4,}$/.test(n1.j.item?.ma), 'tạo NV không nhập mã → hệ thống cấp NV0001…', n1.j)
const dong = await Promise.all([1, 2, 3, 4, 5].map((i) => a('POST', '/sx/nhan-vien', { ten: `NV đồng thời ${i} ${stamp}`, bo_phan: 'van-phong', kieu_luong: 'co-dinh', mang: ['ro-da'] })))
const mas = dong.map((r) => r.j?.item?.ma)
ok(dong.every((r) => r.s === 201) && new Set(mas).size === 5, 'tạo 5 NV cùng lúc → 5 mã khác nhau', mas)
const so = (m) => Number(String(m).replace(/^\D+/, ''))
ok(Math.min(...mas.map(so)) > so(n1.j.item.ma), 'mã cấp tăng dần theo thứ tự', [n1.j.item.ma, mas])
const k1 = (await a('POST', '/sx/khach', { ten: 'Khách lưới rọ đá ' + stamp })).j.item, k2 = (await a('POST', '/sx/khach', { ten: 'Khách mua sắt phi 6 ' + stamp })).j.item
ok(/^KH\d{4,}$/.test(k1?.ma) && /^KH\d{4,}$/.test(k2?.ma) && k1.ma !== k2.ma, 'khách tự cấp KH0001…', [k1?.ma, k2?.ma])
const nc = (await a('POST', '/sx/ncc', { ten: 'NCC tự mã ' + stamp })).j.item
ok(/^NCC\d{4,}$/.test(nc?.ma), 'NCC tự cấp NCC0001…', nc)
// ---- số chứng từ tự cấp + khách tự gắn hạng mục theo đơn ----
const d1 = await a('POST', '/sx/don-hang?nganh=ro-da', { khach_id: k1.id, loai: 'ban', trang_thai: 'moi' })
ok(d1.s === 201 && new RegExp(`^DH${yymm}-\\d{4,}$`).test(d1.j.item?.so) && d1.j.item?.ngay === homNay, 'đơn không nhập số / ngày → DHyymm-0001, ngày hôm nay', d1.j)
const d2 = await a('POST', '/sx/don-hang?nganh=nhap-khau', { khach_id: k2.id, loai: 'ban', trang_thai: 'moi' })
ok(d2.s === 201 && so(d2.j.item.so.split('-')[1]) > so(d1.j.item.so.split('-')[1]), 'số đơn kế tiếp tăng dần', [d1.j.item?.so, d2.j.item?.so])
const ks = (await a('GET', '/sx/khach')).j.items, hk = (id) => ks.find((x) => x.id === id)?.hang_muc || []
ok(hk(k1.id).includes('ro-da') && hk(k2.id).includes('nhap-khau') && !hk(k2.id).includes('ro-da'), 'khách tự gắn hạng mục khi có đơn', [hk(k1.id), hk(k2.id)])
ok((await a('GET', '/sx/khach?hang_muc=nhap-khau')).j.items.some((x) => x.id === k2.id) && !(await a('GET', '/sx/khach?hang_muc=nhap-khau')).j.items.some((x) => x.id === k1.id), 'lọc khách theo hạng mục')
const g = await a('PATCH', '/sx/khach/' + k1.id, { hang_muc: ['ro-da', 'nhap-khau'] })
ok(g.s === 200 && (await a('GET', '/sx/khach')).j.items.find((x) => x.id === k1.id)?.hang_muc?.length === 2, 'gắn tay khách thêm hạng mục', g.j)
await a('PATCH', '/sx/khach/' + k1.id, { hang_muc: [] })
ok(JSON.stringify((await a('GET', '/sx/khach')).j.items.find((x) => x.id === k1.id)?.hang_muc) === '["ro-da"]', 'bỏ gắn tay – gắn tự động theo đơn vẫn giữ')
const tc = await a('POST', '/sx/thu-chi?nganh=nhap-khau', { loai: 'chi', ngay: homNay, quy_id: (await a('GET', '/sx/quy')).j.items[0]?.id, so_tien: 1000, hang_muc: 'chi-ncc', ncc_id: nc.id, mang: 'nhap-khau' })
ok(tc.s === 201 && new RegExp(`^PC${yymm}-\\d{4,}$`).test(tc.j.item?.so), 'phiếu chi tự số PCyymm-0001', tc.j)
ok((await a('GET', '/sx/ncc')).j.items.find((x) => x.id === nc.id)?.hang_muc?.includes('nhap-khau'), 'NCC tự gắn hạng mục khi có phiếu chi')
// ---- nhập hàng loạt: NV tự cấp mã ----
const ds = [{ ten: 'Sale NK thử', sdt: '06' + String(stamp).slice(-8), vai_tro: 'sale', bo_phan: 'van-phong', mk: pwd() }]
for (const r of ds) r.key = await keyOf(r.sdt, r.mk)
const nh = await a('POST', '/tai-khoan/nhap', { rows: ds.map(({ mk, ...r }) => r) })
const nvNhap = (await a('GET', '/sx/nhan-vien')).j.items.find((x) => x.sdt === ds[0].sdt)
ok(nh.j?.tao === 1 && /^NV\d{4,}$/.test(nvNhap?.ma), 'nhập tài khoản hàng loạt → NV tự cấp mã', [nh.j, nvNhap?.ma])
// ---- sale hạng mục Nhập khẩu chỉ thấy khách hạng mục đó ----
const vt = Object.fromEntries((await a('GET', '/sx/phan-quyen')).j.vai_tro.map((v) => [v.ma, v]))
ok((await a('POST', '/sx/phan-quyen/gan', { user_id: nh.j.items[0].user_id, vai_tro_id: vt.sale.id, mang: ['nhap-khau'] })).s === 200, 'gán sale chỉ hạng mục Nhập khẩu')
const S = ds[0]; { const l = await call('', 'POST', '/login', { phone: S.sdt, key: S.key, as: 'owner' }); S.tok = l.j.token; const k = await keyOf(S.sdt, pwd()); await call(S.tok, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: S.key, key_moi: k }); S.key = k; S.tok = (await call('', 'POST', '/login', { phone: S.sdt, key: k, as: 'owner' })).j.token }
const s = (m, p, b) => call(S.tok, m, p, b)
const sk = (await s('GET', '/sx/khach')).j.items?.map((x) => x.id) || []
ok(sk.includes(k2.id) && !sk.includes(k1.id), 'sale Nhập khẩu chỉ thấy khách Nhập khẩu (không thấy khách chỉ Rọ đá)', sk.length)
ok((await s('GET', '/sx/khach/' + k1.id)).s === 404, 'mở khách hạng mục khác theo id → không thấy')
const k3 = await s('POST', '/sx/khach', { ten: 'Khách mới của sale ' + stamp })
ok(k3.s === 201 && (await s('GET', '/sx/khach')).j.items.some((x) => x.id === k3.j.item?.id), 'sale tạo khách → tự gắn hạng mục của sale, thấy ngay', k3.j)
ok((await s('PATCH', '/sx/khach/' + k2.id, { ma: 'KH-SUA' })).s === 403, 'không phải quản trị → không sửa được mã đã cấp')
const sm = await a('PATCH', '/sx/khach/' + k2.id, { ma: 'KH-Q' + stamp })
ok(sm.s === 200 && sm.j.item?.ma === 'KH-Q' + stamp, 'quản trị sửa được mã', sm.j)
const nk = (await a('GET', '/sx/nhat-ky?bang=khach')).j?.items || []
ok(nk.some((x) => x.doi_tuong_id === k2.id && x.hanh_dong === 'sua' && String(x.sau).includes('KH-Q' + stamp)), 'sửa mã có ghi nhật ký', nk.slice(0, 1))
const bh = await s('GET', `/sx/doi-tac-hm?loai=khach&tu=${homNay.slice(0, 8)}01&den=${homNay}`)
ok(bh.s === 200 && (bh.j.items || []).every((r) => r.nganh_id === 'nhap-khau'), 'bảng doanh số / công nợ theo hạng mục: sale chỉ thấy hạng mục mình', bh.j)
ok((await s('GET', '/sx/doi-tac-hm?loai=khach&hang_muc=ro-da')).s === 403, 'sale xem hạng mục khác → 403')
const ba = await a('GET', `/sx/doi-tac-hm?loai=ncc&tu=${homNay.slice(0, 8)}01&den=${homNay}`)
ok(ba.s === 200 && ba.j.items.some((r) => r.doi_tac_id === nc.id && r.nganh_id === 'nhap-khau' && r.tra_ky === 1000), 'chủ: bảng NCC theo hạng mục có phiếu chi', ba.j.items?.slice(0, 3))
ok((await a('GET', `/sx/lai-gop?tu=${homNay.slice(0, 8)}01&den=${homNay}&theo=khach`)).s === 200, 'lãi gộp theo khách × hạng mục')
// dọn: khoá tài khoản thử
await a('PATCH', '/users/' + nh.j.items[0].user_id, { active: false })
