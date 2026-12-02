// ANDON + OEE (tầng xưởng, dùng bảng sẵn có): andon = sự cố báo từ xưởng (sx_andon); OEE theo máy = Sẵn sàng × Hiệu suất × Chất lượng
// từ báo sản lượng (sx_san_luong: may_id, gio_lam, sl_dat, sl_loi), năng suất chuẩn công đoạn (sx_cong_doan.nang_suat_gio) và thời gian dừng andon.
//   GET  /sx/andon[?mo=1&tu=&den=]    POST /sx/andon {may_id?, cong_doan_id?, lenh_id?, loai, ly_do?, dung_may?}    POST /sx/andon/<id>/xong {xu_ly?}
//   GET  /sx/oee?tu=&den=             theo máy + Pareto lý do dừng + Pareto lỗi QC
//   POST /sx/toi/andon (app NV)       nhân viên báo sự cố máy mình đang làm
import { rid, one, all, str } from './db.js'
import { nhatKy } from './audit.js'
import { docCauHinh } from './nhan-su.js'

export const LOAI_ANDON = { 'dung-may': 'Dừng máy', 'thieu-vat-tu': 'Thiếu vật tư', 'chat-luong': 'Chất lượng', 'an-toan': 'An toàn', khac: 'Khác' }
export const T_XSX = {
  andon: { t: 'sx_andon', ng: 1, ro: true, order: 'bat_dau DESC' },   // ghi qua POST /sx/andon (giờ bắt đầu = máy chủ)
}
const ngayOk = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
/** ms đầu ngày / cuối ngày theo giờ VN. */
const msVN = (d, cuoi) => Date.parse(d + 'T00:00:00+07:00') + (cuoi ? 864e5 : 0)

/** Mở 1 andon (chung cho quản lý + app NV). */
export async function moAndon(env, ctx, b, nguoi) {
  const { tid, now, ng } = ctx, loai = b.loai
  if (!LOAI_ANDON[loai]) return { err: 'Chọn loại sự cố' }
  const may = b.may_id ? await one(env, 'SELECT id, ma, ten, cong_doan_id, trang_thai, nganh_id FROM sx_may WHERE tenant_id=? AND id=? AND deleted=0', tid, String(b.may_id)) : null
  if (b.may_id && !may) return { err: 'Không tìm thấy máy', status: 404 }
  if (may && (await one(env, 'SELECT id FROM sx_andon WHERE tenant_id=? AND may_id=? AND loai=? AND ket_thuc IS NULL AND deleted=0', tid, may.id, loai))) return { err: `Máy ${may.ma} đã có báo “${LOAI_ANDON[loai]}” đang mở`, status: 409 }
  const lenh = b.lenh_id ? await one(env, 'SELECT id FROM sx_lenh WHERE tenant_id=? AND id=? AND deleted=0', tid, String(b.lenh_id)) : null
  const dung = b.dung_may == null ? (loai === 'dung-may' || loai === 'thieu-vat-tu' ? 1 : 0) : b.dung_may ? 1 : 0
  if (!may && dung) return { err: 'Báo dừng máy cần chọn máy' }
  const id = rid(), row = { nganh_id: may?.nganh_id || ng, may_id: may?.id || null, cong_doan_id: str(b.cong_doan_id, 80) || may?.cong_doan_id || null, lenh_id: lenh?.id || null, loai, ly_do: str(b.ly_do, 120) || null, dung_may: dung, bat_dau: now, nguoi_bao: nguoi, ghi_chu: str(b.ghi_chu, 300) || null }
  const k = Object.keys(row)
  await env.DB.prepare(`INSERT INTO sx_andon(id,tenant_id,${k.join(',')},updated_at) VALUES(?,?,${k.map(() => '?').join(',')},?)`).bind(id, tid, ...k.map((x) => row[x]), now).run()
  if (may && dung && may.trang_thai !== 'hong' && may.trang_thai !== 'bao-tri') await env.DB.prepare("UPDATE sx_may SET trang_thai='dung', updated_at=? WHERE id=?").bind(now, may.id).run()
  await nhatKy(env, ctx, 'andon', id, 'tao', null, row)
  return { item: await one(env, 'SELECT * FROM sx_andon WHERE id=?', id) }
}
async function dsAndon(env, ctx, { mo, tu, den, pv }) {
  const w = ['a.tenant_id=?', 'a.deleted=0'], a = [ctx.tid]
  if (mo) w.push('a.ket_thuc IS NULL'); else { if (ngayOk(tu)) { w.push('a.bat_dau>=?'); a.push(msVN(tu)) } if (ngayOk(den)) { w.push('a.bat_dau<?'); a.push(msVN(den, 1)) } }
  if (pv) { w.push(`a.nganh_id IN (${pv.map(() => '?').join(',')})`); a.push(...pv) }
  return all(env, `SELECT a.*, m.ma AS may_ma, m.ten AS may_ten, cd.ten AS cong_doan, l.so AS lenh_so, u.name AS nguoi_bao_ten, u2.name AS nguoi_xu_ly_ten FROM sx_andon a LEFT JOIN sx_may m ON m.id=a.may_id LEFT JOIN sx_cong_doan cd ON cd.id=a.cong_doan_id LEFT JOIN sx_lenh l ON l.id=a.lenh_id LEFT JOIN users u ON u.id=a.nguoi_bao LEFT JOIN users u2 ON u2.id=a.nguoi_xu_ly WHERE ${w.join(' AND ')} ORDER BY a.ket_thuc IS NOT NULL, a.bat_dau DESC LIMIT 1000`, ...a)
}
/** Andon đang mở (thẻ đỏ, chuông). */
export async function andonMo(env, ctx) {
  const pv = ctx.pv, [c, a] = pv ? [` AND a.nganh_id IN (${pv.map(() => '?').join(',')})`, pv] : ['', []]
  return all(env, `SELECT a.id, a.loai, a.ly_do, a.bat_dau, m.ma AS may_ma FROM sx_andon a LEFT JOIN sx_may m ON m.id=a.may_id WHERE a.tenant_id=? AND a.deleted=0 AND a.ket_thuc IS NULL${c} ORDER BY a.bat_dau`, ctx.tid, ...a)
}
/** OEE theo máy trong khoảng ngày. KH (giờ) = Σ giờ làm đã báo; chưa báo giờ → số ngày có sản lượng × giờ công ca. */
export async function oee(env, ctx, tu, den) {
  if (!ngayOk(tu) || !ngayOk(den) || tu > den) return { err: 'Chọn từ ngày / đến ngày' }
  const { tid, pv } = ctx, [c, a] = pv ? [` AND s.nganh_id IN (${pv.map(() => '?').join(',')})`, pv] : ['', []], [ca, aa] = pv ? [` AND a.nganh_id IN (${pv.map(() => '?').join(',')})`, pv] : ['', []]
  const gioCa = Number((await docCauHinh(env, tid)).ca?.gio_cong) || 8, t0 = msVN(tu), t1 = Math.min(msVN(den, 1), ctx.now)
  const may = await all(env, "SELECT m.id, m.ma, m.ten, m.cong_doan_id, cd.ten AS cong_doan, cd.nang_suat_gio, cd.don_vi FROM sx_may m LEFT JOIN sx_cong_doan cd ON cd.id=m.cong_doan_id WHERE m.tenant_id=? AND m.deleted=0 AND COALESCE(m.trang_thai,'')<>'thanh-ly' ORDER BY m.ma", tid)
  const sl = await all(env, `SELECT s.may_id, COUNT(DISTINCT s.ngay) AS so_ngay, SUM(COALESCE(s.gio_lam,0)) AS gio, SUM(COALESCE(s.sl_dat,0)) AS dat, SUM(COALESCE(s.sl_loi,0)) AS loi, SUM(CASE WHEN cd.nang_suat_gio>0 THEN (COALESCE(s.sl_dat,0)+COALESCE(s.sl_loi,0))/cd.nang_suat_gio END) AS gio_chuan FROM sx_san_luong s LEFT JOIN sx_cong_doan cd ON cd.id=COALESCE(s.cong_doan_id, (SELECT cong_doan_id FROM sx_may WHERE id=s.may_id)) WHERE s.tenant_id=? AND s.deleted=0 AND s.may_id IS NOT NULL AND s.ngay BETWEEN ? AND ?${c} GROUP BY s.may_id`, tid, tu, den, ...a)
  const dung = await all(env, `SELECT a.may_id, a.loai, COALESCE(a.ly_do, '') AS ly_do, SUM((MIN(COALESCE(a.ket_thuc, ?), ?) - MAX(a.bat_dau, ?)) / 3600000.0) AS gio, COUNT(*) AS lan FROM sx_andon a WHERE a.tenant_id=? AND a.deleted=0 AND a.dung_may=1 AND a.may_id IS NOT NULL AND a.bat_dau<? AND COALESCE(a.ket_thuc, ?)>?${ca} GROUP BY a.may_id, a.loai, COALESCE(a.ly_do, '')`, t1, t1, t0, tid, t1, t1, t0, ...aa)
  const bySl = Object.fromEntries(sl.map((r) => [r.may_id, r])), out = []
  for (const m of may) {
    const s = bySl[m.id], d = dung.filter((x) => x.may_id === m.id), gioDung = d.reduce((x, y) => x + Math.max(0, y.gio || 0), 0)
    if (!s && !gioDung) continue
    const kh = s?.gio > 0 ? s.gio + gioDung : Math.max((s?.so_ngay || 0) * gioCa, gioDung), chay = Math.max(0, kh - gioDung), tong = (s?.dat || 0) + (s?.loi || 0)
    const A = kh > 0 ? chay / kh : null, P = chay > 0 && s?.gio_chuan > 0 ? Math.min(1.5, s.gio_chuan / chay) : null, Q = tong > 0 ? (s.dat || 0) / tong : null
    out.push({ may_id: m.id, ma: m.ma, ten: m.ten, cong_doan: m.cong_doan, nang_suat_gio: m.nang_suat_gio, don_vi: m.don_vi, gio_kh: +kh.toFixed(2), gio_dung: +gioDung.toFixed(2), gio_chay: +chay.toFixed(2), sl_dat: s?.dat || 0, sl_loi: s?.loi || 0, lan_dung: d.reduce((x, y) => x + y.lan, 0),
      A, P, Q, oee: A != null && P != null && Q != null ? A * P * Q : null, thieu: [!(s?.gio > 0) && 'giờ làm (ước theo ca)', !(m.nang_suat_gio > 0) && 'năng suất chuẩn công đoạn'].filter(Boolean) })
  }
  const pd = {}; for (const x of dung) { const k = `${x.loai}|${x.ly_do}`, o = (pd[k] ||= { loai: x.loai, ly_do: x.ly_do || LOAI_ANDON[x.loai], gio: 0, lan: 0 }); o.gio += Math.max(0, x.gio || 0); o.lan += x.lan }
  const [cq, aq] = pv ? [` AND nganh_id IN (${pv.map(() => '?').join(',')})`, pv] : ['', []]
  const loi = await all(env, `SELECT COALESCE(NULLIF(loai_loi,''),'(chưa phân loại)') AS loai_loi, SUM(COALESCE(sl_loi,0)) AS sl_loi, SUM(COALESCE(sl_kiem,0)) AS sl_kiem, COUNT(*) AS lan FROM sx_qc WHERE tenant_id=? AND deleted=0 AND ngay BETWEEN ? AND ?${cq} GROUP BY 1 ORDER BY 2 DESC LIMIT 20`, tid, tu, den, ...aq)
  const tg = out.reduce((s, r) => ({ kh: s.kh + r.gio_kh, chay: s.chay + r.gio_chay, dat: s.dat + r.sl_dat, loi: s.loi + r.sl_loi }), { kh: 0, chay: 0, dat: 0, loi: 0 }), coOee = out.filter((r) => r.oee != null)
  return { tu, den, gio_ca: gioCa, items: out, tong: { A: tg.kh ? tg.chay / tg.kh : null, Q: tg.dat + tg.loi ? tg.dat / (tg.dat + tg.loi) : null, oee: coOee.length ? coOee.reduce((s, r) => s + r.oee * r.gio_kh, 0) / coOee.reduce((s, r) => s + r.gio_kh, 0) : null },
    pareto_dung: Object.values(pd).map((x) => ({ ...x, gio: +x.gio.toFixed(2) })).sort((x, y) => y.gio - x.gio), pareto_loi: loi }
}
export async function xuongRoute(req, env, ctx, m, name, id, act, body, url, J, E) {
  if (!['andon', 'oee'].includes(name)) return null
  const { tid, me, now, pv } = ctx
  if (name === 'oee') { if (m !== 'GET') return E(req, 'Không hỗ trợ', 405); const r = await oee(env, ctx, url.searchParams.get('tu') || '', url.searchParams.get('den') || ''); return r.err ? E(req, r.err) : J(req, r) }
  if (m === 'GET' && !id) return J(req, { items: await dsAndon(env, ctx, { mo: url.searchParams.get('mo') === '1', tu: url.searchParams.get('tu'), den: url.searchParams.get('den'), pv }), loai: LOAI_ANDON })
  if (m === 'POST' && !id) { const r = await moAndon(env, ctx, body, me.id); return r.err ? E(req, r.err, r.status || 400) : J(req, r, 201) }
  if (!id) return E(req, 'Không hỗ trợ', 405)
  const cu = await one(env, `SELECT * FROM sx_andon WHERE tenant_id=? AND id=? AND deleted=0${pv ? ` AND nganh_id IN (${pv.map(() => '?').join(',')})` : ''}`, tid, id, ...(pv || [])); if (!cu) return E(req, 'Không tìm thấy', 404)
  if (m === 'POST' && act === 'xong') {
    if (cu.ket_thuc) return E(req, 'Sự cố đã đóng', 409)
    await env.DB.prepare('UPDATE sx_andon SET ket_thuc=?, nguoi_xu_ly=?, xu_ly=?, ly_do=COALESCE(?, ly_do), updated_at=? WHERE id=?').bind(now, me.id, str(body.xu_ly, 300) || null, str(body.ly_do, 120) || null, now, id).run()
    if (cu.may_id && cu.dung_may && !(await one(env, 'SELECT 1 FROM sx_andon WHERE tenant_id=? AND may_id=? AND dung_may=1 AND ket_thuc IS NULL AND deleted=0', tid, cu.may_id)))
      await env.DB.prepare("UPDATE sx_may SET trang_thai='chay', updated_at=? WHERE id=? AND trang_thai='dung'").bind(now, cu.may_id).run()
    const item = await one(env, 'SELECT * FROM sx_andon WHERE id=?', id); await nhatKy(env, ctx, 'andon', id, 'xong', cu, item)
    return J(req, { item, phut: Math.round((now - cu.bat_dau) / 60000) })
  }
  if (m === 'PATCH') {   // sửa lý do / ghi chú / giờ (quản lý chỉnh khi báo nhầm)
    const v = { ly_do: 'ly_do' in body ? str(body.ly_do, 120) || null : cu.ly_do, ghi_chu: 'ghi_chu' in body ? str(body.ghi_chu, 300) || null : cu.ghi_chu, xu_ly: 'xu_ly' in body ? str(body.xu_ly, 300) || null : cu.xu_ly, dung_may: 'dung_may' in body ? (body.dung_may ? 1 : 0) : cu.dung_may,
      bat_dau: Number.isFinite(+body.bat_dau) && +body.bat_dau > 0 ? Math.min(+body.bat_dau, now) : cu.bat_dau, ket_thuc: 'ket_thuc' in body ? (body.ket_thuc == null ? cu.ket_thuc : Math.min(+body.ket_thuc, now)) : cu.ket_thuc }
    if (v.ket_thuc != null && v.ket_thuc < v.bat_dau) return E(req, 'Giờ kết thúc trước giờ bắt đầu')
    await env.DB.prepare('UPDATE sx_andon SET ly_do=?, ghi_chu=?, xu_ly=?, dung_may=?, bat_dau=?, ket_thuc=?, updated_at=? WHERE id=?').bind(v.ly_do, v.ghi_chu, v.xu_ly, v.dung_may, v.bat_dau, v.ket_thuc, now, id).run()
    await nhatKy(env, ctx, 'andon', id, 'sua', cu, v); return J(req, { item: await one(env, 'SELECT * FROM sx_andon WHERE id=?', id) })
  }
  if (m === 'DELETE') { await env.DB.prepare('UPDATE sx_andon SET deleted=1, updated_at=? WHERE id=?').bind(now, id).run(); await nhatKy(env, ctx, 'andon', id, 'xoa', cu, null); return J(req, { ok: true }) }
  return E(req, 'Không hỗ trợ', 405)
}
