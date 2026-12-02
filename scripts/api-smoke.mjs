// Kiểm thử nhanh API cục bộ (npm run api:local trước). Mật khẩu lấy từ biến SMOKE_PASSWORD, không ghi trong mã.
//   SMOKE_PASSWORD='…' [SMOKE_USER=admin] [BASE=http://127.0.0.1:<cong.apiDev><basePath>api] node scripts/api-smoke.mjs
import { webcrypto as crypto } from 'node:crypto'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, user = process.env.SMOKE_USER || 'admin', pw = process.env.SMOKE_PASSWORD
if (!pw) { console.error('Thiếu SMOKE_PASSWORD'); process.exit(2) }
const enc = new TextEncoder()
const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits'])
const key = Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + user), iterations: 100_000 }, k, 256)).toString('base64')
const stamp = Date.now()
let tok = ''
const call = async (m, p, b) => { const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t } ; return { s: r.status, j } }
const ok = (c, msg, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + msg + (!c && extra ? ' ' + JSON.stringify(extra) : '')); if (!c) process.exitCode = 1 }
const bad = await call('POST', '/login', { phone: user, key: Buffer.from('x'.repeat(32)).toString('base64') }); ok(bad.s === 401, 'sai mật khẩu → 401')
const lg = await call('POST', '/login', { phone: user, key, as: 'owner' }); ok(lg.s === 200, 'đăng nhập quản trị'); tok = lg.j.token
const md = await call('POST', '/sx/ma-day', { ma: 'D2.7-DP-T-'+Date.now(), duong_kinh_mm: 2.7, loai_ma: 'ĐP' }); ok(md.s === 201, 'tạo mã dây', md)
const md2 = await call('POST', '/sx/ma-day', { ma: 'D3.4-DP-T-'+Date.now(), duong_kinh_mm: 3.4, loai_ma: 'ĐP' })
await call('POST', '/sx/kho-day', { ngay: '2026-12-01', loai: 'nhap', ma_day_id: md.j.item.id, kg: 1000, don_gia: 20000 })
const n2 = await call('POST', '/sx/kho-day', { ngay: '2026-12-02', loai: 'nhap', ma_day_id: md.j.item.id, kg: 1000, don_gia: 22000 }); ok(n2.j.item?.gia_bq_sau === 21000, 'giá BQ di động = 21.000')
await call('POST', '/sx/kho-day', { ngay: '2026-12-02', loai: 'nhap', ma_day_id: md2.j.item.id, kg: 500, don_gia: 21000 })
const qc = await call('POST', '/sx/quy-cach', { ma: 'RD-2x1x1-T-'+stamp, ten: 'Rọ đá 2x1x1 (thử)', nhom: 'ro-da', dai_m: 2, rong_m: 1, cao_m: 1, mat_luoi: '8x10' }); ok(qc.s === 201, 'tạo quy cách', qc)
await call('POST', '/sx/dinh-muc', { quy_cach_id: qc.j.item.id, vai_tro: 'luoi', ma_day_id: md.j.item.id, kg_dv: 10 })
await call('POST', '/sx/dinh-muc', { quy_cach_id: qc.j.item.id, vai_tro: 'vien', ma_day_id: md2.j.item.id, kg_dv: 2 })
const le = await call('POST', '/sx/lenh', { so: 'LSX-T-' + Date.now(), quy_cach_id: qc.j.item.id, so_luong: 50 }); ok(le.s === 201, 'tạo lệnh SX')
const sl = await call('POST', '/sx/san-luong', { lenh_id: le.j.item.id, ngay: '2026-12-02', ca: 'Ca 1', sl_dat: 5 }); ok(sl.s === 201 && sl.j.tieu_hao.length === 2, 'báo sản lượng tự tách tiêu hao 2 mã dây')
const ton = await call('GET', '/sx/ton-day'); ok(ton.j.items.find((x) => x.ma === md.j.item.ma)?.ton_kg === 1950, 'tồn D2.7 còn 1.950 kg')
const gop = await call('GET', '/sx/ton-day?gop=loai-ma'); ok(gop.j.items.some((x) => x.loai_ma === 'ĐP'), 'gộp tồn theo loại mạ')
const lh = await call('POST', '/sx/san-pham', { ma: 'LH-4.0-100x100-ĐP', ten: 'Lưới hàn 4.0 ô 100x100', nhom: 'Lưới hàn' }); ok(lh.s === 400, 'lưới hàn chưa gắn quy cách → bị chặn')
const kh = await call('POST', '/sx/khach', { ma: 'KH-T-' + Date.now(), ten: 'Khách thử', sale_id: 'sale-A' })
const dh = await call('POST', '/sx/don-hang', { so: 'DH-T-' + Date.now(), ngay: '2026-12-02', khach_id: kh.j.item.id, sale_id: 'gia-mao' }); ok(dh.j.item?.sale_id === 'sale-A', 'đơn tự lấy sale của khách (bỏ qua sale máy khách gửi)')
await call('PATCH', '/sx/khach/' + kh.j.item.id, { sale_id: 'sale-B' })
const dh2 = await call('GET', '/sx/don-hang/' + dh.j.item.id); ok(dh2.j.item.sale_id === 'sale-A', 'đổi sale khách → đơn cũ giữ sale cũ')
const gcK = await call('POST', '/sx/khach', { ma: 'GC-T-' + Date.now(), ten: 'Khách gia công thử' })
await call('POST', '/sx/gc-so', { khach_id: gcK.j.item.id, ma_day_id: md.j.item.id, ngay: '2026-12-02', loai: 'nhan', kg: 40 })
const leGc = await call('POST', '/sx/lenh', { so: 'LGC-T-' + Date.now(), quy_cach_id: qc.j.item.id, so_luong: 5, gia_cong: 1, khach_gc_id: gcK.j.item.id })
await call('POST', '/sx/san-luong', { lenh_id: leGc.j.item.id, ngay: '2026-12-02', sl_dat: 5 })
const so = await call('GET', '/sx/so-gc?khach=' + gcK.j.item.id); ok(so.j.items.find((x) => x.ma_day === md.j.item.ma)?.canh_bao === 'thieu', 'sổ gia công: dùng 50 kg > nhận 40 kg → cảnh báo thiếu')
const ton2 = await call('GET', '/sx/ton-day'); ok(ton2.j.items.find((x) => x.ma === md.j.item.ma)?.ton_kg === 1950, 'lệnh gia công không trừ kho công ty')
const csv = await call('GET', '/sx/xuat-hoa-don?tu=2026-12-01&den=2026-12-31'); ok(csv.s === 200, 'xuất CSV cho phần mềm hoá đơn')
// ===== Đợt 1: luồng đầu vào → đầu ra, công nợ, thu chi, ngành, quyền =====
const ncc = await call('POST', '/sx/ncc', { ma: 'NCC-T-' + stamp, ten: 'NCC dây thử' }); ok(ncc.s === 201, 'tạo nhà cung cấp')
const pn = await call('POST', '/sx/kho-day', { ngay: '2026-12-02', loai: 'nhap', ma_day_id: md.j.item.id, kg: 100, don_gia: 21000, ncc_id: ncc.j.item.id }); ok(pn.s === 201 && pn.j.item.ncc_id === ncc.j.item.id, 'phiếu nhập dây gắn NCC')
const quy = await call('POST', '/sx/quy', { ma: 'TM-T-' + stamp, ten: 'Tiền mặt thử', so_du_dau: 10_000_000 })
await call('POST', '/sx/thu-chi', { ngay: '2026-12-02', loai: 'chi', hang_muc: 'chi-ncc', quy_id: quy.j.item.id, so_tien: 600_000, ncc_id: ncc.j.item.id })
const cnN = await call('GET', '/sx/cong-no?loai=ncc'); ok(cnN.j.items?.find((x) => x.id === ncc.j.item.id)?.con_no === 1_500_000, 'công nợ NCC = nhập 2.100.000 − chi 600.000')
const sp = await call('POST', '/sx/san-pham', { ma: 'SP-T-' + stamp, ten: 'Rọ đá 2x1x1 thử', nhom: 'ro-da', dvt: 'cái', quy_cach_id: qc.j.item.id })
const cdDan = await call('POST', '/sx/cong-doan', { ma: 'DAN-T-' + stamp, ten: 'Đan lưới', thu_tu: 1, tru_kho: 1 })
const cdBo = await call('POST', '/sx/cong-doan', { ma: 'BO-T-' + stamp, ten: 'Bó cuộn', thu_tu: 2, tru_kho: 0 })
const le3 = await call('POST', '/sx/lenh', { so: 'LSX3-T-' + stamp, quy_cach_id: qc.j.item.id, san_pham_id: sp.j.item.id, so_luong: 20 })
const slBo = await call('POST', '/sx/san-luong', { lenh_id: le3.j.item.id, ngay: '2026-12-02', cong_doan_id: cdBo.j.item.id, sl_dat: 4 }); ok(slBo.s === 201 && slBo.j.tieu_hao.length === 0 && !slBo.j.nhap_tp, 'công đoạn không trừ kho → không tách tiêu hao, không nhập TP')
const slDan = await call('POST', '/sx/san-luong', { lenh_id: le3.j.item.id, ngay: '2026-12-02', cong_doan_id: cdDan.j.item.id, sl_dat: 4, kg_can: 48 }); ok(slDan.j.tieu_hao?.length === 2 && slDan.j.nhap_tp?.so_luong === 4, 'công đoạn trừ kho → tách tiêu hao + tự nhập kho thành phẩm')
const tp = await call('GET', '/sx/ton-tp'); ok(tp.j.items.find((x) => x.id === sp.j.item.id)?.ton === 4, 'tồn thành phẩm = 4')
const lenh3 = await call('GET', '/sx/lenh/' + le3.j.item.id); ok(lenh3.j.item.trang_thai === 'dang-sx', 'lệnh tự chuyển "đang SX" khi có sản lượng')
const kh3 = await call('POST', '/sx/khach', { ma: 'KH3-T-' + stamp, ten: 'Khách công nợ thử' })
const dh3 = await call('POST', '/sx/don-hang', { so: 'DH3-T-' + stamp, ngay: '2026-12-02', khach_id: kh3.j.item.id })
await call('POST', '/sx/don-hang-dong', { don_id: dh3.j.item.id, san_pham_id: sp.j.item.id, so_luong: 4, don_gia: 1_250_000 })
const px = await call('POST', '/sx/kho-tp', { so: 'PX-T-' + stamp, ngay: '2026-12-02', loai: 'xuat', san_pham_id: sp.j.item.id, so_luong: 3, don_id: dh3.j.item.id }); ok(px.s === 201 && px.j.item.don_gia === 1_250_000 && px.j.item.khach_id === kh3.j.item.id, 'phiếu xuất giao khách lấy giá + khách từ đơn')
await call('POST', '/sx/thu-chi', { ngay: '2026-12-02', loai: 'thu', hang_muc: 'thu-khach', quy_id: quy.j.item.id, so_tien: 1_000_000, khach_id: kh3.j.item.id, don_id: dh3.j.item.id })
const cnK = await call('GET', '/sx/cong-no?loai=khach'); ok(cnK.j.items?.find((x) => x.id === kh3.j.item.id)?.con_no === 2_750_000, 'công nợ khách = xuất 3.750.000 − thu 1.000.000')
const sq = await call('GET', '/sx/so-quy?tu=2026-12-01&den=2026-12-31'); ok(sq.j.items?.find((x) => x.id === quy.j.item.id)?.cuoi_ky === 10_400_000, 'sổ quỹ: 10tr − chi 600k + thu 1tr = 10,4tr')
const bad1 = await call('POST', '/sx/thu-chi', { ngay: '2026-12-02', loai: 'thu', hang_muc: 'chi-ncc', quy_id: quy.j.item.id, so_tien: 1 }); ok(bad1.s === 400, 'phiếu thu sai hạng mục → chặn')
const ngX = await call('GET', '/sx/lenh?nganh=khong-co'); ok(ngX.s === 400, 'ngành không có trong gói cấu hình → 400')
// Excel xưởng: SP mạ NN dùng quy cách khai dây ĐP → trừ dây NN; kg TP = SL × kg/SP; tiêu hao = kg TP × 1,02; CP SX 2.200 đ/kg
{
  const dsSp = (await call('GET', '/sx/san-pham')).j.items, dsQc = (await call('GET', '/sx/quy-cach')).j.items, dsDay = (await call('GET', '/sx/ma-day')).j.items
  const qc01 = dsQc.find((q) => q.ma === 'QC01'), spNN = qc01 && dsSp.find((x) => x.quy_cach_id === qc01.id && x.loai_ma === 'NN')
  if (!spNN) ok(false, 'danh mục Excel đã nạp (QC01 + SP mạ NN)')
  else {
    for (const m of ['DV_27_NN', 'DV_34_NN', 'DV_22_NN']) await call('POST', '/sx/kho-day', { ngay: '2026-12-01', loai: 'nhap', ma_day_id: dsDay.find((d) => d.ma === m).id, kg: 500, don_gia: 19866 })
    const lx = await call('POST', '/sx/lenh', { so: 'LX-T-' + stamp, san_pham_id: spNN.id, so_luong: 10 })
    const bx = await call('POST', '/sx/san-luong', { lenh_id: lx.j.item.id, ngay: '2026-12-02', sl_dat: 10 })
    const tong = bx.j.tieu_hao?.reduce((a, x) => a + x.kg, 0) ?? 0
    ok(bx.s === 201 && bx.j.tieu_hao.every((x) => x.ma_day.endsWith('_NN')) && Math.abs(tong - 10 * spNN.kg_dv * 1.02) < 0.01, 'Excel: SP NN trừ dây NN, tiêu hao = kg TP × 1,02', bx.j)
    ok(Math.abs(bx.j.item.kg_can - 10 * spNN.kg_dv) < 0.01, 'Excel: kg TP = SL × kg/SP (không gồm hao hụt)')
    ok(Math.abs(bx.j.item.gia_von_dm - (bx.j.tieu_hao.reduce((a, x) => a + x.tri_gia, 0) + Math.round(bx.j.item.kg_can * 2200))) <= 1, 'Excel: giá vốn ĐM = dây + 2.200 đ/kg TP')
  }
}
// Tài khoản công nhân: không đọc được API quản trị; hash mới 100.000 vòng
const ph = '09' + String(stamp).slice(-8)
const wkey = Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + ph), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode('Thu-' + stamp), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const nu = await call('POST', '/users', { name: 'Công nhân thử', phone: ph, key: wkey, role: 'driver' }); ok(nu.s === 201 || nu.s === 200, 'tạo tài khoản công nhân', nu)
const adminTok = tok; tok = ''
const wl = await call('POST', '/login', { phone: ph, key: wkey, as: 'staff' }); tok = wl.j.token
ok(wl.j.user?.mustChange === true, 'tài khoản do quản trị tạo → bắt đổi mật khẩu lần đầu')
const w428 = await call('GET', '/sx/toi/hom-nay'); ok(w428.s === 428, 'chưa đổi mật khẩu → mọi API bị chặn (428)')
const wkey2 = Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + ph), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode('Moi-' + stamp), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const dm = await call('POST', '/tai-khoan/doi-mat-khau', { key_cu: wkey, key_moi: wkey2 }); ok(dm.s === 200, 'đổi mật khẩu lần đầu', dm)
const wf = await call('GET', '/sx/ton-day'); ok(wf.s === 403, 'công nhân không đọc được API quản trị (403)')
tok = adminTok
// ===== Đợt 2: nhân sự (tầng chung) + app nhân viên =====
const wtok = wl.j.token
const nv = await call('POST', '/sx/nhan-vien', { ma: 'NV-T-' + stamp, ten: 'Công nhân thử', sdt: ph, bo_phan: 'san-xuat', mang: ['san-xuat'], kieu_luong: 'sx', luong_ngay: 300000 }); ok(nv.s === 201, 'tạo hồ sơ nhân viên (tầng chung)', nv)
await call('POST', '/sx/xuong', { ten: 'Xưởng thử ' + stamp, lat: 10.8, lng: 106.6, ban_kinh_m: 300 })
await call('POST', '/sx/don-gia-sl', { cong_doan_id: cdDan.j.item.id, don_vi: 'kg', don_gia: 500, tu_ngay: '2026-01-01' })
const gv = await call('POST', '/sx/giao-viec', { ngay: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), nhan_vien_id: nv.j.item.id, lenh_id: le3.j.item.id, cong_doan_id: cdDan.j.item.id, sl_giao: 10 }); ok(gv.s === 201 && gv.j.item.nguoi_giao, 'giao việc cho nhân viên (ghi người giao)')
const ch = await call('GET', '/sx/cau-hinh'); ok(ch.j.luong?.bhxh === false && ch.j.ca?.gio_vao === '07:00', 'cấu hình mặc định: BHXH tắt, ca 07:00–17:00')
tok = wtok
const hn = await call('GET', '/sx/toi/hom-nay'); ok(hn.s === 200 && hn.j.viec.some((x) => x.id === gv.j.item.id), 'app nhân viên: thấy việc được giao hôm nay')
const v1 = await call('POST', '/sx/toi/cham-cong', { kieu: 'vao', lat: 10.8001, lng: 106.6001 }); ok(v1.s === 201 && !v1.j.co.includes('xa') && v1.j.item.vao_m < 50, 'vào ca có GPS trong bán kính xưởng')
const v2 = await call('POST', '/sx/toi/cham-cong', { kieu: 'vao' }); ok(v2.s === 409, 'không vào ca 2 lần trong ngày')
const sx2 = await call('POST', '/sx/toi/san-luong', { giao_viec_id: gv.j.item.id, sl_dat: 2, kg_can: 24 }); ok(sx2.s === 201 && sx2.j.item.nhan_vien_id === nv.j.item.id, 'nhân viên báo sản lượng theo việc được giao')
const lgt = await call('GET', '/sx/toi/luong'); ok(lgt.s === 200 && lgt.j.tien_sl === 12000, 'lương tạm tính: 24 kg × 500 đ = 12.000 đ')
const ug = await call('POST', '/sx/toi/ung', { so_tien: 500000, ly_do: 'thử' }); ok(ug.s === 201 && ug.j.item.trang_thai === 'cho', 'gửi yêu cầu ứng tiền (chờ duyệt)')
const r2 = await call('POST', '/sx/toi/cham-cong', { kieu: 'ra' }); ok(r2.s === 201 && r2.j.co.includes('khong-gps'), 'tan ca không GPS → gắn cờ')
const wnv = await call('GET', '/sx/nhan-vien'); ok(wnv.s === 403, 'công nhân không xem được danh sách nhân viên')
tok = adminTok
const nk = await call('GET', '/sx/nhat-ky'); ok(nk.s === 200 && nk.j.items.some((x) => x.bang === 'cham-cong' && x.hanh_dong === 'tan-ca') && nk.j.items.some((x) => x.bang === 'nhan-vien' && x.hanh_dong === 'tao'), 'nhật ký thao tác ghi lại tạo hồ sơ + chấm công')
try {
  const { DatabaseSync } = await import('node:sqlite'), f = new URL('../server-node/data/db.sqlite', import.meta.url).pathname
  if (process.env.SMOKE_DB !== '0' && (await import('node:fs')).existsSync(f)) {
    const d = new DatabaseSync(f, { readOnly: true }), r = d.prepare('SELECT pw FROM users WHERE phone=?').get(user), r2 = d.prepare('SELECT pw FROM users WHERE phone=?').get(ph); d.close()
    const w = new DatabaseSync(f), id1 = w.prepare('SELECT id FROM sx_nhat_ky LIMIT 1').get()?.id
    let chan = ''; try { w.exec('BEGIN'); w.prepare('DELETE FROM sx_nhat_ky WHERE id=?').run(id1) } catch (e) { chan = String(e.message) } finally { try { w.exec('ROLLBACK') } catch {} w.close() }
    ok(/chi ghi them/.test(chan), 'nhật ký không xoá được (chặn ở cơ sở dữ liệu)')
    ok(String(r.pw).startsWith('pbkdf2$100000$') && String(r2.pw).startsWith('pbkdf2$100000$'), 'mật khẩu máy chủ PBKDF2 100.000 vòng (hash cũ tự nâng cấp khi đăng nhập)')
  }
} catch (e) { ok(false, 'đọc DB cục bộ để kiểm hash', String(e)) }
const rl = []; for (let i = 0; i < 7; i++) rl.push((await call('POST', '/login', { phone: 'khongco', key })).s); ok(rl.includes(429), 'giới hạn số lần đăng nhập sai (429)')
