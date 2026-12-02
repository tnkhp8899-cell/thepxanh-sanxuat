// Kiểm thử ĐỢT THUẾ & HOÁ ĐƠN: đọc XML (đoán mua vào theo MST công ty), lưu + chặn trùng, tạo NCC từ hoá đơn, gợi ý + gắn phiếu nhập dây,
// hoá đơn bán ra nhập tay gắn phiếu xuất (cờ đã xuất HĐ), QR, VAT tạm tính, xuất CSV MISA/Fast, 4 thẻ, quyền (kế toán mẫu chưa có Thuế). Mật khẩu: SMOKE_PASSWORD.
import { webcrypto as crypto, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, pw = process.env.SMOKE_PASSWORD
if (!pw) { console.error('Thiếu SMOKE_PASSWORD'); process.exit(2) }
const enc = new TextEncoder(), stamp = Date.now()
const keyOf = async (u, p) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + u), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const call = async (tok, m, p, b) => { const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {} return { s: r.status, j, t, h: r.headers } }
const ok = (c, msg, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + msg + (!c && extra ? ' ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) process.exitCode = 1 }
const A = (await call('', 'POST', '/login', { phone: process.env.SMOKE_USER || 'admin', key: await keyOf(process.env.SMOKE_USER || 'admin', pw), as: 'owner' })).j.token
const a = (m, p, b) => call(A, m, p, b)
const hom = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), th = hom.slice(0, 7)
// MST công ty (dùng làm người mua trên XML mẫu)
const ct = (await call(A, 'GET', '/cong-ty')).j.items[0]; let mst = ct.mst
if (!mst) { mst = '0108888888'; await call(A, 'PATCH', '/cong-ty/' + ct.id, { mst }) }
const mstBan = '01' + String(stamp).slice(-8), soHd = String(stamp).slice(-6)
const xml = readFileSync(new URL('./mau/hoa-don-mau.xml', import.meta.url), 'utf8').replace('0108888888', mst).replace('0109999999', mstBan).replace('00000123', soHd).replace('2026-11-28', hom)
const d = await a('POST', '/sx/hoa-don/doc-xml', { xml }); ok(d.s === 200 && d.j.loai === 'vao' && d.j.hd.dong.length === 3 && !d.j.trung && !d.j.doi_tac, 'đọc XML: đoán MUA VÀO theo MST công ty, 3 dòng, chưa có NCC', d.j)
ok((await a('POST', '/sx/hoa-don/doc-xml', { xml: '<a/>' })).s === 400, 'XML không phải hoá đơn → chặn')
const hd = d.j.hd
const body = { loai: 'vao', nguon: 'xml', so: hd.so, ky_hieu: hd.ky_hieu, mau_so: hd.mau_so, ngay: hd.ngay, mst_ban: hd.ban.mst, ten_ban: hd.ban.ten, mst_mua: hd.mua.mst, ten_mua: hd.mua.ten, tien_hang: hd.tien_hang, tien_thue: hd.tien_thue, tong: hd.tong, ma_cqt: hd.ma_cqt, dong: hd.dong, theo_suat: hd.theo_suat, tao_doi_tac: true }
const v1 = await a('POST', '/sx/hoa-don', body); ok(v1.s === 201 && v1.j.item.ncc_id && v1.j.item.thue_suat === 'nhieu' && v1.j.dong.length === 3, 'lưu hoá đơn vào từ XML, tự tạo NCC theo MST, nhiều thuế suất', v1.j)
ok((await a('POST', '/sx/hoa-don', body)).s === 409, 'nhập lại cùng hoá đơn → báo trùng')
ok((await a('POST', '/sx/hoa-don/doc-xml', { xml })).j.trung?.id === v1.j.item.id, 'đọc lại XML đã nhập → báo trùng trước khi lưu')
// gợi ý + gắn phiếu nhập dây cùng NCC
const md = (await a('GET', '/sx/ma-day')).j.items[0]
const pn = await a('POST', '/sx/kho-day', { loai: 'nhap', ma_day_id: md.id, kg: 1000, don_gia: 20000, ncc_id: v1.j.item.ncc_id, ngay: hom }); ok(pn.s === 201, 'phiếu nhập dây cùng NCC', pn.j)
const ct1 = (await a('GET', '/sx/hoa-don/' + v1.j.item.id)).j; ok(ct1.goi_y.some((g) => g.loai_phieu === 'kho-day' && g.phieu_id === pn.j.item.id), 'gợi ý phiếu nhập dây chưa có hoá đơn', ct1.goi_y)
const g1 = await a('POST', `/sx/hoa-don/${v1.j.item.id}/gan`, { loai_phieu: 'kho-day', phieu_id: pn.j.item.id }); ok(g1.s === 201 && g1.j.phieu.length === 1 && !g1.j.goi_y.some((g) => g.phieu_id === pn.j.item.id), 'gắn phiếu → hết gợi ý', g1.j)
ok((await a('POST', `/sx/hoa-don/${v1.j.item.id}/gan`, { loai_phieu: 'kho-day', phieu_id: pn.j.item.id })).s === 409, 'gắn lại cùng phiếu → chặn')
ok((await a('POST', `/sx/hoa-don/${v1.j.item.id}/gan`, { loai_phieu: 'kho-tp', phieu_id: 'khong-co' })).s === 404, 'gắn phiếu không tồn tại → chặn')
// hoá đơn bán ra nhập tay + phiếu xuất
const kh = (await a('POST', '/sx/khach', { ma: 'KHT' + stamp, ten: 'Khách thuế ' + stamp, mst: '02' + String(stamp).slice(-8) })).j.item
const px = (await a('GET', '/sx/kho-tp')).j.items.find((p) => p.loai === 'xuat' && !p.da_xuat_hd)
const r1 = await a('POST', '/sx/hoa-don', { loai: 'ra', so: 'R' + soHd, ky_hieu: 'C26TXX', ngay: hom, mst_mua: kh.mst, ten_mua: kh.ten, tien_hang: 50_000_000, thue_suat: '10%', tien_thue: 5_000_000, ...(px ? { gan: [{ loai_phieu: 'kho-tp', phieu_id: px.id }] } : {}) })
ok(r1.s === 201 && r1.j.item.khach_id === kh.id && r1.j.item.tong === 55_000_000, 'hoá đơn bán ra nhập tay: khớp khách theo MST, tổng = hàng + thuế', r1.j)
if (px) { ok((await a('GET', '/sx/kho-tp/' + px.id)).j.item.da_xuat_hd === 1, 'phiếu xuất gắn HĐ → đánh dấu đã xuất hoá đơn'); await a('DELETE', `/sx/hoa-don/${r1.j.item.id}/gan?lk=${r1.j.phieu[0].lk}`); ok((await a('GET', '/sx/kho-tp/' + px.id)).j.item.da_xuat_hd === 0, 'bỏ gắn → phiếu xuất về chưa có HĐ') }
const t1 = await a('POST', '/sx/hoa-don', { loai: 'ra', so: 'T' + soHd, ngay: hom, tien_hang: 2_000_000, thue_suat: '10%', tien_thue: null, tong: null }); ok(t1.s === 201 && t1.j.item.tien_thue === 200_000 && t1.j.item.tong === 2_200_000, 'nhập tay chỉ tiền hàng + 10% → tự tính VAT, tổng', t1.j?.item); await a('DELETE', '/sx/hoa-don/' + t1.j.item.id)
ok((await a('POST', '/sx/hoa-don', { loai: 'ra', so: '1', ngay: '2026-13-01' })).s === 400, 'ngày sai → chặn')
ok((await a('POST', '/sx/hoa-don', { loai: 'ra', so: '2', ngay: hom, thue_suat: '12%' })).s === 400, 'thuế suất lạ → chặn')
const q1 = await a('POST', '/sx/hoa-don', { loai: 'vao', nguon: 'qr', so: 'Q' + soHd, ky_hieu: '1C26TQR', ngay: hom, mst_ban: mstBan, tong: 1_080_000, tien_hang: 1_000_000, tien_thue: 80_000 }); ok(q1.s === 201 && q1.j.item.thue_suat === '8%' && q1.j.item.nguon === 'qr', 'hoá đơn từ QR: tự đoán thuế suất 8% theo tiền thuế', q1.j)
const p1 = await a('PATCH', '/sx/hoa-don/' + q1.j.item.id, { trang_thai: 'huy' }); ok(p1.s === 200 && p1.j.item.trang_thai === 'huy', 'đánh dấu huỷ')
// VAT
const v = (await a('GET', '/sx/vat?ky=' + th)).j; ok(v.vat_ra >= 5_000_000 && v.vat_vao >= 2_030_000 && v.chenh === v.vat_ra - v.vat_vao && v.vao.some((x) => x.thue_suat === '8%') && v.chua_hd, 'VAT tạm tính tháng = ra − vào theo thuế suất, có phiếu xuất chưa HĐ', v)
ok(!(await a('GET', '/sx/vat?ky=' + th)).j.vao.some((x) => x.tien_thue === 80_000 && x.so_hd === 1 && x.thue_suat === '8%' && x.tien_hang === 1_000_000), 'hoá đơn huỷ không tính VAT')
ok((await a('GET', `/sx/vat?ky=${hom.slice(0, 4)}-Q${Math.ceil(+hom.slice(5, 7) / 3)}`)).j.chenh === v.chenh, 'VAT theo quý (cùng tháng duy nhất có HĐ thử)')
ok((await a('GET', '/sx/vat?ky=2026-13')).s === 400, 'kỳ sai → chặn')
// xuất kế toán
const x1 = await a('GET', `/sx/xuat-ke-toan?tu=${hom}&den=${hom}&loai=vao&mau=misa`); ok(x1.s === 200 && x1.t.replace(/^\ufeff/, '').startsWith('Ngày hạch toán') && x1.t.includes('Dây mạ kẽm 2.7mm') && x1.t.includes(mstBan) && !x1.t.includes('Q' + soHd), 'xuất CSV MISA: dòng hàng hoá đơn vào, bỏ HĐ huỷ', x1.t.slice(0, 300))
const x2 = await a('GET', `/sx/xuat-ke-toan?tu=${hom}&den=${hom}&loai=ra&mau=fast`); ok(x2.s === 200 && x2.t.includes('Số seri') && x2.t.includes('R' + soHd), 'xuất CSV Fast: hoá đơn ra (không dòng → 1 dòng theo thuế suất)')
// thẻ
const the = (await a('GET', '/sx/chi-so?nhom=thue')).j.items; ok(the.length === 4 && the[0].k === 'vat', '4 thẻ Thuế & hoá đơn', the)
ok((await a('GET', '/sx/trang-so?trang=hoa-don')).j.items.length === 4, 'StatRow trang Thuế 4 thẻ')
const ds = (await a('GET', `/sx/hoa-don?loai=vao&tu=${hom}&den=${hom}`)).j.items; ok(ds.find((x) => x.id === v1.j.item.id)?.so_phieu === 1, 'danh sách hoá đơn vào kèm số phiếu đã gắn')
// quyền: kế toán mẫu chưa có mục Thuế
const sdt = '05' + String(stamp).slice(-8), mk = randomBytes(9).toString('base64url')
const nh = await a('POST', '/tai-khoan/nhap', { rows: [{ ten: 'KT thuế thử', sdt, vai_tro: 'ke-toan', bo_phan: 'van-phong', key: await keyOf(sdt, mk) }] })
const vt = Object.fromEntries((await a('GET', '/sx/phan-quyen')).j.vai_tro.map((x) => [x.ma, x])); await a('POST', '/sx/phan-quyen/gan', { user_id: nh.j.items[0].user_id, vai_tro_id: vt['ke-toan'].id })
let kt = (await call('', 'POST', '/login', { phone: sdt, key: await keyOf(sdt, mk), as: 'owner' })).j.token; const k2 = await keyOf(sdt, randomBytes(9).toString('base64url')); await call(kt, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: await keyOf(sdt, mk), key_moi: k2 }); kt = (await call('', 'POST', '/login', { phone: sdt, key: k2, as: 'owner' })).j.token
ok((await call(kt, 'GET', '/sx/hoa-don')).s === 403 && (await call(kt, 'GET', '/sx/vat')).s === 403, 'kế toán mẫu: chưa có quyền Thuế (giữ nguyên quyền kế toán)')
ok(vt['giam-doc'] && JSON.stringify(vt['giam-doc'].quyen).includes('thue'), 'giám đốc mẫu có mục Thuế')
// dọn
for (const h of [v1, r1, q1]) await a('DELETE', '/sx/hoa-don/' + h.j.item.id)
ok((await a('GET', '/sx/hoa-don/' + v1.j.item.id)).s === 404, 'xoá hoá đơn (xoá mềm)')
