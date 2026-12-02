// Kiểm thử MẢNG (business unit): phạm vi dữ liệu theo mảng ở API, NV nhiều mảng, phân bổ chi phí chung, vai trò Đối tác + chia lãi.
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
// ---- dữ liệu: quỹ theo mảng + quỹ chung, NV theo mảng ----
const qRo = (await a('POST', '/sx/quy', { ma: 'QR-' + stamp, ten: 'Quỹ Rọ đá', nganh_id: 'ro-da' })).j.item
const qNk = (await a('POST', '/sx/quy', { ma: 'QN-' + stamp, ten: 'Quỹ Nhập khẩu', nganh_id: 'nhap-khau' })).j.item
const qCh = (await a('POST', '/sx/quy', { ma: 'QC-' + stamp, ten: 'Quỹ chung', nganh_id: '' })).j.item
ok(qRo?.nganh_id === 'ro-da' && qNk?.nganh_id === 'nhap-khau' && !qCh?.nganh_id, 'tạo quỹ theo mảng + quỹ chung')
const nv = async (ma, mang) => (await a('POST', '/sx/nhan-vien', { ma: ma + stamp, ten: ma, bo_phan: 'van-phong', kieu_luong: 'co-dinh', mang: JSON.stringify(mang) })).j.item
const nA = await nv('NVRD', ['ro-da']), nB = await nv('NVNK', ['nhap-khau']), nC = await nv('NV2M', { 'ro-da': 60, 'nhap-khau': 40 })
ok(nA && nB && nC, 'tạo NV một mảng + NV hai mảng (60/40)')
// ---- tài khoản: kế toán chỉ mảng Nhập khẩu, đối tác (vai trò mẫu → chỉ Rọ đá) ----
const ds = [['ke-toan', 'KT nhập khẩu thử'], ['doi-tac', 'Đối tác thử']].map(([v, ten], i) => ({ ten, sdt: sdt(i), vai_tro: v, bo_phan: 'van-phong', mk: pwd() }))
for (const r of ds) r.key = await keyOf(r.sdt, r.mk)
const nh = await a('POST', '/tai-khoan/nhap', { rows: ds.map(({ mk, ...r }) => r) }); ok(nh.j.tao === 2, 'nhập 2 tài khoản thử', nh.j)
const pq = (await a('GET', '/sx/phan-quyen')).j, vt = Object.fromEntries(pq.vai_tro.map((v) => [v.ma, v]))
ok(vt['doi-tac'] && JSON.parse(vt['doi-tac'].mang || '[]')[0] === 'ro-da', 'có vai trò mẫu Đối tác (phạm vi Rọ đá)')
ok((await a('POST', '/sx/phan-quyen/gan', { user_id: nh.j.items[0].user_id, vai_tro_id: vt['ke-toan'].id, mang: ['nhap-khau'] })).s === 200, 'gán kế toán chỉ mảng Nhập khẩu')
const vao = async (r) => { const l = await call('', 'POST', '/login', { phone: r.sdt, key: r.key, as: 'owner' }); r.tok = l.j.token; const k2 = await keyOf(r.sdt, pwd()); await call(r.tok, 'POST', '/tai-khoan/doi-mat-khau', { key_cu: r.key, key_moi: k2 }); r.key = k2 }
const [KN, DT] = ds; await vao(KN); await vao(DT)
const q = (r, m, p, b) => call(r.tok, m, p, b)
ok(JSON.stringify((await q(KN, 'GET', '/sx/quyen-cua-toi')).j.mang) === '["nhap-khau"]', 'quyền của tôi có phạm vi mảng Nhập khẩu')
// ---- lọc theo mảng ở API ----
const ids = (await q(KN, 'GET', '/sx/nhan-vien')).j.items?.map((x) => x.id) || []
ok(ids.includes(nB.id) && ids.includes(nC.id) && !ids.includes(nA.id), 'NV: KT nhập khẩu chỉ thấy NV mảng mình (kể cả NV hai mảng)')
const sq = (await q(KN, 'GET', '/sx/so-quy')).j.items?.map((x) => x.id) || []
ok(sq.includes(qNk.id) && !sq.includes(qRo.id) && !sq.includes(qCh.id), 'sổ quỹ: chỉ quỹ mảng Nhập khẩu')
ok((await q(KN, 'GET', '/sx/lenh?nganh=ro-da')).s === 403, 'xem lệnh SX mảng Rọ đá → 403')
ok((await q(KN, 'GET', '/sx/nhan-vien/' + nA.id)).s === 404, 'mở NV mảng khác theo id → không thấy')
ok((await q(KN, 'POST', '/sx/thu-chi', { ngay: TH + '-10', loai: 'chi', hang_muc: 'chi-khac', quy_id: qRo.id, so_tien: 1000 })).s === 403, 'ghi thu chi vào quỹ mảng khác → 403')
const tc = await q(KN, 'POST', '/sx/thu-chi', { ngay: TH + '-10', loai: 'chi', hang_muc: 'chi-khac', quy_id: qNk.id, so_tien: 1000, mang: 'chung' })
ok(tc.s === 201 && tc.j.item.nganh_id === 'nhap-khau', 'người bị giới hạn mảng ghi “chung” → tự gán về mảng mình', tc.j)
ok((await q(KN, 'POST', '/sx/ung-tien', { nhan_vien_id: nA.id, so_tien: 100000 })).s === 404, 'lập ứng tiền cho NV mảng khác → không được')
// ---- phân bổ chi phí chung + chia lãi ----
ok((await q(KN, 'POST', '/sx/cau-hinh', { k: 'mang', v: { phanBo: { 'ro-da': 100 } } })).s === 403, 'chỉ chủ sửa tỷ lệ phân bổ / góp vốn')
ok((await a('POST', '/sx/cau-hinh', { k: 'mang', v: { phanBo: { 'ro-da': 70, 'nhap-khau': 30 }, gopVon: { 'ro-da': [{ ten: 'Chủ', pct: 60 }, { ten: 'Đối tác', pct: 40 }] } } })).s === 200, 'chủ đặt phân bổ 70/30 + góp vốn 60/40')
await a('POST', '/sx/thu-chi', { ngay: TH + '-12', loai: 'chi', hang_muc: 'chi-quan-ly', quy_id: qCh.id, so_tien: 10_000_000, mang: 'chung', noi_dung: 'Văn phòng (chung)' })
const k = (await a('GET', '/sx/kqkd?thang=' + TH)).j, by = Object.fromEntries((k.mang || []).map((r) => [r.id, r]))
ok(Math.abs(by.chung?.lntt || 0) <= 2 && by['ro-da'].cp_chung_pb > 0 && Math.abs(by['ro-da'].cp_chung_pb * 3 - by['nhap-khau'].cp_chung_pb * 7) <= 10, 'chi phí chung phân bổ 70/30 vào từng mảng', k.mang)
const cl = k.chia_lai?.find((c) => c.mang === 'ro-da'); ok(cl?.ds.length === 2 && cl.ds[1].so_tien === Math.round(cl.lnst * 0.4), 'báo cáo chia lãi Rọ đá theo vốn góp', k.chia_lai)
// ---- đối tác: chỉ báo cáo mảng Rọ đá ----
const kd = await q(DT, 'GET', '/sx/kqkd?thang=' + TH)
ok(kd.s === 200 && kd.j.mang.map((r) => r.id).join() === 'ro-da' && kd.j.cong_ty.lntt === by['ro-da'].lntt && kd.j.chia_lai.length === 1, 'đối tác: KQKD chỉ mảng Rọ đá + chia lãi', kd.j)
ok((await q(DT, 'GET', '/sx/so-quy')).s === 403 && (await q(DT, 'GET', '/sx/nk-lo?nganh=nhap-khau')).s === 403 && (await q(DT, 'GET', '/sx/luong-tam-tinh')).s === 403, 'đối tác không xem sổ quỹ / nhập khẩu / lương (403)')
const kn = (await q(KN, 'GET', '/sx/kqkd?thang=' + TH)).j; ok(kn.mang?.every((r) => r.id === 'nhap-khau') && !kn.chia_lai?.length, 'KT nhập khẩu: KQKD chỉ mảng mình, không có chia lãi Rọ đá', kn)
await a('POST', '/sx/cau-hinh', { k: 'mang', v: { phanBo: {}, gopVon: { 'ro-da': [{ ten: 'Chủ công ty', pct: 0 }, { ten: 'Đối tác', pct: 0 }] } } })   // trả về mặc định
