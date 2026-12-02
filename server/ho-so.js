// HỒ SƠ PHÁP LÝ & AN TOÀN (tầng chung). Module chỉ giữ: PCCC, giấy tờ công ty, môi trường (sx_ho_so, nhóm cấu hình được).
// Phần khác gắn vào module sẵn có (không trùng): kiểm định → máy (sx_may), nối đất → xưởng, HĐLĐ/BHXH/khám SK/huấn luyện → hồ sơ NV,
// BHLĐ + tai nạn → Nhân sự (sx_bhld, sx_tai_nan), điện kWh → chi phí tháng. Trang "Hạn sắp đến" = gom hạn của MỌI nguồn (chỉ đọc).
// File đính kèm dùng chung: sx_tep (GET/POST/DELETE /sx/tep?bang=&id=), file trên VPS qua /api/media (ảnh / PDF).
import { coQuyen } from '../shared/quyen.js'
import { rid, one, all, str } from './db.js'
import { nhatKy } from './audit.js'
import { gioVN } from './nhan-su.js'
import { sqlNvMang } from './quyen.js'
import { sqlQuaNv } from './pham-vi.js'

const QL = ['owner', 'manager', 'accountant']
export const T_HS = {
  'ho-so-nhom': { t: 'sx_ho_so_nhom', req: ['ten', 'loai'], w: QL, cols: { ten: 's', loai: 's', thu_tu: 'i' }, enums: { loai: ['pccc', 'giay-to', 'moi-truong'] }, order: 'loai, thu_tu, ten' },
  'ho-so': { t: 'sx_ho_so', req: ['nhom_id', 'ten'], w: QL, cols: { nhom_id: 's', ten: 's', so_hieu: 's', co_quan: 's', ngay_cap: 'd', ngay_het_han: 'd', nhac_truoc: 'i', nhan_vien_id: 's', so_luong: 'n', vi_tri: 's', ghi_chu: 's' }, order: 'ngay_het_han IS NULL, ngay_het_han, ten' },
  bhld: { t: 'sx_bhld', req: ['nhan_vien_id', 'ngay', 'vat_tu'], w: QL, cols: { nhan_vien_id: 's', ngay: 'd', vat_tu: 's', so_luong: 'n', han_thay: 'd', ghi_chu: 's' }, order: 'ngay DESC' },
  'tai-nan': { t: 'sx_tai_nan', req: ['nhan_vien_id', 'ngay', 'mo_ta'], w: QL, cols: { nhan_vien_id: 's', ngay: 'd', noi_xay_ra: 's', mo_ta: 's', muc_do: 's', so_ngay_nghi: 'n', xu_ly: 's', chi_phi: 'i' }, enums: { muc_do: ['nhe', 'nang', 'chet'] }, order: 'ngay DESC' },
}
/** Nhóm mặc định (tạo 1 lần cho mỗi công ty khi mở module; chủ sửa / thêm được). */
const NHOM_MAU = [
  ['pccc', 'Phương án PCCC'], ['pccc', 'Đội PCCC cơ sở'], ['pccc', 'Bình chữa cháy & thiết bị'], ['pccc', 'Diễn tập PCCC'], ['pccc', 'Nghiệm thu / kiểm tra PCCC'],
  ['giay-to', 'Đăng ký kinh doanh'], ['giay-to', 'Giấy phép, chứng nhận'], ['giay-to', 'Hợp đồng thuê, đất đai, xây dựng'], ['giay-to', 'Bảo hiểm tài sản / cháy nổ'],
  ['moi-truong', 'Hồ sơ môi trường (ĐTM / giấy phép MT)'], ['moi-truong', 'Quan trắc môi trường'], ['moi-truong', 'Hợp đồng thu gom chất thải'],
]
export async function taoNhomMau(env, tid) {
  if ((await one(env, 'SELECT COUNT(*) AS n FROM sx_ho_so_nhom WHERE tenant_id=?', tid)).n) return
  let i = 0; for (const [loai, ten] of NHOM_MAU) await env.DB.prepare('INSERT INTO sx_ho_so_nhom(id,tenant_id,ten,loai,thu_tu,updated_at) VALUES(?,?,?,?,?,?)').bind(rid(), tid, ten, loai, i++, Date.now()).run()
}
/** Bảng có file đính kèm → mục quyền (xem: x, tải lên / xoá: s). */
export const TEP_MUC = { 'ho-so': 'ho-so', may: 'may-moc', 'nhan-vien': 'nhan-vien', 'tai-nan': 'nhan-vien', xuong: 'cai-dat-ns', 'don-hang': 'don-hang', khach: 'khach-hang', ncc: 'ncc', 'hoa-don': 'thue', 'bao-gia': 'don-hang' }
const ngayCon = (han, hom) => Math.round((Date.parse(han) - Date.parse(hom)) / 864e5)

/** Mọi hạn (quá hạn + sắp đến trong số ngày nhắc) người xem có quyền thấy. tatCa = cả hạn còn xa. */
export async function hetHan(env, ctx, q, tatCa = false) {
  const { tid, pv } = ctx, hom = gioVN(ctx.now).ngay, out = []
  const add = (o) => { if (!o.han) return; const con = ngayCon(o.han, hom), nhac = o.nhac ?? 30; if (!tatCa && con > nhac) return; out.push({ ...o, con, muc: con < 0 ? 'qua-han' : con <= nhac ? 'sap-het' : 'con-han' }) }
  if (coQuyen(q, 'ho-so')) for (const r of await all(env, 'SELECT h.id, h.ten, h.so_hieu, h.ngay_het_han, h.nhac_truoc, h.so_luong, n.ten AS nhom, n.loai, nv.ten AS phu_trach FROM sx_ho_so h JOIN sx_ho_so_nhom n ON n.id=h.nhom_id LEFT JOIN sx_nhan_vien nv ON nv.id=h.nhan_vien_id WHERE h.tenant_id=? AND h.deleted=0 AND h.ngay_het_han IS NOT NULL', tid))
    add({ nguon: r.loai, nhom: r.nhom, ten: r.ten + (r.so_hieu ? ` (${r.so_hieu})` : ''), phu_trach: r.phu_trach, han: r.ngay_het_han, nhac: r.nhac_truoc ?? 30, id: r.id, to: `/owner/ho-so-pl/${r.loai}` })
  if (coQuyen(q, 'may-moc')) for (const r of await all(env, `SELECT id, ma, ten, kiem_dinh_han FROM sx_may WHERE tenant_id=? AND deleted=0 AND kiem_dinh_han IS NOT NULL${pv ? ` AND nganh_id IN (${pv.map(() => '?').join(',')})` : ''}`, tid, ...(pv || [])))
    add({ nguon: 'may', nhom: 'Kiểm định thiết bị', ten: `${r.ma} – ${r.ten}`, han: r.kiem_dinh_han, id: r.id, to: '/owner/may-moc' })
  if (coQuyen(q, 'cai-dat-ns')) for (const r of await all(env, 'SELECT id, ten, noi_dat_han FROM sx_xuong WHERE tenant_id=? AND deleted=0 AND noi_dat_han IS NOT NULL', tid))
    add({ nguon: 'xuong', nhom: 'Đo nối đất / chống sét', ten: r.ten, han: r.noi_dat_han, id: r.id, to: '/owner/cai-dat-ns' })
  if (coQuyen(q, 'nhan-vien')) {
    const [c, a] = pv ? sqlNvMang(pv, 'n') : ['1=1', []]
    for (const r of await all(env, `SELECT n.id, n.ma, n.ten, n.hd_den, n.kham_sk_han, n.at_han FROM sx_nhan_vien n WHERE n.tenant_id=? AND n.deleted=0 AND n.active=1 AND ${c}`, tid, ...a)) {
      const ten = `${r.ma} – ${r.ten}`
      add({ nguon: 'nhan-vien', nhom: 'Hợp đồng lao động', ten, han: r.hd_den, id: r.id, to: '/owner/nhan-vien' })
      add({ nguon: 'nhan-vien', nhom: 'Khám sức khoẻ', ten, han: r.kham_sk_han, id: r.id, to: '/owner/nhan-vien' })
      add({ nguon: 'nhan-vien', nhom: 'Huấn luyện / thẻ an toàn', ten, han: r.at_han, id: r.id, to: '/owner/nhan-vien' })
    }
    const [fq, fa] = sqlQuaNv(pv, 'b.nhan_vien_id')
    for (const r of await all(env, `SELECT b.id, b.vat_tu, b.han_thay, n.ten FROM sx_bhld b JOIN sx_nhan_vien n ON n.id=b.nhan_vien_id WHERE b.tenant_id=? AND b.deleted=0 AND b.han_thay IS NOT NULL AND n.active=1${fq}`, tid, ...fa))
      add({ nguon: 'bhld', nhom: 'Thay BHLĐ', ten: `${r.vat_tu} – ${r.ten}`, han: r.han_thay, nhac: 7, id: r.id, to: '/owner/an-toan/bhld' })
  }
  return out.sort((x, y) => x.con - y.con)
}
/** Báo tăng / giảm BHXH: NV đóng BHXH chưa có số sổ (báo tăng); NV nghỉ trong 30 ngày còn số sổ (báo giảm). */
export async function bhxhBao(env, ctx, q) {
  if (!coQuyen(q, 'nhan-vien')) return { tang: [], giam: [] }
  const { tid, pv } = ctx, hom = gioVN(ctx.now).ngay, tu = new Date(Date.parse(hom) - 30 * 864e5).toISOString().slice(0, 10), [c, a] = pv ? sqlNvMang(pv, 'n') : ['1=1', []]
  const tang = await all(env, `SELECT n.id, n.ma, n.ten, n.ngay_vao FROM sx_nhan_vien n WHERE n.tenant_id=? AND n.deleted=0 AND n.active=1 AND n.dong_bhxh=1 AND (n.so_bhxh IS NULL OR n.so_bhxh='') AND ${c} ORDER BY n.ma`, tid, ...a)
  const giam = await all(env, `SELECT n.id, n.ma, n.ten, n.ngay_nghi, n.so_bhxh FROM sx_nhan_vien n WHERE n.tenant_id=? AND n.deleted=0 AND n.active=0 AND n.so_bhxh IS NOT NULL AND n.so_bhxh<>'' AND n.ngay_nghi>=? AND ${c} ORDER BY n.ngay_nghi DESC`, tid, tu, ...a)
  return { tang, giam }
}
/** 4 thẻ trang Hồ sơ pháp lý (mục lớn + trang con). */
export async function theHoSo(env, ctx, q) {
  const ds = await hetHan(env, ctx, q), qua = ds.filter((d) => d.muc === 'qua-han'), sap = ds.filter((d) => d.muc === 'sap-het'), out = []
  out.push({ k: 'qua-han', nhan: 'Đã quá hạn', so: qua.length, phu: qua[0] ? `${qua[0].nhom}: ${qua[0].ten}` : 'Không có', mau: qua.length ? 'do' : 'xanh', icon: qua.length ? 'do' : 'ok', canh: qua.length ? `${qua.length} hồ sơ / giấy tờ quá hạn` : undefined, to: '/owner/ho-so-pl/het-han' })
  out.push({ k: 'sap-het', nhan: 'Sắp hết hạn (≤ 30 ngày)', so: sap.length, phu: sap[0] ? `${sap[0].ten} · còn ${sap[0].con} ngày` : 'Không có', mau: sap.length ? 'vang' : 'xanh', icon: sap.length ? 'cam' : 'ok', canh: sap.length ? `${sap.length} hạn sắp đến` : undefined, to: '/owner/ho-so-pl/het-han' })
  if (coQuyen(q, 'ho-so')) {
    const r = await one(env, "SELECT COUNT(*) AS n, SUM(n.loai='pccc') AS pccc, SUM(CASE WHEN n.loai='pccc' THEN COALESCE(h.so_luong,0) END) AS binh FROM sx_ho_so h JOIN sx_ho_so_nhom n ON n.id=h.nhom_id WHERE h.tenant_id=? AND h.deleted=0", ctx.tid)
    out.push({ k: 'ho-so', nhan: 'Hồ sơ đang lưu', so: r?.n || 0, phu: `${r?.pccc || 0} PCCC · ${Math.round(r?.binh || 0)} bình/thiết bị`, icon: 'lam', mau: 'xam', to: '/owner/ho-so-pl/pccc' })
  }
  const b = await bhxhBao(env, ctx, q)
  if (coQuyen(q, 'nhan-vien')) out.push({ k: 'bhxh', nhan: 'BHXH cần báo tăng / giảm', so: `${b.tang.length} / ${b.giam.length}`, phu: b.tang[0] ? `Tăng: ${b.tang[0].ten}` : b.giam[0] ? `Giảm: ${b.giam[0].ten}` : 'Không có', mau: b.tang.length + b.giam.length ? 'vang' : 'xanh', icon: 'nguoi', canh: b.tang.length + b.giam.length ? `${b.tang.length} báo tăng, ${b.giam.length} báo giảm BHXH` : undefined, to: '/owner/ho-so-pl/het-han' })
  return out
}
/** /sx/het-han, /sx/bhxh-bao, /sx/tep. */
export async function hoSoPlRoute(req, env, ctx, q, m, name, id, body, url, J, E) {
  const { tid, me, now } = ctx
  if (name === 'het-han' && m === 'GET') return J(req, { items: await hetHan(env, ctx, q, url.searchParams.get('tat_ca') === '1'), bhxh: await bhxhBao(env, ctx, q) })
  if (name === 'ho-so-nhom' && m === 'GET') await taoNhomMau(env, tid)   // rồi để CRUD chung trả danh sách
  if (name !== 'tep') return null
  const bang = String((m === 'POST' ? body.bang : url.searchParams.get('bang')) || ''), muc = TEP_MUC[bang]
  if (m === 'DELETE' && id) {
    const r = await one(env, 'SELECT * FROM sx_tep WHERE tenant_id=? AND id=? AND deleted=0', tid, id); if (!r) return E(req, 'Không tìm thấy', 404)
    if (!coQuyen(q, TEP_MUC[r.bang], 's')) return E(req, 'Bạn không có quyền xoá file này', 403)
    await env.DB.prepare('UPDATE sx_tep SET deleted=1, updated_at=? WHERE id=?').bind(now, id).run(); await nhatKy(env, ctx, 'tep', id, 'xoa', r, null); return J(req, { ok: true })
  }
  if (!muc) return E(req, 'Bảng không hỗ trợ đính kèm')
  if (m === 'GET') {
    if (!coQuyen(q, muc)) return E(req, 'Bạn không có quyền xem', 403)
    return J(req, { items: await all(env, 'SELECT t.id, t.ten, t.media_id, t.mime, t.kich_thuoc, t.at, u.name AS nguoi FROM sx_tep t LEFT JOIN users u ON u.id=t.nguoi_tai WHERE t.tenant_id=? AND t.bang=? AND t.ban_ghi_id=? AND t.deleted=0 ORDER BY t.at DESC', tid, bang, String(url.searchParams.get('id') || '')) })
  }
  if (m === 'POST') {
    if (!coQuyen(q, muc, 's') && !coQuyen(q, muc, 't')) return E(req, 'Bạn không có quyền tải file lên', 403)
    const mid = String(body.media_id || ''), bg = str(body.ban_ghi_id, 80)
    if (!/^[A-Za-z0-9_-]{4,80}$/.test(mid) || !bg) return E(req, 'Thiếu file hoặc bản ghi')
    if (!(await one(env, 'SELECT 1 FROM media WHERE id=? AND tenant_id=?', `${tid}/${mid}`, tid))) return E(req, 'File chưa tải lên máy chủ', 409)
    const nid = rid()
    await env.DB.prepare('INSERT INTO sx_tep(id,tenant_id,bang,ban_ghi_id,ten,media_id,mime,kich_thuoc,nguoi_tai,at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(nid, tid, bang, bg, str(body.ten, 160) || 'tep', mid, str(body.mime, 60), Math.round(Number(body.kich_thuoc) || 0), me.id, now, now).run()
    await nhatKy(env, ctx, 'tep', nid, 'tao', null, { bang, ban_ghi_id: bg, ten: body.ten })
    return J(req, { item: await one(env, 'SELECT * FROM sx_tep WHERE id=?', nid) }, 201)
  }
  return E(req, 'Không hỗ trợ', 405)
}
