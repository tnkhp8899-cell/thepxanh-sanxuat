// Kho vật tư (giá BQ di động) + báo sản lượng (tách tiêu hao, nhập thành phẩm). Dùng chung cho quản trị và app nhân viên.
import { binhQuanDiDong, dayTheoLoaiMa, kgThanhPham, tieuHaoTheoSp } from '../shared/sx-logic.js'
import { rid, one, all, str } from './db.js'
import { soDaKhoa } from './khoa-so.js'
import { capSo } from './ma-so.js'

// Ghi 1 phiếu kho dây + cập nhật tồn/giá BQ của mã dây. Phiếu ghi lùi ngày: BQ tính theo thứ tự ghi (đợt 2: tính lại theo ngày).
export async function ghiKhoDay(env, me, p, nguon) {
  const tid = me.tenant_id, now = Date.now()
  const ks = await soDaKhoa(env, tid, p.ngay); if (ks) return { err: ks, status: 409 }
  const d = await one(env, 'SELECT * FROM sx_ma_day WHERE tenant_id=? AND id=? AND deleted=0', tid, String(p.ma_day_id || ''))
  if (!d) return { err: 'Không tìm thấy mã dây', status: 404 }
  const r = binhQuanDiDong([{ loai: p.loai, kg: p.kg, don_gia: p.don_gia }], { ton_kg: d.ton_kg, gia_bq: d.gia_bq })
  const row = r.dong[0], nid = rid()
  await env.DB.batch([
    env.DB.prepare('INSERT INTO sx_kho_day_phieu(id,tenant_id,so,ngay,loai,ma_day_id,kg,don_gia,tri_gia,gia_bq_sau,ton_sau,nguon,doi_tac,ghi_chu,nguoi_lap,ncc_id,nganh_id,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(nid, tid, str(p.so, 40) || (await capSo(env, tid, (p.loai === 'nhap' ? 'PND' : p.loai === 'xuat' ? 'PXD' : 'PDC') + p.ngay.slice(2, 4) + p.ngay.slice(5, 7) + '-', 'sx_kho_day_phieu', 'so')), p.ngay, p.loai, d.id, p.kg, p.don_gia ?? null, row.tri_gia, r.gia_bq, r.ton_kg, nguon, str(p.doi_tac, 120), str(p.ghi_chu, 300), me.id, p.ncc_id || null, p.nganh_id || d.nganh_id, now),
    env.DB.prepare('UPDATE sx_ma_day SET ton_kg=?, gia_bq=?, updated_at=? WHERE id=?').bind(r.ton_kg, r.gia_bq, now, d.id),
  ])
  return { item: await one(env, 'SELECT * FROM sx_kho_day_phieu WHERE id=?', nid), am: r.am }
}

/** Dây cần cho `sl` sản phẩm của lệnh (Excel QT04/QT07): dây cùng loại mạ với SP, tổng = kg TP × (1 + % hao hụt SP). */
export async function tieuHaoDuKien(env, tid, lenh, sl) {
  const sp = lenh.san_pham_id ? await one(env, 'SELECT id, nhom, dvt, kg_dv, quy_cach_id, loai_ma, hao_hut_pct FROM sx_san_pham WHERE tenant_id=? AND id=?', tid, lenh.san_pham_id) : null
  const qcId = lenh.quy_cach_id || sp?.quy_cach_id, spK = sp && (/^kg$/i.test(sp.dvt) ? { ...sp, kg_dv: 1 } : sp)   // SP bán theo kg: 1 đơn vị = 1 kg
  let dmRows = qcId ? await all(env, 'SELECT dm.vai_tro, dm.kg_dv, dm.hao_hut_pct, dm.ma_day_id, d.ma AS ma_day, d.loai_ma, d.duong_kinh_mm FROM sx_dinh_muc dm JOIN sx_ma_day d ON d.id=dm.ma_day_id WHERE dm.tenant_id=? AND dm.quy_cach_id=? AND dm.deleted=0', tid, qcId) : []
  if (sp?.loai_ma && dmRows.some((d) => d.loai_ma !== sp.loai_ma)) {
    const ds = await all(env, 'SELECT id AS ma_day_id, ma, loai_ma, duong_kinh_mm FROM sx_ma_day WHERE tenant_id=? AND deleted=0', tid)
    dmRows = dmRows.map((d) => { const t = dayTheoLoaiMa({ ...d, ma: d.ma_day }, sp.loai_ma, ds); return { ...d, ma_day: t.ma, ma_day_id: t.ma_day_id } })
  }
  let th = tieuHaoTheoSp(dmRows, sl, spK); const idOf = Object.fromEntries(dmRows.map((d) => [d.ma_day, d.ma_day_id]))
  // SP chưa có quy cách / định mức (rọ viền Ø8, lưới B40, dây thép gai…): Excel vẫn trừ dây theo LOẠI MẠ = kg TP × (1 + % hao hụt) → trừ ở mã dây cùng loại mạ đang tồn nhiều nhất
  if (!th.length && spK?.loai_ma && Number(spK.kg_dv) > 0 && Number(sl) > 0) {
    const d = await one(env, 'SELECT id, ma FROM sx_ma_day WHERE tenant_id=? AND deleted=0 AND loai_ma=? AND nganh_id=? ORDER BY ton_kg DESC, ma LIMIT 1', tid, spK.loai_ma, lenh.nganh_id)
    if (d) { th = [{ vai_tro: 'khac', ma_day: d.ma, ma_day_id: d.id, kg: Math.round(Number(sl) * Number(spK.kg_dv) * (1 + (Number(spK.hao_hut_pct) || 0) / 100) * 1000) / 1000 }]; idOf[d.ma] = d.id }
  }
  return { th: th.map((x) => ({ ...x, ma_day_id: idOf[x.ma_day] })), dmRows, idOf, sp, spK }
}

/** Báo sản lượng: tách tiêu hao theo định mức (chỉ công đoạn tru_kho), giá vốn ĐM, tự nhập kho TP. body.nhan_vien_id/giao_viec_id: từ app nhân viên. */
export async function baoSanLuong(env, ctx, body) {
  const { tid, now, me } = ctx
  const lenh = await one(env, 'SELECT * FROM sx_lenh WHERE tenant_id=? AND id=? AND deleted=0', tid, String(body.lenh_id || ''))
  if (!lenh) return { err: 'Không tìm thấy lệnh sản xuất', status: 404 }
  const sl = Number(body.sl_dat) || 0, ngay = String(body.ngay || '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay) || sl < 0) return { err: 'Ngày / số lượng không hợp lệ' }
  const ks = await soDaKhoa(env, tid, ngay); if (ks) return { err: ks, status: 409 }
  const cdId = str(body.cong_doan_id, 60) || null
  const cd = cdId ? await one(env, 'SELECT * FROM sx_cong_doan WHERE tenant_id=? AND id=? AND deleted=0', tid, cdId) : null
  if (cdId && !cd) return { err: 'Không tìm thấy công đoạn', status: 404 }
  const mayId = str(body.may_id, 60) || null, gio = body.gio_lam == null || body.gio_lam === '' ? null : Number(body.gio_lam)
  if (mayId && !(await one(env, 'SELECT 1 FROM sx_may WHERE tenant_id=? AND id=? AND deleted=0', tid, mayId))) return { err: 'Không tìm thấy máy', status: 404 }
  if (gio != null && !(gio > 0 && gio <= 24)) return { err: 'Giờ làm phải từ 0 đến 24' }
  const tinh = !cd || !!cd.tru_kho   // chỉ công đoạn "trừ kho" (hoặc báo tổng) mới tách tiêu hao + nhập thành phẩm
  const { th, dmRows, idOf, sp, spK } = tinh ? await tieuHaoDuKien(env, tid, lenh, sl) : { th: [], dmRows: [], idOf: {}, sp: null, spK: null }
  const slId = rid(); let giaVon = 0; const tieu = []
  for (const x of th) {
    if (lenh.gia_cong) {
      await env.DB.prepare("INSERT INTO sx_gc_so(id,tenant_id,khach_id,ma_day_id,ngay,loai,kg,lenh_id,so_phieu,nguoi_lap,updated_at) VALUES(?,?,?,?,?,'dung',?,?,?,?,?)").bind(rid(), tid, lenh.khach_gc_id, idOf[x.ma_day], ngay, x.kg, lenh.id, 'SL:' + slId, me.id, now).run()
      tieu.push({ ...x, so: 'gia-cong' })
    } else {
      const r = await ghiKhoDay(env, me, { so: `XSX-${lenh.so}-${slId.slice(-4)}`, ngay, loai: 'xuat', ma_day_id: idOf[x.ma_day], kg: x.kg, ghi_chu: `${x.vai_tro} – lệnh ${lenh.so}`, nganh_id: lenh.nganh_id }, 'san-luong:' + slId)
      if (r.err) return r
      giaVon += r.item.tri_gia; tieu.push({ ...x, tri_gia: r.item.tri_gia })
    }
  }
  const kgTp = body.kg_can != null && body.kg_can !== '' ? Number(body.kg_can) : (tinh ? kgThanhPham(sl, spK, dmRows) : null)
  // Định mức chi phí SX (đ/kg TP) theo NHÓM sản phẩm (Excel QT08); không có dòng của nhóm → dòng chung. Gia công cũng tính (QT12).
  const dm = await one(env, 'SELECT luong_dkg, dien_dkg, khac_dkg FROM sx_dinh_muc_cp WHERE tenant_id=? AND tu_thang<=? AND deleted=0 AND (nhom_sp=? OR nhom_sp IS NULL OR nhom_sp=\'\') ORDER BY (nhom_sp=?) DESC, tu_thang DESC LIMIT 1', tid, ngay.slice(0, 7), sp?.nhom ?? '', sp?.nhom ?? '')
  if (tinh && dm) giaVon += Math.round((kgTp || 0) * (dm.luong_dkg + dm.dien_dkg + (dm.khac_dkg || 0)))
  await env.DB.prepare('INSERT INTO sx_san_luong(id,tenant_id,lenh_id,ngay,ca,cong_doan_id,sl_dat,sl_loi,kg_can,truong_ca,gia_von_dm,ghi_chu,nganh_id,nhan_vien_id,giao_viec_id,may_id,gio_lam,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(slId, tid, lenh.id, ngay, str(body.ca, 20), cdId, sl, Number(body.sl_loi) || 0, kgTp, me.id, tinh ? giaVon : 0, str(body.ghi_chu, 300), lenh.nganh_id, body.nhan_vien_id || null, body.giao_viec_id || null, mayId, gio, now).run()
  // Thành phẩm: tự lập phiếu nhập kho TP khi lệnh có sản phẩm (lệnh gia công cũng nhập để trả khách).
  let tp = null
  if (tinh && lenh.san_pham_id && sl > 0) {
    const tpId = rid()
    await env.DB.prepare("INSERT INTO sx_kho_tp_phieu(id,tenant_id,so,ngay,loai,san_pham_id,so_luong,kg_can,lenh_id,khach_id,san_luong_id,nguoi_lap,nganh_id,gia_von,updated_at) VALUES(?,?,?,?,'nhap',?,?,?,?,?,?,?,?,?,?)")
      .bind(tpId, tid, `NTP-${lenh.so}-${slId.slice(-4)}`, ngay, lenh.san_pham_id, sl, kgTp, lenh.id, lenh.gia_cong ? lenh.khach_gc_id : null, slId, me.id, lenh.nganh_id, Math.round(giaVon / sl), now).run()
    tp = await one(env, 'SELECT * FROM sx_kho_tp_phieu WHERE id=?', tpId)
  }
  if (lenh.trang_thai === 'moi' || lenh.trang_thai === 'da-duyet') await env.DB.prepare("UPDATE sx_lenh SET trang_thai='dang-sx', updated_at=? WHERE id=?").bind(now, lenh.id).run()
  return { item: await one(env, 'SELECT * FROM sx_san_luong WHERE id=?', slId), tieu_hao: tieu, nhap_tp: tp }
}
