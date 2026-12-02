// Sổ dây gia công TÁCH RIÊNG theo từng khách × từng mã dây (nhận / đã dùng / đã trả / còn lại). Không tính vào giá trị kho công ty.
// Cảnh báo (Excel QT13): thiếu (dùng quá dây nhận), không đủ cho lệnh gia công đang mở, dư (hết lệnh mà còn dây → trả khách).
import { all, one } from './db.js'
import { tieuHaoDuKien } from './kho.js'

export async function soGcDayDu(env, tid, khach, duKg = 1) {
  const rows = await all(env, `SELECT g.khach_id, k.ten AS khach, g.ma_day_id, d.ma AS ma_day, d.loai_ma,
    SUM(CASE g.loai WHEN 'nhan' THEN g.kg ELSE 0 END) AS nhan, SUM(CASE g.loai WHEN 'dung' THEN g.kg ELSE 0 END) AS da_dung, SUM(CASE g.loai WHEN 'tra' THEN g.kg ELSE 0 END) AS da_tra
    FROM sx_gc_so g JOIN sx_ma_day d ON d.id=g.ma_day_id LEFT JOIN sx_khach k ON k.id=g.khach_id WHERE g.tenant_id=? AND g.deleted=0${khach ? ' AND g.khach_id=?' : ''} GROUP BY g.khach_id, g.ma_day_id ORDER BY k.ten, d.ma`, tid, ...(khach ? [khach] : []))
  // Dây còn cần cho các lệnh gia công đang mở (SL còn lại × định mức)
  const lenh = await all(env, `SELECT l.*, (SELECT COALESCE(SUM(s.sl_dat),0) FROM sx_san_luong s WHERE s.lenh_id=l.id AND s.deleted=0) AS da_lam FROM sx_lenh l WHERE l.tenant_id=? AND l.deleted=0 AND l.gia_cong=1 AND l.trang_thai NOT IN ('hoan-thanh','huy')${khach ? ' AND l.khach_gc_id=?' : ''}`, tid, ...(khach ? [khach] : []))
  const can = {}, coLenh = new Set()
  for (const l of lenh) {
    coLenh.add(l.khach_gc_id); const con = Math.max(0, (l.so_luong || 0) - (l.da_lam || 0)); if (!con) continue
    for (const t of (await tieuHaoDuKien(env, tid, l, con)).th) { const k = l.khach_gc_id + '|' + t.ma_day_id; can[k] = (can[k] || 0) + t.kg }
  }
  const r3 = (n) => Math.round((n || 0) * 1000) / 1000
  return rows.map((r) => {
    const con_lai = r3(r.nhan - r.da_dung - r.da_tra), cn = r3(can[r.khach_id + '|' + r.ma_day_id])
    const canh_bao = con_lai < -1e-9 ? 'thieu' : cn > con_lai + 1e-9 ? 'thieu-cho-lenh' : !coLenh.has(r.khach_id) && con_lai > duKg ? 'du' : null
    return { ...r, nhan: r3(r.nhan), da_dung: r3(r.da_dung), da_tra: r3(r.da_tra), con_lai, can_cho_lenh: cn, thieu_kg: canh_bao === 'thieu-cho-lenh' ? r3(cn - con_lai) : canh_bao === 'thieu' ? r3(-con_lai) : 0, canh_bao }
  })
}
/** Trả dây thừa cho khách: không được trả quá số còn lại của khách × mã dây. */
export async function kiemTraTraDay(env, tid, b) {
  if (b.loai !== 'tra') return null
  const r = await one(env, "SELECT COALESCE(SUM(CASE loai WHEN 'nhan' THEN kg ELSE -kg END),0) AS con FROM sx_gc_so WHERE tenant_id=? AND deleted=0 AND khach_id=? AND ma_day_id=?", tid, b.khach_id, b.ma_day_id)
  return Number(b.kg) > (r?.con || 0) + 1e-9 ? `Trả vượt dây của khách: còn ${Math.round((r?.con || 0) * 10) / 10} kg mã này` : null
}
