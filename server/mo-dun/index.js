// REGISTRY module cắm thêm phía máy chủ. Mỗi module 1 file server/mo-dun/<id>.js, export default:
//   { id,
//     bang:   { '<tên API>': ['<mục quyền>'] },                 // quyền tự kiểm ở MỌI nhánh (server/quyen.js)
//     route:  async (req, env, ctx, m, name, id, act, body, url, J, E) => Response | null,   // ctx = { tid, now, ng, me, q, pv }
//     chiSo:  async (env, ctx, q, nhom, ng) => [{ k, nhan, so, phu, mau: 'xanh'|'vang'|'do', canh, to }],   // thẻ Tổng quan / trang nhóm
//     kqkd:   async (env, tid, th) => [{ mang: '<hạng mục>'|'chung', dong: 'thu_khac'|'dt_ban'|'gia_von'|'chi:<nhóm>', so_tien }] }   // KQKD tự nhận
// ctx.tid = công ty của phiên; dữ liệu module phải có tenant_id (+ nganh_id nếu tách theo hạng mục). Rồi thêm vào DS bên dưới.
import soExcel from './so-excel.js'
export const MO_DUN = [soExcel]
export const BANG_THEM = Object.assign({}, ...MO_DUN.map((m) => m.bang || {}))
export async function moDunRoute(...a) { for (const m of MO_DUN) if (m.route) { const r = await m.route(...a); if (r) return r } return null }
export async function moDunChiSo(env, ctx, q, nhom, ng) { const out = []; for (const m of MO_DUN) if (m.chiSo) out.push(...((await m.chiSo(env, ctx, q, nhom, ng)) || [])); return out }
export async function moDunKqkd(env, tid, th) { const out = []; for (const m of MO_DUN) if (m.kqkd) out.push(...((await m.kqkd(env, tid, th)) || [])); return out }
