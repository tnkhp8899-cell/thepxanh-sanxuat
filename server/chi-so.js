// Thẻ chỉ số trang chủ từng nhóm (số thật, màu xanh/vàng/đỏ, bấm đi trang chi tiết) + chuông thông báo theo sự kiện.
// Thẻ chỉ hiện khi người xem có quyền xem mục đích; thẻ tiền cần quyền đặc biệt tương ứng.
import { coQuyen, coDacBiet } from '../shared/quyen.js'
import { gopTheoLoaiMa } from '../shared/sx-logic.js'
import { chuanHoaThongBao, SU_KIEN } from '../shared/thong-bao.js'
import { one, all } from './db.js'
import { gioVN, docCauHinh } from './nhan-su.js'
import { soGcDayDu } from './gia-cong.js'
import { kqkdThang } from './kqkd.js'
import { laiGop } from './lai-gop.js'
import { MAC_DINH } from '../shared/nganh/index.js'
import { congNoDong } from './thu-chi.js'
import { sqlQuaNv, sqlCot } from './pham-vi.js'
import { sqlNvMang } from './quyen.js'
import { moDunChiSo } from './mo-dun/index.js'
import { hetHan } from './ho-so.js'
import { andonMo, LOAI_ANDON } from './xuong-sx.js'
import { theChiTieu } from './dot-cuoi.js'

import { vnd as tr, kgT } from './dinh-dang.js'
const cong = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10)

/** Nợ quá hạn của khách (FIFO): phát sinh có ngày ≤ hôm nay − hạn, trừ tổng đã trả. */
async function noKhach(env, tid, han, hom, pv) {
  const dong = await congNoDong(env, tid, 'khach', null, pv), by = {}
  for (const d of dong) { const s = (by[d.doi_tac_id] ||= { ps: 0, ps_han: 0, tt: 0 }); if (d.kieu === 'ps') { s.ps += d.so_tien; if (d.ngay <= cong(hom, -han)) s.ps_han += d.so_tien } else s.tt += d.so_tien }
  let con = 0, qua = 0, soKh = 0; for (const s of Object.values(by)) { con += s.ps - s.tt; const q = Math.max(0, s.ps_han - s.tt); if (q > 0) { qua += q; soKh++ } }
  return { con, qua, soKh }
}
export async function chiSo(env, ctx, q, nhom, ng) {
  const { tid, pv } = ctx, vn = gioVN(ctx.now), hom = vn.ngay, th = vn.thang, cfg = await docCauHinh(env, tid), ts = cfg['tham-so'], tb = chuanHoaThongBao(cfg['thong-bao'])
  const the = [], xem = (m) => coQuyen(q, m), them = (o) => the.push(o)
  if (nhom === 'tong-quan') ng = MAC_DINH   // thẻ sản xuất ở Tổng quan = hạng mục sản xuất chính
  if ((nhom === 'san-xuat' || nhom === 'tong-quan') && (!pv || pv.includes(ng))) {
    if (xem('kho-day')) {
      const ds = await all(env, 'SELECT ma, loai_ma, ton_kg, gia_bq, ton_toi_thieu_kg FROM sx_ma_day WHERE tenant_id=? AND nganh_id=? AND deleted=0', tid, ng)
      const thieu = ds.filter((d) => d.ton_toi_thieu_kg > 0 && d.ton_kg < d.ton_toi_thieu_kg).length, am = ds.filter((d) => d.ton_kg < 0).length
      const gop = gopTheoLoaiMa(ds.map((d) => ({ ...d, gia_tri: d.ton_kg * d.gia_bq }))).filter((g) => Math.abs(g.ton_kg) > 0.05)
      them({ k: 'ton-day', nhan: 'Tồn dây công ty', so: kgT(ds.reduce((a, d) => a + d.ton_kg, 0)), phu: gop.map((g) => `${g.loai_ma} ${kgT(g.ton_kg)}`).join(' · ') || 'Chưa có tồn', mau: am ? 'do' : thieu ? 'vang' : 'xanh', canh: am ? `${am} mã âm kho` : thieu ? `${thieu} mã dưới mức tối thiểu` : '', to: '/owner/kho-day' })
    }
    if (xem('gia-cong')) {
      const gc = await soGcDayDu(env, tid, null), bad = gc.filter((r) => r.canh_bao === 'thieu' || r.canh_bao === 'thieu-cho-lenh').length, du = gc.filter((r) => r.canh_bao === 'du').length
      them({ k: 'gia-cong', nhan: 'Dây gia công của khách (còn lại)', so: kgT(gc.reduce((a, r) => a + r.con_lai, 0)), phu: `${new Set(gc.map((r) => r.khach_id)).size} khách · không tính vào kho công ty`, mau: bad ? 'do' : du ? 'vang' : 'xanh', canh: bad ? `${bad} dòng thiếu dây` : du ? `${du} dòng dư cần trả khách` : '', to: '/owner/gia-cong' })
    }
    if (xem('lenh-sx')) {
      const l = await one(env, "SELECT SUM(trang_thai='dang-sx') AS chay, SUM(trang_thai IN ('moi','da-duyet')) AS cho, SUM(han_hoan_thanh IS NOT NULL AND han_hoan_thanh<? AND trang_thai NOT IN ('hoan-thanh','huy')) AS tre, SUM(han_hoan_thanh IS NOT NULL AND han_hoan_thanh BETWEEN ? AND ? AND trang_thai NOT IN ('hoan-thanh','huy')) AS sap FROM sx_lenh WHERE tenant_id=? AND nganh_id=? AND deleted=0", hom, hom, cong(hom, tb.sapTreNgay), tid, ng)
      them({ k: 'lenh', nhan: 'Lệnh đang chạy', so: l?.chay || 0, phu: `${l?.cho || 0} lệnh chờ · ${l?.tre || 0} trễ hạn`, mau: l?.tre ? 'do' : l?.sap ? 'vang' : 'xanh', canh: l?.tre ? `${l.tre} lệnh trễ hạn` : l?.sap ? `${l.sap} lệnh sắp đến hạn` : '', to: '/owner/lenh-sx' })
      const s = await one(env, 'SELECT SUM(CASE WHEN ngay=? THEN COALESCE(kg_can,0) ELSE 0 END) AS hn, SUM(COALESCE(kg_can,0)) AS th, SUM(sl_dat) AS sl FROM sx_san_luong WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND substr(ngay,1,7)=?', hom, tid, ng, th)
      them({ k: 'san-luong', nhan: 'Sản lượng hôm nay', so: kgT(s?.hn || 0), phu: `Tháng này ${kgT(s?.th || 0)}`, mau: s?.hn ? 'xanh' : 'vang', canh: s?.hn ? '' : 'Hôm nay chưa báo sản lượng', to: '/owner/lenh-sx' })
    }
    if (xem('chat-luong')) {
      const c = await one(env, "SELECT SUM(COALESCE(sl_kiem,0)) AS kiem, SUM(COALESCE(sl_loi,0)) AS loi, SUM(ket_qua='khong-dat') AS kd FROM sx_qc WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND substr(ngay,1,7)=?", tid, ng, th)
      const pct = c?.kiem ? (c.loi / c.kiem) * 100 : 0
      them({ k: 'qc', nhan: 'Tỷ lệ lỗi QC (tháng)', so: (Math.round(pct * 10) / 10).toString().replace('.', ',') + '%', phu: `${c?.loi || 0}/${c?.kiem || 0} lỗi · ${c?.kd || 0} lần không đạt`, mau: pct > 5 || c?.kd ? 'do' : pct > 2 ? 'vang' : 'xanh', canh: c?.kd ? `${c.kd} lần không đạt` : '', to: '/owner/chat-luong' })
    }
    if (xem('thanh-pham')) {
      const t = await all(env, "SELECT san_pham_id, SUM(CASE loai WHEN 'nhap' THEN so_luong ELSE -so_luong END) AS ton, SUM(CASE loai WHEN 'nhap' THEN COALESCE(kg_can,0) ELSE -COALESCE(kg_can,0) END) AS kg FROM sx_kho_tp_phieu WHERE tenant_id=? AND nganh_id=? AND deleted=0 GROUP BY san_pham_id", tid, ng)
      const am = t.filter((r) => r.ton < -1e-9).length
      them({ k: 'ton-tp', nhan: 'Thành phẩm tồn', so: kgT(t.reduce((a, r) => a + Math.max(0, r.kg), 0)), phu: `${t.filter((r) => r.ton > 0).length} mã còn hàng`, mau: am ? 'do' : 'xanh', canh: am ? `${am} mã âm tồn` : '', to: '/owner/thanh-pham' })
    }
    if (xem('don-hang')) {
      const d = await one(env, "SELECT COUNT(*) AS n FROM sx_don_hang WHERE tenant_id=? AND nganh_id=? AND deleted=0 AND trang_thai IN ('moi','dang-sx')", tid, ng)
      them({ k: 'don', nhan: 'Đơn chờ giao', so: d?.n || 0, phu: 'Đơn mới + đang sản xuất', mau: 'xanh', to: '/owner/don-hang' })
    }
    if (xem('may-moc')) {
      const mm = await one(env, "SELECT COUNT(*) AS n, SUM(trang_thai='hong') AS hong, SUM(trang_thai IN ('bao-tri','dung')) AS dung, SUM(bao_tri_ke IS NOT NULL AND bao_tri_ke<=?) AS den FROM sx_may WHERE tenant_id=? AND nganh_id=? AND deleted=0", cong(hom, tb.baoTriTruocNgay), tid, ng)
      them({ k: 'may', nhan: 'Máy cần bảo trì', so: (mm?.den || 0) + (mm?.hong || 0), phu: `${mm?.n || 0} máy · ${mm?.dung || 0} đang dừng/bảo trì`, mau: mm?.hong ? 'do' : mm?.den ? 'vang' : 'xanh', canh: mm?.hong ? `${mm.hong} máy hỏng` : mm?.den ? `${mm.den} máy đến hạn bảo trì` : '', to: '/owner/may-moc' })
      const ad = await andonMo(env, ctx), phut = ad[0] ? Math.round((ctx.now - ad[0].bat_dau) / 60000) : 0
      them({ k: 'andon', nhan: 'Andon đang mở', so: ad.length, phu: ad[0] ? `${ad[0].may_ma ? ad[0].may_ma + ' · ' : ''}${LOAI_ANDON[ad[0].loai]}${ad[0].ly_do ? ': ' + ad[0].ly_do : ''} · ${phut} phút` : 'Xưởng chạy bình thường', mau: ad.length ? 'do' : 'xanh', icon: ad.length ? 'do' : 'ok', canh: ad.length ? `${ad.length} sự cố đang mở (lâu nhất ${phut} phút)` : undefined, to: '/owner/may-moc/andon' })
    }
  }
  if ((nhom === 'san-xuat' || nhom === 'tai-chinh' || nhom === 'tong-quan') && (xem('thu-chi') || xem('khach-hang'))) {
    const n = await noKhach(env, tid, ts.hanTtKhach ?? 5, hom, pv)
    them({ k: 'cong-no', nhan: 'Công nợ phải thu', so: tr(n.con), phu: n.qua ? `Quá hạn ${tr(n.qua)} · ${n.soKh} khách` : 'Không có nợ quá hạn', mau: n.qua > (ts.congNoLe ?? 0) ? 'do' : n.qua ? 'vang' : 'xanh', canh: n.qua ? `${n.soKh} khách quá hạn` : '', to: '/owner/khach-hang' })
  }
  if (coDacBiet(q, 'xem-gia-von') && xem('tong-quan') && nhom !== 'nhan-su') {
    const k = await kqkdThang(env, tid, th, pv), x = nhom === 'san-xuat' ? k.mang.find((m) => m.id === ng) : k.cong_ty
    them({ k: 'kqkd', nhan: nhom === 'san-xuat' ? 'Doanh thu / lãi gộp hạng mục (tháng)' : 'Doanh thu / lợi nhuận (tháng)', so: tr(x.dt), phu: nhom === 'san-xuat' ? `Lãi gộp ${tr(x.lai_gop)} (${String(x.bien_lai_gop).replace('.', ',')}%)` : `LN sau thuế ${tr(x.lnst)}`, mau: (nhom === 'san-xuat' ? x.lai_gop : x.lnst) < 0 ? 'do' : x.dt && x.bien_lai_gop < (ts.bienLaiThap ?? 5) ? 'vang' : 'xanh', to: '/owner/ket-qua' })
  }
  if (nhom === 'tai-chinh' && xem('thu-chi')) {
    const [fq, aq] = sqlCot(pv, 'nganh_id'), [ft, at] = sqlCot(pv, 'quy_id IN (SELECT id FROM sx_quy WHERE nganh_id'); const ft2 = pv ? ft + ')' : ''
    const quy = await one(env, `SELECT COALESCE((SELECT SUM(so_du_dau) FROM sx_quy WHERE tenant_id=? AND deleted=0${fq}),0) + COALESCE((SELECT SUM(CASE loai WHEN 'thu' THEN so_tien ELSE -so_tien END) FROM sx_thu_chi WHERE tenant_id=? AND deleted=0${ft2}),0) AS v`, tid, ...aq, tid, ...at)
    const t = await one(env, `SELECT SUM(CASE loai WHEN 'thu' THEN so_tien ELSE 0 END) AS thu, SUM(CASE loai WHEN 'chi' THEN so_tien ELSE 0 END) AS chi FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,7)=?${fq}`, tid, th, ...aq)
    them({ k: 'quy', nhan: 'Tồn quỹ', so: tr(quy?.v || 0), phu: `Tháng này thu ${tr(t?.thu || 0)} · chi ${tr(t?.chi || 0)}`, mau: (quy?.v || 0) < 0 ? 'do' : 'xanh', to: '/owner/thu-chi' })
    const ncc = await congNoDong(env, tid, 'ncc', null, pv), phaiTra = ncc.reduce((a, d) => a + (d.kieu === 'ps' ? d.so_tien : -d.so_tien), 0)
    them({ k: 'phai-tra', nhan: 'Phải trả NCC', so: tr(phaiTra), phu: 'Nhập hàng − đã trả', mau: 'xanh', to: '/owner/ncc' })
  }
  if ((nhom === 'tai-chinh' || nhom === 'tong-quan') && xem('chi-tieu') && coDacBiet(q, 'xem-gia-von')) { const c = await theChiTieu(env, ctx); if (c) them(c) }   // ngân sách / chỉ tiêu tháng
  if (nhom === 'nhan-su' || nhom === 'tong-quan') {
    if (xem('nhan-vien') || xem('cham-cong')) {
      const [fn, an] = pv ? sqlNvMang(pv, 'sx_nhan_vien') : ['1=1', []], [fc, ac] = sqlQuaNv(pv, 'nhan_vien_id')
      const nv = await one(env, `SELECT COUNT(*) AS n FROM sx_nhan_vien WHERE tenant_id=? AND deleted=0 AND active=1 AND ${fn}`, tid, ...an)
      const cc = await one(env, `SELECT COUNT(*) AS di, SUM(co_vao LIKE '%muon%') AS muon, SUM(co_vao LIKE '%xa%' OR co_ra LIKE '%xa%') AS xa FROM sx_cham_cong WHERE tenant_id=? AND deleted=0 AND ngay=?${fc}`, tid, hom, ...ac)
      them({ k: 'di-lam', nhan: 'Đi làm hôm nay', so: `${cc?.di || 0}/${nv?.n || 0}`, phu: `${cc?.muon || 0} muộn · ${cc?.xa || 0} xa xưởng`, mau: cc?.xa ? 'do' : cc?.muon ? 'vang' : 'xanh', canh: cc?.xa ? `${cc.xa} chấm công xa xưởng` : '', to: '/owner/cham-cong' })
    }
    if (xem('giao-viec') && nhom === 'nhan-su') {
      const [fg, ag] = sqlQuaNv(pv, 'nhan_vien_id')
      const g = await one(env, `SELECT COUNT(*) AS n, SUM(trang_thai='xong') AS xong, SUM(han IS NOT NULL AND han<? AND trang_thai IN ('giao','dang-lam')) AS tre FROM sx_giao_viec WHERE tenant_id=? AND deleted=0 AND ngay=?${fg}`, hom, tid, hom, ...ag)
      them({ k: 'giao-viec', nhan: 'Việc giao hôm nay', so: `${g?.xong || 0}/${g?.n || 0} xong`, phu: `${g?.tre || 0} việc quá hạn`, mau: g?.tre ? 'do' : 'xanh', to: '/owner/giao-viec' })
    }
    if (xem('ung-tien')) {
      const [fu, au] = sqlQuaNv(pv, 'nhan_vien_id')
      const u = await one(env, `SELECT COUNT(*) AS n, COALESCE(SUM(so_tien),0) AS v FROM sx_ung_tien WHERE tenant_id=? AND deleted=0 AND trang_thai='cho'${fu}`, tid, ...au)
      them({ k: 'ung', nhan: 'Ứng tiền chờ duyệt', so: u?.n || 0, phu: coDacBiet(q, 'xem-luong') ? tr(u?.v || 0) : 'Bấm để duyệt', mau: u?.n ? 'vang' : 'xanh', canh: u?.n ? `${u.n} phiếu ứng chờ duyệt` : '', to: '/owner/ung-tien' })
    }
    if (xem('luong') && coDacBiet(q, 'xem-luong') && nhom === 'nhan-su') {
      const ky = await one(env, 'SELECT * FROM sx_ky_luong WHERE tenant_id=? AND thang=?', tid, th), truoc = await one(env, "SELECT trang_thai FROM sx_ky_luong WHERE tenant_id=? AND thang<? ORDER BY thang DESC LIMIT 1", tid, th)
      them({ k: 'luong', nhan: `Kỳ lương ${th.slice(5)}/${th.slice(0, 4)}`, so: ky?.trang_thai === 'chot' ? 'Đã chốt' : 'Đang mở', phu: ky?.tong ? tr(ky.tong) : 'Xem lương tạm tính', mau: truoc && truoc.trang_thai !== 'chot' ? 'vang' : 'xanh', canh: truoc && truoc.trang_thai !== 'chot' ? 'Tháng trước chưa chốt lương' : '', to: '/owner/luong' })
    }
  }
  if (nhom === 'nhap-khau' && xem('nhap-khau')) {
    const l = await one(env, "SELECT SUM(trang_thai='dat') AS dat, SUM(trang_thai='ve-kho' AND substr(ngay_ve,1,7)=?) AS ve FROM sx_nk_lo WHERE tenant_id=? AND deleted=0", th, tid)
    them({ k: 'nk-lo', nhan: 'Lô hàng đang về', so: l?.dat || 0, phu: `${l?.ve || 0} lô về kho tháng này`, mau: 'xanh', to: '/owner/nhap-khau-lo' })
  }
  if (nhom === 'sale' && (!ctx.pv || ctx.pv.includes('sale'))) {   // hạng mục Sale: bán mọi loại hàng
    const dau = th + '-01', cuoi = th + '-31'
    if (xem('thanh-pham') && coDacBiet(q, 'xem-gia-von')) {
      const lg = await laiGop(env, { ...ctx, pv: ['sale'] }, dau, cuoi, 'hang-muc'), t = lg.tong || { dt: 0, lai_gop: 0, bien: 0 }
      them({ k: 'sale-lg', nhan: `Doanh thu Sale ${th.slice(5)}/${th.slice(0, 4)}`, so: tr(t.dt), phu: `Lãi gộp ${tr(t.lai_gop)} (${t.bien}%)`, mau: t.dt && t.lai_gop < 0 ? 'do' : 'xanh', to: '/owner/ket-qua/lai-gop' })
      if (lg.thieu_gia_von?.length) them({ k: 'sale-gv', nhan: 'Mã bán chưa có giá vốn', so: lg.thieu_gia_von.length, phu: 'Lãi gộp đang tính thiếu', mau: 'vang', canh: `${lg.thieu_gia_von.length} mã chưa có giá vốn`, to: '/owner/sale-danh-muc' })
    }
    if (xem('don-hang') || xem('thanh-pham')) {
      const d = await one(env, "SELECT COUNT(*) AS n FROM sx_don_hang h WHERE h.tenant_id=? AND h.nganh_id='sale' AND h.deleted=0 AND COALESCE(h.trang_thai,'') NOT IN ('da-giao','huy','bao-gia') AND NOT EXISTS (SELECT 1 FROM sx_kho_tp_phieu p WHERE p.tenant_id=h.tenant_id AND p.don_id=h.id AND p.loai='xuat' AND p.deleted=0)", tid)
      them({ k: 'sale-don', nhan: 'Đơn Sale chưa giao', so: d?.n || 0, phu: 'Chưa có phiếu xuất giao', mau: d?.n ? 'vang' : 'xanh', to: '/owner/sale-don' })
    }
    const sp = await one(env, "SELECT COUNT(*) AS n, SUM(COALESCE(gia_ban,0)=0) AS thieu FROM sx_san_pham WHERE tenant_id=? AND deleted=0 AND COALESCE(active,1)=1 AND (nganh_id='sale' OR nguon='mua-ban')", tid)
    them({ k: 'sale-sp', nhan: 'Mã hàng bán của Sale', so: sp?.n || 0, phu: sp?.thieu ? `${sp.thieu} mã chưa có giá bán` : 'Đủ giá bán', mau: sp?.thieu ? 'vang' : 'xanh', to: '/owner/sale-danh-muc' })
  }
  the.push(...(await moDunChiSo(env, ctx, q, nhom, ng)))   // thẻ của module cắm thêm
  return the
}
/** Chuông thông báo: các thẻ đang vàng/đỏ thuộc sự kiện đã bật mà vai trò của người xem được nhận. */
export async function thongBao(env, ctx, q) {
  const cfg = chuanHoaThongBao((await docCauHinh(env, ctx.tid))['thong-bao']), vt = q.vai_tro?.ma
  const nhan = (k) => cfg.su_kien[k]?.bat && cfg.su_kien[k].kenh.includes('app') && (q.chu || cfg.su_kien[k].vai_tro.includes(vt))
  const the = [...await chiSo(env, ctx, q, 'tong-quan', 'ro-da'), ...(coQuyen(q, 'ung-tien') ? [] : [])]
  const MAP = { andon: 'andon', 'ton-day': 'ton-day', 'cong-no': 'cong-no', lenh: 'lenh-tre', may: 'may', 'gia-cong': 'gia-cong', ung: 'ung-luong' }
  const items = the.filter((t) => t.canh && MAP[t.k] && nhan(MAP[t.k])).map((t) => ({ k: MAP[t.k], muc: t.mau === 'do' ? 'cao' : 'thuong', tieu_de: SU_KIEN.find((s) => s[0] === MAP[t.k])[1], noi_dung: t.canh, to: t.to }))
  if (nhan('cho-duyet')) { const d = await one(env, "SELECT COUNT(*) AS n FROM sx_duyet WHERE tenant_id=? AND deleted=0 AND trang_thai='cho' AND loai<>'ung-luong'", ctx.tid); if (d?.n) items.push({ k: 'cho-duyet', muc: 'thuong', tieu_de: 'Phiếu chờ duyệt', noi_dung: `${d.n} phiếu chờ duyệt`, to: '/owner/ung-tien' }) }
  if (nhan('het-han')) { const h = await hetHan(env, ctx, q), qua = h.filter((x) => x.muc === 'qua-han').length; if (h.length) items.push({ k: 'het-han', muc: qua ? 'cao' : 'thuong', tieu_de: 'Hồ sơ / giấy tờ sắp hết hạn', noi_dung: `${qua ? qua + ' đã quá hạn · ' : ''}${h.length - qua} sắp đến hạn (đầu tiên: ${h[0].nhom} – ${h[0].ten})`, to: '/owner/ho-so-pl/het-han' }) }
  return items
}
