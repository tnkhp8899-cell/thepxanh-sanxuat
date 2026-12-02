// DUYỆT NHIỀU CẤP dùng chung (sx_duyet): đề nghị chi tiền, ứng lương, giảm giá trên đơn. Số cấp theo số tiền (Tham số › Duyệt nhiều cấp).
// Cấp i: chủ công ty, hoặc người có quyền duyệt ('d') ở mục tương ứng và vai trò thuộc danh sách cấp đó (trống = mọi vai trò có quyền duyệt).
// Người lập không tự duyệt phiếu của mình, mỗi người chỉ duyệt 1 cấp của 1 yêu cầu (trừ chủ). Duyệt đủ cấp → chạy việc kết thúc (ghi phiếu chi / mở ứng chờ chi / mở đơn). Mọi bước vào nhật ký.
import { coQuyen } from '../shared/quyen.js'
import { rid, one, all, str } from './db.js'
import { docCauHinh, gioVN } from './nhan-su.js'
import { nhatKy } from './audit.js'
import { ghiThuChi } from './thu-chi.js'
import { ganTheoChungTu } from './doi-tac.js'

export const DUYET_MAC_DINH = {
  'chi-tien': { bat: true, buoc: [{ tu: 20_000_000, vai_tro: [] }, { tu: 100_000_000, vai_tro: ['giam-doc'] }] },
  'ung-luong': { bat: true, buoc: [{ tu: 0, vai_tro: [] }, { tu: 5_000_000, vai_tro: ['giam-doc'] }] },
  'giam-gia': { bat: true, pct: 10, buoc: [{ tu: 0, vai_tro: ['giam-doc'] }] },
}
export const TEN_LOAI = { 'chi-tien': 'Đề nghị chi tiền', 'ung-luong': 'Ứng lương', 'giam-gia': 'Giảm giá trên đơn', 'xuat-vuot': 'Xuất kho vượt định mức' }
const MUC = { 'chi-tien': 'thu-chi', 'ung-luong': 'ung-tien', 'giam-gia': 'don-hang', 'xuat-vuot': 'kho-day' }

export async function cauHinhDuyet(env, tid) {
  const c = (await docCauHinh(env, tid))['tham-so']?.duyet || {}
  return Object.fromEntries(Object.entries(DUYET_MAC_DINH).map(([k, v]) => [k, { ...v, ...(c[k] || {}) }]))
}
/** Số cấp cần cho số tiền (0 = không cần duyệt). ung-luong luôn ≥ 1 cấp (giữ luồng cũ). */
export function soCap(cfg, loai, tien) {
  const c = cfg[loai]; if (!c) return 0
  if (!c.bat) return loai === 'ung-luong' ? 1 : 0
  const n = (c.buoc || []).filter((b) => Number(tien || 0) >= Number(b.tu || 0)).length
  return loai === 'ung-luong' ? Math.max(1, n) : n
}
/** Tạo yêu cầu duyệt. Trả { id, cap_can }. */
export async function taoYeuCau(env, ctx, { loai, bang, doi_tuong_id, so_tien, ly_do, du_lieu, nganh_id, cap_can }) {
  const cfg = await cauHinhDuyet(env, ctx.tid), can = cap_can ?? soCap(cfg, loai, so_tien), id = rid()
  await env.DB.prepare("INSERT INTO sx_duyet(id,tenant_id,loai,bang,doi_tuong_id,so_tien,ly_do,cap,cap_can,trang_thai,nguoi_tao,lich_su,du_lieu,nganh_id,updated_at) VALUES(?,?,?,?,?,?,?,0,?,'cho',?,'[]',?,?,?)")
    .bind(id, ctx.tid, loai, bang, doi_tuong_id || id, so_tien ?? null, str(ly_do, 300) || null, Math.max(1, can), ctx.me.id, du_lieu ? JSON.stringify(du_lieu) : null, nganh_id || null, ctx.now).run()
  await nhatKy(env, ctx, 'duyet', id, 'tao', null, { loai, bang, doi_tuong_id, so_tien, cap_can: can })
  return { id, cap_can: can }
}
/** Người xem có duyệt được bước kế tiếp của yêu cầu d không. */
export function duocDuyet(q, me, cfg, d) {
  if (d.trang_thai !== 'cho') return false
  if (q.chu) return true
  if (d.nguoi_tao === me.id) return false
  if (JSON.parse(d.lich_su || '[]').some((x) => x.user_id === me.id)) return false   // mỗi người chỉ duyệt 1 cấp của 1 yêu cầu
  if (!coQuyen(q, MUC[d.loai] || 'tong-quan', 'd')) return false
  const b = cfg[d.loai]?.buoc?.[d.cap]; const ds = b?.vai_tro || []
  return !ds.length || ds.includes(q.vai_tro?.ma)
}
const sqlPv = (pv) => (pv ? [` AND (nganh_id IS NULL OR nganh_id IN (${pv.map(() => '?').join(',')}))`, pv] : ['', []])

/** GET /sx/duyet?trang_thai=cho|xong|tat-ca&loai= */
export async function dsDuyet(env, ctx, q, tt, loai) {
  const cfg = await cauHinhDuyet(env, ctx.tid), [fp, ap] = sqlPv(ctx.pv)
  const w = tt === 'xong' ? " AND trang_thai<>'cho'" : tt === 'tat-ca' ? '' : " AND trang_thai='cho'"
  const rows = await all(env, `SELECT d.*, u.name AS ten_nguoi_tao FROM sx_duyet d LEFT JOIN users u ON u.id=d.nguoi_tao WHERE d.tenant_id=? AND d.deleted=0${w}${loai ? ' AND d.loai=?' : ''}${fp} ORDER BY d.updated_at DESC LIMIT 300`, ctx.tid, ...(loai ? [loai] : []), ...ap)
  const ten = Object.fromEntries((await all(env, 'SELECT id, name FROM users WHERE tenant_id=?', ctx.tid)).map((u) => [u.id, u.name]))
  return rows.filter((d) => coQuyen(q, MUC[d.loai] || 'tong-quan') || d.nguoi_tao === ctx.me.id).map((d) => {
    const ls = JSON.parse(d.lich_su || '[]').map((x) => ({ ...x, ten: ten[x.user_id] || '' }))
    return { ...d, du_lieu: d.du_lieu ? JSON.parse(d.du_lieu) : null, lich_su: ls, ten_loai: TEN_LOAI[d.loai] || d.loai, duoc_duyet: duocDuyet(q, ctx.me, cfg, d),
      cap_sau: d.trang_thai === 'cho' ? d.cap + 1 : null, vai_tro_cap_sau: cfg[d.loai]?.buoc?.[d.cap]?.vai_tro || [] }
  })
}
/** Việc khi duyệt đủ cấp / từ chối. */
async function ketThuc(env, ctx, d, kq, ghiChu) {
  if (d.loai === 'chi-tien' && kq === 'duyet') {
    const b = JSON.parse(d.du_lieu || '{}'), r = await ghiThuChi(env, { ...ctx, me: { id: d.nguoi_tao }, ng: b.mang || ctx.ng }, b)
    if (r.err) return r
    await env.DB.prepare('UPDATE sx_duyet SET doi_tuong_id=? WHERE id=?').bind(r.item.id, d.id).run()
    await env.DB.prepare("UPDATE sx_thu_chi SET duyet='duyet' WHERE id=?").bind(r.item.id).run()
    await nhatKy(env, ctx, 'thu-chi', r.item.id, 'tao', null, r.item); await ganTheoChungTu(env, ctx.tid, r.item)
  }
  if (d.loai === 'ung-luong') {
    const u = await one(env, 'SELECT * FROM sx_ung_tien WHERE tenant_id=? AND id=?', ctx.tid, d.doi_tuong_id)
    if (u && u.trang_thai === 'cho') {
      let th = u.thang_tru || u.ngay.slice(0, 7)
      const chot = async (t) => (await one(env, 'SELECT trang_thai FROM sx_ky_luong WHERE tenant_id=? AND thang=?', ctx.tid, t))?.trang_thai === 'chot'
      const sau = (t) => { const [y, m] = t.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}` }
      while (kq === 'duyet' && (await chot(th))) th = sau(th)
      await env.DB.prepare('UPDATE sx_ung_tien SET trang_thai=?, thang_tru=?, nguoi_duyet=?, duyet_at=?, ghi_chu_duyet=?, updated_at=? WHERE id=?').bind(kq === 'duyet' ? 'duyet' : 'tu-choi', th, ctx.me.id, ctx.now, ghiChu || null, ctx.now, u.id).run()
      await nhatKy(env, ctx, 'ung-tien', u.id, kq, u, await one(env, 'SELECT * FROM sx_ung_tien WHERE id=?', u.id))
    }
  }
  if (d.loai === 'giam-gia') {
    await env.DB.prepare('UPDATE sx_don_hang SET duyet=?, updated_at=? WHERE tenant_id=? AND id=?').bind(kq === 'duyet' ? 'duyet' : 'tu-choi', ctx.now, ctx.tid, d.doi_tuong_id).run()
  }
  return {}
}
/** Một bước duyệt / từ chối. */
export async function buocDuyet(env, ctx, q, id, kq, ghiChu) {
  const d = await one(env, 'SELECT * FROM sx_duyet WHERE tenant_id=? AND id=? AND deleted=0', ctx.tid, id); if (!d) return { err: 'Không tìm thấy yêu cầu duyệt', status: 404 }
  if (ctx.pv && d.nganh_id && !ctx.pv.includes(d.nganh_id)) return { err: 'Yêu cầu không thuộc hạng mục bạn quản lý', status: 403 }
  if (d.trang_thai !== 'cho') return { err: 'Yêu cầu đã xử lý xong', status: 409 }
  const cfg = await cauHinhDuyet(env, ctx.tid)
  if (!duocDuyet(q, ctx.me, cfg, d)) return { err: d.nguoi_tao === ctx.me.id ? 'Không tự duyệt phiếu của mình' : JSON.parse(d.lich_su || '[]').some((x) => x.user_id === ctx.me.id) ? 'Bạn đã duyệt một cấp của yêu cầu này – cấp sau cần người khác' : `Bạn không duyệt được cấp ${d.cap + 1}`, status: 403 }
  const capMoi = d.cap + 1, xong = kq === 'tu-choi' || capMoi >= d.cap_can, tt = kq === 'tu-choi' ? 'tu-choi' : xong ? 'duyet' : 'cho'
  if (xong) { const r = await ketThuc(env, ctx, d, kq, ghiChu); if (r.err) return r }
  await env.DB.prepare("UPDATE sx_duyet SET cap=?, trang_thai=?, lich_su=json_insert(COALESCE(lich_su,'[]'),'$[#]',json_object('cap',?,'user_id',?,'ket_qua',?,'at',?,'ghi_chu',?)), updated_at=? WHERE id=?")
    .bind(capMoi, tt, capMoi, ctx.me.id, kq, ctx.now, ghiChu || null, ctx.now, id).run()
  await nhatKy(env, ctx, 'duyet', id, kq, { cap: d.cap, trang_thai: d.trang_thai }, { cap: capMoi, trang_thai: tt, ghi_chu: ghiChu || null })
  return { item: await one(env, 'SELECT * FROM sx_duyet WHERE id=?', id), xong }
}
/** Đơn có dòng giá thấp hơn giá bán quá pct% → đơn chờ duyệt giảm giá (chủ lập thì bỏ qua). */
export async function kiemGiamGia(env, ctx, q, donId) {
  if (!donId) return
  const cfg = (await cauHinhDuyet(env, ctx.tid))['giam-gia']; if (!cfg.bat) return
  const don = await one(env, 'SELECT * FROM sx_don_hang WHERE tenant_id=? AND id=? AND deleted=0', ctx.tid, donId); if (!don) return
  const ds = await all(env, 'SELECT d.so_luong, d.don_gia, sp.gia_ban, sp.ma FROM sx_don_hang_dong d JOIN sx_san_pham sp ON sp.id=d.san_pham_id WHERE d.tenant_id=? AND d.don_id=? AND d.deleted=0', ctx.tid, donId)
  const pct = Number(cfg.pct ?? 10), giam = ds.filter((r) => r.gia_ban > 0 && r.don_gia != null && r.don_gia < r.gia_ban * (1 - pct / 100))
  const tien = Math.round(giam.reduce((s, r) => s + (r.gia_ban - r.don_gia) * r.so_luong, 0))
  const cho = await one(env, "SELECT id FROM sx_duyet WHERE tenant_id=? AND loai='giam-gia' AND doi_tuong_id=? AND trang_thai='cho' AND deleted=0", ctx.tid, donId)
  if (!giam.length || q.chu) {   // hết dòng giảm sâu (hoặc chủ tự lập) → bỏ yêu cầu đang chờ
    if (cho) await env.DB.prepare("UPDATE sx_duyet SET trang_thai='huy', updated_at=? WHERE id=?").bind(ctx.now, cho.id).run()
    if (don.duyet === 'cho' || (q.chu && don.duyet === 'tu-choi')) await env.DB.prepare('UPDATE sx_don_hang SET duyet=NULL WHERE id=?').bind(donId).run()
    return
  }
  const lyDo = `Đơn ${don.so}: ${giam.map((r) => `${r.ma} ${r.don_gia} < giá bán ${r.gia_ban}`).join('; ')} (giảm > ${pct}%)`.slice(0, 300)
  if (cho) await env.DB.prepare('UPDATE sx_duyet SET so_tien=?, ly_do=?, updated_at=? WHERE id=?').bind(tien, lyDo, ctx.now, cho.id).run()
  else await taoYeuCau(env, ctx, { loai: 'giam-gia', bang: 'don-hang', doi_tuong_id: donId, so_tien: tien, ly_do: lyDo, nganh_id: don.nganh_id })
  await env.DB.prepare("UPDATE sx_don_hang SET duyet='cho' WHERE id=?").bind(donId).run()
}
export const homNay = (now) => gioVN(now).ngay
