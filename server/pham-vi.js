// Phạm vi HẠNG MỤC (business unit) phía máy chủ: người có q.mang chỉ đọc/ghi dữ liệu các hạng mục đó. Chủ / vai trò không giới hạn: pv = null.
// Bảng gắn hạng mục: cột nganh_id (bảng ng:1, thu chi, quỹ), dau_tu.mang, nhân viên (cột mang JSON) và bảng theo nhân viên.
import { phamVi, tyLeMang } from '../shared/quyen.js'
import { sqlNvMang } from './quyen.js'
import { one } from './db.js'
import { sqlDoiTac } from './doi-tac.js'

/** Kiểu lọc theo bảng: 'ng' cột nganh_id · 'mang' cột mang · 'nv' bản thân bảng nhân viên · 'qua-nv' theo nhan_vien_id · 'qua-dt' theo dau_tu_id. */
/** Bảng con theo bản ghi cha có nganh_id: [bảng cha, cột khoá]. */
const CHA = { 'nk-dong': ['sx_nk_lo', 'lo_id'], 'nk-chi-phi': ['sx_nk_lo', 'lo_id'], 'don-hang-dong': ['sx_don_hang', 'don_id'] }
const KIEU = { 'thu-chi': 'ng', quy: 'ng', 'dau-tu': 'mang', 'nhan-vien': 'nv', 'cham-cong': 'qua-nv', 'giao-viec': 'qua-nv', 'khoan-luong': 'qua-nv', 'ung-tien': 'qua-nv', 'bang-luong': 'qua-nv', 'dau-tu-thang': 'qua-dt', khach: 'dt', ncc: 'dt', bhld: 'qua-nv', 'tai-nan': 'qua-nv' }
/** Nhánh đọc theo hạng mục đang chọn (?nganh=) ngoài bảng ng:1. */
const NG_EP = new Set(['ton-day', 'so-gc', 'chenh-lech', 'kho-day', 'san-luong', 'xuat-hoa-don', 'ton-tp', 'tien-do', 'nk-gia-von'])
const dsQ = (a) => a.map(() => '?').join(',')
export { phamVi }

/** Chặn khi xem/ghi một hạng mục ngoài phạm vi. */
export function chanMang(pv, name, def, ng, tatCa) {
  if (!pv || tatCa) return null
  if ((def?.ng || NG_EP.has(name)) && !pv.includes(ng)) return 'Bạn không có quyền với hạng mục này'
  return null
}
/** Điều kiện SQL thêm vào WHERE (không bí danh) cho bảng `name`. */
export function sqlPhamVi(pv, name, def, t, tatCa) {
  if (!pv) return ['', []]
  if (def?.ng) return [` AND ${t}.nganh_id IN (${dsQ(pv)})`, pv]
  const k = KIEU[name]
  if (k === 'ng') return [` AND ${t}.nganh_id IN (${dsQ(pv)})`, pv]
  if (k === 'mang') return [` AND ${t}.mang IN (${dsQ(pv)})`, pv]
  if (k === 'nv') { const [c, a] = sqlNvMang(pv, t); return [' AND ' + c, a] }
  if (k === 'qua-nv') { const [c, a] = sqlNvMang(pv, 'n'); return [` AND ${t}.nhan_vien_id IN (SELECT n.id FROM sx_nhan_vien n WHERE ${c})`, a] }
  if (CHA[name]) { const [bt, c] = CHA[name]; return [` AND ${t}.${c} IN (SELECT id FROM ${bt} WHERE nganh_id IN (${dsQ(pv)}))`, pv] }
  if (k === 'dt') return sqlDoiTac(t, name, pv)   // khách / NCC: chỉ những đối tác đã gắn hạng mục mình
  if (k === 'qua-dt') return [` AND ${t}.dau_tu_id IN (SELECT d.id FROM sx_dau_tu d WHERE d.mang IN (${dsQ(pv)}))`, pv]
  return ['', []]
}
/** Chuẩn hoá bản ghi mới / sửa của người bị giới hạn hạng mục: gán hạng mục hợp lệ, chặn tham chiếu NV / đầu tư ngoài phạm vi. */
export async function ganMang(env, tid, pv, name, out, ng, moi = false) {
  if (!pv) return null
  const k = KIEU[name], mac = pv.includes(ng) ? ng : pv[0]
  if (k === 'ng' && 'nganh_id' in out && !pv.includes(out.nganh_id)) out.nganh_id = mac
  if (k === 'ng' && moi && !out.nganh_id) out.nganh_id = mac
  if (k === 'mang' && (out.mang !== undefined || moi) && !pv.includes(out.mang)) out.mang = mac
  if (k === 'nv' && (out.mang !== undefined || moi)) { const ds = tyLeMang(out.mang); if (!ds.length || ds.some(([m]) => !pv.includes(m))) out.mang = JSON.stringify([mac]) }
  if (k === 'qua-nv' && out.nhan_vien_id) {
    const [c, a] = sqlNvMang(pv, 'n')
    if (!(await one(env, `SELECT 1 FROM sx_nhan_vien n WHERE n.tenant_id=? AND n.id=? AND ${c}`, tid, out.nhan_vien_id, ...a))) return 'Nhân viên không thuộc hạng mục bạn quản lý'
  }
  if (CHA[name] && out[CHA[name][1]] && !(await one(env, `SELECT 1 FROM ${CHA[name][0]} WHERE tenant_id=? AND id=? AND nganh_id IN (${dsQ(pv)})`, tid, out[CHA[name][1]], ...pv))) return 'Chứng từ gốc không thuộc hạng mục bạn quản lý'
  if (k === 'qua-dt' && out.dau_tu_id && !(await one(env, `SELECT 1 FROM sx_dau_tu WHERE tenant_id=? AND id=? AND mang IN (${dsQ(pv)})`, tid, out.dau_tu_id, ...pv))) return 'Hạng mục đầu tư không thuộc hạng mục bạn quản lý'
  return null
}
/** ' AND <cot> IN (NV thuộc phạm vi)' cho truy vấn tự viết; pv null → rỗng. */
export const sqlQuaNv = (pv, cot) => { if (!pv) return ['', []]; const [c, a] = sqlNvMang(pv, 'n'); return [` AND ${cot} IN (SELECT n.id FROM sx_nhan_vien n WHERE ${c})`, a] }
/** ' AND <cot> IN (pv)' ; pv null → rỗng. */
export const sqlCot = (pv, cot) => (pv ? [` AND ${cot} IN (${dsQ(pv)})`, pv] : ['', []])
