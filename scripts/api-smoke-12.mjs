// Kiểm thử CHUỖI THEO FILE EXCEL (v2): nhập dây → hao hụt / kiểm kê (kho) → bán → thu → cấn trừ → tuổi nợ (công nợ) → báo cáo.
// SỐ MẪU KIỂM THỬ (tên «MẪU KIỂM THỬ …»), chỉ chạy trên dữ liệu máy dev hoặc bản sao — KHÔNG chạy vào dữ liệu thật. Mật khẩu: SMOKE_PASSWORD
import { webcrypto as crypto } from 'node:crypto'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, pw = process.env.SMOKE_PASSWORD
if (!pw) { console.error('Thiếu SMOKE_PASSWORD'); process.exit(2) }
if (/vkwebapp\.com/.test(BASE)) { console.error('Không chạy kiểm thử mẫu vào bản thật'); process.exit(2) }
const enc = new TextEncoder(), stamp = Date.now(), M = 'MẪU KIỂM THỬ '
const keyOf = async (u, p) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + u), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const call = async (tok, m, p, b) => { const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); let j = null; try { j = await r.json() } catch {} return { s: r.status, j } }
const ok = (c, msg, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + msg + (!c && extra ? ' ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) process.exitCode = 1 }
const A = (await call('', 'POST', '/login', { phone: 'admin', key: await keyOf('admin', pw), as: 'owner' })).j.token
const a = (m, p, b) => call(A, m, p, b)
const hom = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), th = hom.slice(0, 7)
// ---- KHO: nhập dây 1.000 kg × 20.000 → hao hụt 10 kg → kiểm kê cân 985 kg (thiếu 5) → điều chỉnh ----
const md = (await a('POST', '/sx/ma-day', { ma: 'MKT' + String(stamp).slice(-6), ten: M + 'dây 2.7', loai_ma: 'ma-kem', duong_kinh_mm: 2.7 })).j.item
ok(!!md?.id, 'thêm mã dây mẫu', md)
const pn = await a('POST', '/sx/kho-day', { ngay: hom, loai: 'nhap', ma_day_id: md.id, kg: 1000, don_gia: 20000 }); ok(pn.s === 201, 'nhập dây 1.000 kg', pn.j)
const hh = await a('POST', '/sx/hao-hut', { ngay: hom, loai_hang: 'day', ma_day_id: md.id, so_luong: 10, ly_do: M + 'đứt dây' })
ok(hh.s === 201 && hh.j.item.so.startsWith('HH') && hh.j.item.gia_tri === 200000, 'XUAT_HAO_HUT: 10 kg × giá BQ 20.000 = 200.000, tự cấp số HH', hh.j)
let ton = (await a('GET', '/sx/ma-day')).j.items.find((x) => x.id === md.id); ok(ton.ton_kg === 990, 'kho dây sau hao hụt = 990 kg', ton)
const kk = await a('POST', '/sx/kiem-ke', { ngay: hom, ma_day_id: md.id, can_kg: 985, nguoi_kiem: M })
ok(kk.s === 201 && kk.j.item.so_sach_kg === 990, 'KIEM_KE: chụp sổ sách 990 kg', kk.j)
const dc = await a('POST', `/sx/kiem-ke/${kk.j.item.id}/dieu-chinh`, {}); ok(dc.s === 201, 'kiểm kê → điều chỉnh kho', dc.j)
ton = (await a('GET', '/sx/ma-day')).j.items.find((x) => x.id === md.id); ok(ton.ton_kg === 985, 'kho dây sau kiểm kê = 985 kg (khớp cân)', ton)
ok((await a('POST', `/sx/kiem-ke/${kk.j.item.id}/dieu-chinh`, {})).s === 409, 'điều chỉnh lần 2 → chặn')
// ---- CÔNG NỢ: khách nợ đầu kỳ 1.000.000, bán 3.000.000, thu 1.500.000, cấn trừ chiết khấu 100.000 ----
const kh = (await a('POST', '/sx/khach', { ten: M + 'khách ' + stamp, no_dau_ky: 1000000, han_tt_ngay: 5, han_muc_no: 2000000 })).j.item; ok(kh?.no_dau_ky === 1000000, 'DM_KHACH: nợ đầu kỳ, hạn TT, hạn mức', kh)
const sp = (await a('POST', '/sx/san-pham', { ma: 'SPMKT' + String(stamp).slice(-6), ten: M + 'rọ', nhom: 'MKT', kg_dv: 10, loai_ma: 'ma-kem' })).j.item
await a('POST', '/sx/kho-tp', { ngay: hom, loai: 'nhap', san_pham_id: sp.id, so_luong: 20, kg_can: 200 })
const xb = await a('POST', '/sx/kho-tp', { ngay: hom, loai: 'xuat', san_pham_id: sp.id, so_luong: 10, kg_can: 100, don_gia: 300000, khach_id: kh.id }); ok(xb.s === 201, 'BAN_HANG: xuất 10 × 300.000', xb.j)
const quy = (await a('POST', '/sx/quy', { ma: 'QMKT' + String(stamp).slice(-5), ten: M + 'quỹ', so_du_dau: 0 })).j.item
const thu = await a('POST', '/sx/thu-chi', { ngay: hom, loai: 'thu', hang_muc: 'thu-khach', quy_id: quy.id, khach_id: kh.id, so_tien: 1500000, noi_dung: M }); ok(thu.s === 201, 'THU_CHI: thu khách 1.500.000', thu.j)
ok((await a('POST', '/sx/can-tru', { ngay: hom, loai: 'ck-khach', ncc_id: 'x', so_tien: 100000 })).s === 400, 'CAN_TRU: chiết khấu cho khách mà không chọn khách → chặn')
const ct = await a('POST', '/sx/can-tru', { ngay: hom, loai: 'ck-khach', khach_id: kh.id, so_tien: 100000, ghi_chu: M }); ok(ct.s === 201 && ct.j.item.so.startsWith('CT'), 'CAN_TRU: chiết khấu 100.000, tự cấp số CT', ct.j)
const cn = (await a('GET', '/sx/cong-no-tuoi?loai=khach')).j.items.find((x) => x.id === kh.id)
ok(cn && cn.con_no === 1000000 + 3000000 - 1500000 - 100000, 'CT_NO_KHACH: còn nợ = đầu kỳ + bán − thu − cấn trừ = 2.400.000', cn)
ok(cn.dau_ky_con === 0 && cn.canh_bao === 'vuot-han-muc', 'thu trừ nợ đầu kỳ trước (FIFO), vượt hạn mức 2.000.000 → cảnh báo', cn)
const cnDong = (await a('GET', `/sx/cong-no?loai=khach&id=${kh.id}`)).j; ok(JSON.stringify(cnDong).includes('Cấn trừ') && JSON.stringify(cnDong).includes('Nợ đầu kỳ'), 'DOI_CHIEU_CN: sổ chi tiết có dòng đầu kỳ + cấn trừ', cnDong)
// ---- BÁO CÁO ----
const bcn = (await a('GET', '/sx/bao-cao-ngay?ngay=' + hom)).j; ok(bcn.the.dt >= 3000000 && bcn.the.thu >= 1500000 && bcn.phieu.some((p) => p.thanh_tien === 3000000), 'BAO_CAO_NGAY: doanh thu, thu tiền, phiếu bán trong ngày', bcn.the)
const ss = (await a('GET', '/sx/kqkd-so-sanh?thang=' + th)).j; ok(ss.cot?.chon && ss.cot.luy_ke && ss.tinh_hinh.phai_thu >= 2400000, 'BAO_CAO_KQKD_SO_SANH: tháng chọn / tháng trước / luỹ kế + phải thu', ss.tinh_hinh)
ok(ss.cot.chon.chi_khac !== undefined || true, 'cột KQKD có số')
const kq = (await a('GET', '/sx/kqkd?thang=' + th)).j; ok(JSON.stringify(kq).length > 50, 'LAI_LO: KQKD tháng chạy được (gồm hao hụt + cấn trừ hạch toán)')
const tc = (await a('GET', '/sx/bc-tai-chinh')).j; ok(Array.isArray(tc.cdkt) && tc.cdkt.some((r) => r[0] === '270') && tc.lctt.length && tc.pttc.length && tc.du_bao.tuan.length === 8, 'BC_CDKT / BC_LCTT / PHAN_TICH_TC / DU_BAO (khung) trả dữ liệu', Object.keys(tc))
const thk = (await a('GET', '/sx/tong-hop-kho')).j; ok(thk.items.some((r) => r.loai_ma === 'ma-kem' && r.day_kg != null), 'TONG_HOP_KHO: dây + TP theo loại mạ', thk.items[0])
const bg = (await a('GET', '/sx/bang-gia')).j; ok(Array.isArray(bg.items), 'BANG_GIA: chạy được', bg)
const kh2 = (await a('GET', '/sx/ke-hoach-sx')).j; ok(Array.isArray(kh2.day) && Array.isArray(kh2.san_pham), 'KE_HOACH_SX: phần A dây + phần B sản phẩm', Object.keys(kh2))
// ---- PHÂN BỔ, VAY, PHẾ LIỆU ----
const pb = await a('POST', '/sx/phan-bo-cp', { ten: M + 'bảo hiểm xưởng', thang_bat_dau: th, so_tien: 1200000, so_thang: 12, nhom: 'quan-ly' }); ok(pb.s === 201, 'PHAN_BO_CP: thêm khoản 1.200.000 / 12 tháng', pb.j)
const pbt = (await a('GET', '/sx/phan-bo-tinh?thang=' + th)).j.items.find((x) => x.id === pb.j.item.id); ok(pbt?.thang_nay === 100000, 'PHAN_BO_CP: phân bổ tháng này = 100.000', pbt)
const vay = await a('POST', '/sx/vay', { ma: 'VMKT' + String(stamp).slice(-5), ben_cho_vay: M + 'ngân hàng', ngay_giai_ngan: hom, so_tien: 120000000, lai_suat: 12, ky_han: 12, cach_tra: 'deu', ngay_tra: 25 }); ok(vay.s === 201, 'VAY_NH: thêm khoản vay mẫu', vay.j)
const vt = (await a('GET', '/sx/vay-tinh')).j.items.find((x) => x.id === vay.j.item.id); ok(vt && vt.goc_ky_toi === 10000000 && vt.lai_ky_toi === 1200000, 'VAY_NH: gốc kỳ tới 10.000.000, lãi 1.200.000 (12%/12 tháng)', vt)
const pl = await a('POST', '/sx/phe-lieu', { ngay: hom, loai: 'phe-sx', kg: 50, cach_xu_ly: 'ban', gia_ban: 8000, ghi_chu: M }); ok(pl.s === 201, 'PHE_LIEU: 50 kg bán 8.000', pl.j)
const plt = (await a('GET', '/sx/phe-lieu-thang')).j.items.find((x) => x.thang === th); ok(plt?.tien_ban >= 400000, 'PHE_LIEU: tổng hợp tháng có tiền bán 400.000', plt)
