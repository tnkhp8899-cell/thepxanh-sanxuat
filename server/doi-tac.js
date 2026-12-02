// KHÁCH / NHÀ CUNG CẤP CHUNG CÔNG TY, GẮN NHIỀU HẠNG MỤC (sx_doi_tac_hm). Tự gắn khi có đơn / phiếu / thu chi của hạng mục; gắn tay được.
// Người bị giới hạn hạng mục (sale của 1 hạng mục) chỉ thấy khách/NCC đã gắn hạng mục mình; chủ & kế toán (pv = null) thấy hết.
import { all } from './db.js'
import { congNoDong } from './thu-chi.js'

export const LOAI_DT = { khach: 'khach', ncc: 'ncc' }
const dsQ = (a) => a.map(() => '?').join(',')

/** Gắn (bỏ qua nếu đã có). */
export async function ganDoiTac(env, tid, loai, id, nganh, nguon = 'tu-dong') {
  if (!id || !nganh) return
  await env.DB.prepare('INSERT OR IGNORE INTO sx_doi_tac_hm(tenant_id,loai,doi_tac_id,nganh_id,nguon,at) VALUES(?,?,?,?,?,?)').bind(tid, loai, id, nganh, nguon, Date.now()).run()
}
/** Tự gắn theo chứng từ vừa ghi (đơn, phiếu kho, sổ gia công, thu chi). */
export async function ganTheoChungTu(env, tid, item) {
  if (!item) return
  const ng = item.nganh_id
  if (item.khach_id) await ganDoiTac(env, tid, 'khach', item.khach_id, ng)
  if (item.ncc_id) await ganDoiTac(env, tid, 'ncc', item.ncc_id, ng)
}
/** Gắn tay: thay danh sách gắn tay (gắn tự động theo chứng từ giữ nguyên). `chiTrong` = phạm vi người sửa (null = tất cả). */
export async function datHangMuc(env, tid, loai, id, ds, chiTrong) {
  const moi = [...new Set((Array.isArray(ds) ? ds : []).map(String))].filter((x) => !chiTrong || chiTrong.includes(x))
  const xoa = chiTrong ? ` AND nganh_id IN (${dsQ(chiTrong)})` : ''
  await env.DB.prepare(`DELETE FROM sx_doi_tac_hm WHERE tenant_id=? AND loai=? AND doi_tac_id=? AND nguon='tay'${xoa}`).bind(tid, loai, id, ...(chiTrong || [])).run()
  for (const n of moi) await ganDoiTac(env, tid, loai, id, n, 'tay')
}
/** Điều kiện SQL lọc theo phạm vi / bộ lọc hạng mục. */
export function sqlDoiTac(t, loai, ds) {
  if (!ds || !ds.length) return ['', []]
  return [` AND ${t}.id IN (SELECT doi_tac_id FROM sx_doi_tac_hm WHERE tenant_id=${t}.tenant_id AND loai=? AND nganh_id IN (${dsQ(ds)}))`, [loai, ...ds]]
}
/** Thêm hang_muc: [...] vào từng dòng. */
export async function kemHangMuc(env, tid, loai, items) {
  if (!items.length) return items
  const m = {}
  for (const r of await all(env, 'SELECT doi_tac_id AS d, nganh_id AS n FROM sx_doi_tac_hm WHERE tenant_id=? AND loai=?', tid, loai)) (m[r.d] ||= []).push(r.n)
  return items.map((r) => ({ ...r, hang_muc: m[r.id] || [] }))
}
/** Bảng doanh số / mua và công nợ từng khách (NCC) theo hạng mục. tu/den lọc phát sinh kỳ; công nợ = luỹ kế đến `den`. */
export async function doiTacTheoHm(env, ctx, loai, tu, den, pv, loc) {
  const tid = ctx.tid
  const dong = (await congNoDong(env, tid, loai, null, pv)).filter((r) => (!den || r.ngay <= den) && (!loc || r.ng === loc))
  const g = {}
  for (const r of dong) {
    const k = r.x + '|' + (r.ng || '')
    const o = (g[k] ||= { doi_tac_id: r.x, nganh_id: r.ng || null, phat_sinh_ky: 0, tra_ky: 0, no: 0 })
    const trongKy = !tu || r.ngay >= tu
    if (r.kieu === 'ps') { o.no += r.so_tien; if (trongKy) o.phat_sinh_ky += r.so_tien } else { o.no -= r.so_tien; if (trongKy) o.tra_ky += r.so_tien }
  }
  const bang = loai === 'khach' ? 'sx_khach' : 'sx_ncc', ten = {}
  for (const r of await all(env, `SELECT id, ma, ten FROM ${bang} WHERE tenant_id=?`, tid)) ten[r.id] = r
  const items = Object.values(g).map((o) => ({ ...o, id: o.doi_tac_id + '|' + (o.nganh_id || ''), ma: ten[o.doi_tac_id]?.ma, ten: ten[o.doi_tac_id]?.ten }))
    .sort((a, b) => b.no - a.no || b.phat_sinh_ky - a.phat_sinh_ky)
  const tong = items.reduce((s, r) => ({ phat_sinh_ky: s.phat_sinh_ky + r.phat_sinh_ky, tra_ky: s.tra_ky + r.tra_ky, no: s.no + r.no }), { phat_sinh_ky: 0, tra_ky: 0, no: 0 })
  return { items, tong, so_doi_tac: new Set(items.map((r) => r.doi_tac_id)).size }
}
