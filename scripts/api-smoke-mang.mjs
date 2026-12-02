// Kiểm thử HẠNG MỤC (business unit): phạm vi dữ liệu theo hạng mục ở API, NV nhiều hạng mục, phân bổ chi phí chung, giám đốc chỉ một hạng mục. (Đã bỏ góp vốn / chia lãi / vai trò Đối tác – 3/12.)
// Mật khẩu: SMOKE_PASSWORD (quản trị); tài khoản thử sinh mật khẩu ngẫu nhiên trong bộ nhớ, không in ra.
import { webcrypto as crypto, randomBytes } from 'node:crypto'
import { DU_AN, prefix } from './du-an.mjs'
const BASE = process.env.BASE || `http://127.0.0.1:${DU_AN.cong.apiDev}${prefix()}/api`, pw = process.env.SMOKE_PASSWORD
if (!pw) { console.error('Thiếu SMOKE_PASSWORD'); process.exit(2) }
const enc = new TextEncoder(), stamp = Date.now(), TH = '2025-05'
const keyOf = async (u, p) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DU_AN.muoiMatKhau + u), iterations: 100_000 }, await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']), 256)).toString('base64')
const call = async (tok, m, p, b) => { const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t } return { s: r.status, j } }
const ok = (c, msg, extra) => { console.log((c ? 'ĐẠT ' : 'LỖI ') + msg + (!c && extra ? ' ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) process.exitCode = 1 }
const A = (await call('', 'POST', '/login', { phone: process.env.SMOKE_USER || 'admin', key: await keyOf(process.env.SMOKE_USER || 'admin', pw), as: 'owner' })).j.token
const a = (m, p, b) => call(A, m, p, b)
const pwd = () => randomBytes(9).toString('base64url'), sdt = (i) => '07' + String(stamp + i).slice(-8)
// ---- dữ liệu: quỹ theo hạng mục + quỹ chung, NV theo hạng mục ----
const qRo = (await a('POST', '/sx/quy', { ma: 'QR-' + stamp, ten: 'Quỹ Rọ đá', nganh_id: 'ro-da' })).j.item
const qNk = (await a('POST', '/sx/quy', { ma: 'QN-' + stamp, ten: 'Quỹ Nhập khẩu', nganh_id: 'nhap-khau' })).j.item
const qCh = (await a('POST', '/sx/quy', { ma: 'QC-' + stamp, ten: 'Quỹ chung', nganh_id: '' })).j.item
ok(qRo?.nganh_id === 'ro-da' && qNk?.nganh_id === 'nhap-khau' && !qCh?.nganh_id, 'tạo quỹ theo hạng mục + quỹ chung')
const nv = async (ma, mang) => (await a('POST', '/sx/nhan-vien', { ma: ma + stamp, ten: ma, bo_phan: 'van-phong', kieu_luong: 'co-dinh', mang: JSON.stringify(mang) })).j.item
const nA = await nv('NVRD', ['ro-da']), nB = await nv('NVNK', ['nhap-khau']), nC = await nv('NV2M', { 'ro-da': 60, 'nhap-khau': 40 })
ok(nA && nB && nC, 'tạo NV một hạng mục + NV hai hạng mục (60/40)')
// ---- tài khoản: kế toán chỉ hạng mục Nhập khẩu, giám đốc chỉ hạng mục Rọ đá ----
const ds = [['ke-toan', 'KT nhập khẩu thử'], ['giam-doc', 'GĐ Rọ đá thử']].map(([v, ten], i) => ({ ten, sdt: sdt(i), vai_tro: v, bo_phan: 'van-phong', mk: pwd() }))
for (const r of ds) r.key = await keyOf(r.sdt, r.mk)
const nh = await a('POST', '/tai-khoan/nhap', { rows: ds.map(({ mk, ...r }) => r) }); ok(nh.j.tao === 2, 'nhập 2 tài khoản thử', nh.j)
const pq = (await a('GET', '/sx/phan-quyen')).j, vt = Object.fromEntries(pq.vai_tro.map((v) => [v.ma, v]))
ok(!vt['doi-tac'] && vt['giam-doc'] && !pq.dac_biet?.some?.((d) => d[0] === 'xem-chia-lai'), 'không còn vai trò Đối tác / quyền xem chia lãi')
ok((await a('POST', '/sx/phan-quyen/gan', { user_id: nh.j.items[1].user_id, vai_tro_id: vt['giam-doc'].id, mang: ['ro-da'] })).s === 200, 'gán giám đốc chỉ hạng mục Rọ đá')
ok((await a('POST', '/sx/phan-quyen/gan', { user_id: nh.j.items[0].user_id, vai_tro_id: vt['ke-toan'].id, mang: ['nhap-khau'] })).s === 200, 'gán kế toán chỉ hạng mục Nhập khẩu')
const vao = async (r) => { const l = await call('', 'POST', '/login', { phone: r.sdt, key: r.key, as: 'owner' }); r.tok = l.j.token; const k2 = await keyOf(r.sdt, pwd()); await call(r.tok, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: r.key, key_moi: k2 }); r.key = k2 }
const [KN, DT] = ds; await vao(KN); await vao(DT)
const q = (r, m, p, b) => call(r.tok, m, p, b)
ok(JSON.stringify((await q(KN, 'GET', '/sx/quyen-cua-toi')).j.mang) === '["nhap-khau"]', 'quyền của tôi có phạm vi hạng mục Nhập khẩu')
// ---- lọc theo hạng mục ở API ----
const ids = (await q(KN, 'GET', '/sx/nhan-vien')).j.items?.map((x) => x.id) || []
ok(ids.includes(nB.id) && ids.includes(nC.id) && !ids.includes(nA.id), 'NV: KT nhập khẩu chỉ thấy NV hạng mục mình (kể cả NV hai hạng mục)')
const sq = (await q(KN, 'GET', '/sx/so-quy')).j.items?.map((x) => x.id) || []
ok(sq.includes(qNk.id) && !sq.includes(qRo.id) && !sq.includes(qCh.id), 'sổ quỹ: chỉ quỹ hạng mục Nhập khẩu')
ok((await q(KN, 'GET', '/sx/lenh?nganh=ro-da')).s === 403, 'xem lệnh SX hạng mục Rọ đá → 403')
ok((await q(KN, 'GET', '/sx/nhan-vien/' + nA.id)).s === 404, 'mở NV hạng mục khác theo id → không thấy')
ok((await q(KN, 'POST', '/sx/thu-chi', { ngay: TH + '-10', loai: 'chi', hang_muc: 'chi-khac', quy_id: qRo.id, so_tien: 1000 })).s === 403, 'ghi thu chi vào quỹ hạng mục khác → 403')
const tc = await q(KN, 'POST', '/sx/thu-chi', { ngay: TH + '-10', loai: 'chi', hang_muc: 'chi-khac', quy_id: qNk.id, so_tien: 1000, mang: 'chung' })
ok(tc.s === 201 && tc.j.item.nganh_id === 'nhap-khau', 'người bị giới hạn hạng mục ghi “chung” → tự gán về hạng mục mình', tc.j)
ok((await q(KN, 'POST', '/sx/ung-tien', { nhan_vien_id: nA.id, so_tien: 100000 })).s === 404, 'lập ứng tiền cho NV hạng mục khác → không được')
// ---- phân bổ chi phí chung ----
ok((await q(KN, 'POST', '/sx/cau-hinh', { k: 'mang', v: { phanBo: { 'ro-da': 100 } } })).s === 403, 'chỉ chủ sửa tỷ lệ phân bổ')
ok((await a('POST', '/sx/cau-hinh', { k: 'mang', v: { phanBo: { 'ro-da': 70, 'nhap-khau': 30 } } })).s === 200, 'chủ đặt phân bổ 70/30')
await a('POST', '/sx/thu-chi', { ngay: TH + '-12', loai: 'chi', hang_muc: 'chi-quan-ly', quy_id: qCh.id, so_tien: 10_000_000, mang: 'chung', noi_dung: 'Văn phòng (chung)' })
const k = (await a('GET', '/sx/kqkd?thang=' + TH)).j, by = Object.fromEntries((k.mang || []).map((r) => [r.id, r]))
ok(Math.abs(by.chung?.lntt || 0) <= 2 && by['ro-da'].cp_chung_pb > 0 && Math.abs(by['ro-da'].cp_chung_pb * 3 - by['nhap-khau'].cp_chung_pb * 7) <= 10, 'chi phí chung phân bổ 70/30 vào từng hạng mục', k.mang)
ok(!('chia_lai' in k), 'KQKD không còn chia lãi')
// ---- giám đốc hạng mục Rọ đá: chỉ báo cáo Rọ đá ----
const kd = await q(DT, 'GET', '/sx/kqkd?thang=' + TH)
ok(kd.s === 200 && kd.j.mang.map((r) => r.id).join() === 'ro-da' && kd.j.cong_ty.lntt === by['ro-da'].lntt, 'GĐ Rọ đá: KQKD chỉ hạng mục Rọ đá', kd.j)
ok((await q(DT, 'GET', '/sx/nk-lo?nganh=nhap-khau')).s === 403 && !((await q(DT, 'GET', '/sx/so-quy')).j.items || []).some((x) => x.id === qNk.id), 'GĐ Rọ đá không xem nhập khẩu / quỹ Nhập khẩu')
const kn = (await q(KN, 'GET', '/sx/kqkd?thang=' + TH)).j; ok(kn.mang?.every((r) => r.id === 'nhap-khau') , 'KT nhập khẩu: KQKD chỉ hạng mục mình', kn)
// ---- bật / tắt hạng mục theo công ty (thêm hạng mục = gói config + cài đặt) ----
ok((await a('POST', '/sx/cau-hinh', { k: 'mang', v: { phanBo: {}, bat: ['ro-da', 'nhap-khau'] } })).s === 200, 'chủ tắt hạng mục Sale ở công ty này')
const hm = (await a('GET', '/sx/quyen-cua-toi')).j.hang_muc?.map((h) => h.id) || []
ok(hm.join() === 'ro-da,nhap-khau', 'quyền của tôi trả hạng mục đang bật', hm)
ok(!((await a('GET', '/sx/kqkd?thang=' + TH)).j.mang || []).some((r) => r.id === 'sale'), 'KQKD ẩn hạng mục đã tắt (không có số liệu)')
await a('POST', '/sx/cau-hinh', { k: 'mang', v: { phanBo: {} } })   // trả về mặc định
