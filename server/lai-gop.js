// Lãi gộp theo MẶT HÀNG / NHÓM / HẠNG MỤC trong kỳ: doanh thu (phiếu xuất bán + trả gia công) − giá vốn (giaVonDv: tự SX / nhập khẩu / mua về bán lại).
// GET /sx/lai-gop?tu&den&theo=mat-hang|nhom|hang-muc|nguon|khach (khách × hạng mục) — cần quyền xem giá vốn (server/quyen.js). Công ty: bảng hợp nhất (/cong-ty/hop-nhat).
import { NGANH } from '../shared/nganh/index.js'
import { all } from './db.js'
import { giaVonDv } from './kqkd.js'
import { sqlCot } from './pham-vi.js'

const NGUON = { 'tu-sx': 'Tự sản xuất', 'nhap-khau': 'Nhập khẩu', 'mua-ban': 'Mua về bán lại' }
export async function laiGop(env, ctx, tu, den, theo = 'mat-hang') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tu) || !/^\d{4}-\d{2}-\d{2}$/.test(den) || tu > den) return { err: 'Chọn Từ ngày ≤ Đến ngày' }
  if (!['mat-hang', 'nhom', 'hang-muc', 'nguon', 'khach'].includes(theo)) return { err: 'Kiểu nhóm không hợp lệ' }
  const { tid, pv } = ctx, [f, a] = sqlCot(pv, 'p.nganh_id'), gv = await giaVonDv(env, tid, den)
  const rows = await all(env, `SELECT p.nganh_id, p.khach_id, kh.ma AS kh_ma, kh.ten AS kh_ten, p.loai, p.san_pham_id, sp.ma, sp.ten, sp.dvt, COALESCE(sp.nhom,'Khác') AS nhom, COALESCE(sp.nguon,'tu-sx') AS nguon, SUM(p.so_luong) AS sl, SUM(ROUND(p.so_luong*COALESCE(p.don_gia,0))) AS dt
    FROM sx_kho_tp_phieu p JOIN sx_san_pham sp ON sp.id=p.san_pham_id LEFT JOIN sx_khach kh ON kh.id=p.khach_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai IN ('xuat','tra-gc') AND p.ngay BETWEEN ? AND ?${f} GROUP BY p.nganh_id, p.khach_id, p.loai, p.san_pham_id`, tid, tu, den, ...a)
  const by = new Map(), thieu = new Set()
  for (const r of rows) {
    const dv = gv[r.san_pham_id + '|' + (r.loai === 'tra-gc' ? 1 : 0)]; if (dv == null) thieu.add(r.ma)
    const key = theo === 'khach' ? (r.khach_id || '') + '|' + r.nganh_id : theo === 'mat-hang' ? r.san_pham_id : theo === 'nhom' ? r.nhom : theo === 'nguon' ? r.nguon : r.nganh_id
    const ten = theo === 'khach' ? `${r.kh_ma || '—'} – ${r.kh_ten || 'Khách lẻ'} · ${NGANH[r.nganh_id]?.ten || r.nganh_id}` : theo === 'mat-hang' ? `${r.ma} – ${r.ten}` : theo === 'nhom' ? r.nhom : theo === 'nguon' ? NGUON[r.nguon] || r.nguon : NGANH[r.nganh_id]?.ten || r.nganh_id
    const o = by.get(key) || { key, ten, dvt: theo === 'mat-hang' ? r.dvt : '', sl: 0, dt: 0, gia_von: 0, thieu_gv: false }
    o.sl += r.sl; o.dt += r.dt; o.gia_von += Math.round(r.sl * (dv || 0)); if (dv == null) o.thieu_gv = true; by.set(key, o)
  }
  const items = [...by.values()].map((o) => ({ ...o, lai_gop: o.dt - o.gia_von, bien: o.dt ? Math.round(((o.dt - o.gia_von) / o.dt) * 1000) / 10 : 0 })).sort((x, y) => y.lai_gop - x.lai_gop)
  const t = items.reduce((s, o) => ({ sl: s.sl + o.sl, dt: s.dt + o.dt, gia_von: s.gia_von + o.gia_von }), { sl: 0, dt: 0, gia_von: 0 })
  return { tu, den, theo, items, tong: { ...t, lai_gop: t.dt - t.gia_von, bien: t.dt ? Math.round(((t.dt - t.gia_von) / t.dt) * 1000) / 10 : 0 }, thieu_gia_von: [...thieu].slice(0, 20) }
}
