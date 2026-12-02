// CẢNH BÁO NHẬP LIỆU (đợt giám sát) – chuyển 113 cảnh báo của file Excel đặc tả (sheet 08_CANH_BAO) sang luật chạy trên dữ liệu thật.
// Phần lớn lỗi Excel (sai mã, khách/NCC chưa có trong danh mục, thiếu tài khoản, số tiền âm…) app đã CHẶN ngay khi nhập (ô chọn + kiểm tra máy chủ);
// ở đây chỉ còn các cảnh báo "cho lưu nhưng tô đỏ". Mỗi luật: quyền xem mục + phạm vi hạng mục; trả tối đa 20 dòng ví dụ + đường dẫn sửa.
import { coQuyen } from '../shared/quyen.js'
import { all } from './db.js'
import { gioVN } from './nhan-su.js'
import { sqlCot, sqlQuaNv } from './pham-vi.js'
import { soGcDayDu } from './gia-cong.js'
import { giaVonDv } from './kqkd.js'
import { giaThanh } from './gia-thanh.js'

const VD = 20
export async function canhBao(env, ctx, q) {
  const { tid, pv } = ctx, vn = gioVN(ctx.now), hom = vn.ngay, nam = hom.slice(0, 4), xem = (m) => coQuyen(q, m), out = []
  const luat = async (k, muc, mau, tieu_de, xu_ly, to, fn) => { if (!xem(muc)) return; try { const ds = await fn(); if (ds.length) out.push({ k, mau, tieu_de, xu_ly, to, so: ds.length, vd: ds.slice(0, VD) }) } catch (e) { console.error('canh-bao', k, e && e.message) } }
  const [fd, ad] = sqlCot(pv, 'nganh_id')
  await luat('day-am', 'kho-day', 'do', 'Âm dây trong kho', 'Kiểm tra ngày nhập dây / nhận dây gia công ghi SAU ngày sản xuất', '/owner/kho-day',
    async () => (await all(env, `SELECT id, ma, ton_kg FROM sx_ma_day WHERE tenant_id=? AND deleted=0 AND ton_kg < -0.05${fd}`, tid, ...ad)).map((r) => ({ id: r.id, ma: r.ma, mo_ta: `Tồn ${r.ton_kg.toFixed(1)} kg` })))
  await luat('nhap-day-ncc', 'kho-day', 'vang', 'Phiếu nhập dây chưa chọn nhà cung cấp', 'Sửa phiếu, chọn NCC – không thì chưa tính công nợ phải trả', '/owner/kho-day/lich-su',
    async () => (await all(env, `SELECT id, so, ngay, kg FROM sx_kho_day_phieu WHERE tenant_id=? AND deleted=0 AND loai='nhap' AND ncc_id IS NULL AND nguon='tay'${fd} ORDER BY ngay DESC`, tid, ...ad)).map((r) => ({ id: r.id, ma: r.so, ngay: r.ngay, mo_ta: `${r.kg} kg` })))
  await luat('xuat-thieu-gia', 'thanh-pham', 'do', 'Phiếu xuất bán thiếu đơn giá', 'Nhập đơn giá trên đơn / phiếu – chưa tính doanh thu, công nợ khách', '/owner/thanh-pham/lich-su',
    async () => (await all(env, `SELECT p.id, p.so, p.ngay, sp.ma FROM sx_kho_tp_phieu p JOIN sx_san_pham sp ON sp.id=p.san_pham_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai='xuat' AND COALESCE(p.don_gia,0)=0${sqlCot(pv, 'p.nganh_id')[0]} ORDER BY p.ngay DESC`, tid, ...ad)).map((r) => ({ id: r.id, ma: r.so, ngay: r.ngay, mo_ta: r.ma })))
  await luat('mua-thieu-gia', 'thanh-pham', 'vang', 'Nhập hàng mua về chưa có giá vốn', 'Nhập giá mua trên phiếu nhập – không thì giá vốn = 0, chưa tính nợ NCC', '/owner/thanh-pham/lich-su',
    async () => (await all(env, `SELECT p.id, p.so, p.ngay, sp.ma FROM sx_kho_tp_phieu p JOIN sx_san_pham sp ON sp.id=p.san_pham_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai='nhap' AND p.lenh_id IS NULL AND COALESCE(p.gia_von,0)=0${sqlCot(pv, 'p.nganh_id')[0]} ORDER BY p.ngay DESC`, tid, ...ad)).map((r) => ({ id: r.id, ma: r.so, ngay: r.ngay, mo_ta: r.ma })))
  await luat('ban-chua-gia-von', 'thanh-pham', 'vang', 'Bán hàng mua ngoài / nhập khẩu nhưng chưa có phiếu mua – giá vốn = 0', 'Lập phiếu nhập hàng mua (có giá) hoặc khai giá vốn tham khảo ở Danh mục mã hàng', '/owner/danh-muc-hang',
    async () => { const gv = await giaVonDv(env, tid, hom); return (await all(env, `SELECT DISTINCT sp.id, sp.ma, sp.ten FROM sx_kho_tp_phieu p JOIN sx_san_pham sp ON sp.id=p.san_pham_id WHERE p.tenant_id=? AND p.deleted=0 AND p.loai='xuat' AND COALESCE(sp.nguon,'tu-sx')<>'tu-sx'${sqlCot(pv, 'p.nganh_id')[0]}`, tid, ...ad)).filter((r) => gv[r.id + '|0'] == null).map((r) => ({ id: r.id, ma: r.ma, mo_ta: r.ten })) })
  await luat('tp-am', 'thanh-pham', 'do', 'Bán / trả vượt tồn thành phẩm', 'Kiểm tra ngày sản xuất / mua / trả gia công trước ngày bán', '/owner/thanh-pham',
    async () => (await all(env, `SELECT sp.id, sp.ma, SUM(CASE p.loai WHEN 'nhap' THEN p.so_luong ELSE -p.so_luong END) AS ton FROM sx_kho_tp_phieu p JOIN sx_san_pham sp ON sp.id=p.san_pham_id WHERE p.tenant_id=? AND p.deleted=0${sqlCot(pv, 'p.nganh_id')[0]} GROUP BY sp.id HAVING ton < -1e-9`, tid, ...ad)).map((r) => ({ id: r.id, ma: r.ma, mo_ta: `Tồn ${r.ton}` })))
  // Ngày tương lai / khác năm (Excel THU_CHI: "Ngày khác năm X – kiểm tra lại năm")
  const BANG_NGAY = [['thu-chi', 'sx_thu_chi', 'so', '/owner/thu-chi'], ['kho-day', 'sx_kho_day_phieu', 'so', '/owner/kho-day/lich-su'], ['thanh-pham', 'sx_kho_tp_phieu', 'so', '/owner/thanh-pham/lich-su'], ['don-hang', 'sx_don_hang', 'so', '/owner/don-hang']]
  await luat('ngay-tuong-lai', 'tong-quan', 'vang', 'Chứng từ ghi ngày trong tương lai', 'Kiểm tra lại ngày chứng từ', '/owner/giam-sat/canh-bao', async () => {
    const ds = []; for (const [muc, t, c, to] of BANG_NGAY) if (xem(muc)) ds.push(...(await all(env, `SELECT id, ${c} AS ma, ngay FROM ${t} WHERE tenant_id=? AND deleted=0 AND ngay>?${fd} ORDER BY ngay DESC LIMIT 50`, tid, hom, ...ad)).map((r) => ({ ...r, mo_ta: muc, to }))); return ds })
  await luat('ngay-khac-nam', 'thu-chi', 'vang', `Phiếu thu chi mới ghi nhưng ngày khác năm ${nam}`, 'Kiểm tra lại năm của ngày chứng từ', '/owner/thu-chi',
    async () => (await all(env, `SELECT id, so AS ma, ngay FROM sx_thu_chi WHERE tenant_id=? AND deleted=0 AND substr(ngay,1,4)<>? AND updated_at>?${fd} ORDER BY updated_at DESC`, tid, nam, ctx.now - 30 * 864e5, ...ad)).map((r) => ({ ...r, mo_ta: 'Ghi trong 30 ngày qua' })))
  await luat('sl-thieu-gio', 'lenh-sx', 'vang', 'Báo sản lượng tháng này thiếu giờ làm', 'Nhập giờ làm khi báo sản lượng – giá thành / lương chia theo lệnh mới đúng', '/owner/bao-cao/ai-lam-gi',
    async () => (await all(env, `SELECT s.id, l.so AS ma, s.ngay, n.ten FROM sx_san_luong s JOIN sx_lenh l ON l.id=s.lenh_id LEFT JOIN sx_nhan_vien n ON n.id=s.nhan_vien_id WHERE s.tenant_id=? AND s.deleted=0 AND substr(s.ngay,1,7)=? AND s.gio_lam IS NULL${sqlCot(pv, 's.nganh_id')[0]} ORDER BY s.ngay DESC`, tid, vn.thang, ...ad)).map((r) => ({ id: r.id, ma: r.ma, ngay: r.ngay, mo_ta: r.ten || '' })))
  const [fq, aq] = sqlQuaNv(pv, 'c.nhan_vien_id')
  await luat('cc-thieu-ra', 'cham-cong', 'vang', 'Chấm công có giờ vào, chưa có giờ ra', 'Bổ sung giờ ra (chấm công tay) – công chưa được tính', '/owner/cham-cong',
    async () => (await all(env, `SELECT c.id, n.ten AS ma, c.ngay FROM sx_cham_cong c JOIN sx_nhan_vien n ON n.id=c.nhan_vien_id WHERE c.tenant_id=? AND c.deleted=0 AND c.vao IS NOT NULL AND c.ra IS NULL AND c.cong IS NULL AND c.ngay<?${fq} ORDER BY c.ngay DESC`, tid, hom, ...aq)).map((r) => ({ ...r, mo_ta: 'Thiếu giờ ra' })))
  await luat('lenh-tre', 'lenh-sx', 'do', 'Lệnh sản xuất quá hạn chưa xong', 'Cập nhật tiến độ / dời hạn / đóng lệnh', '/owner/lenh-sx',
    async () => (await all(env, `SELECT id, so AS ma, han_hoan_thanh AS ngay FROM sx_lenh WHERE tenant_id=? AND deleted=0 AND han_hoan_thanh IS NOT NULL AND han_hoan_thanh<? AND trang_thai NOT IN ('hoan-thanh','huy')${fd} ORDER BY han_hoan_thanh`, tid, hom, ...ad)).map((r) => ({ ...r, mo_ta: 'Quá hạn' })))
  await luat('gia-cong', 'gia-cong', 'do', 'Dây gia công của khách: thiếu / trả vượt', 'Ghi kg dây cân lúc khách giao / thu thêm dây / kiểm tra ngày nhận dây', '/owner/gia-cong/so',
    async () => (await soGcDayDu(env, tid, null)).filter((r) => r.canh_bao === 'thieu' || r.canh_bao === 'thieu-cho-lenh' || r.canh_bao === 'du').map((r) => ({ id: r.khach_id + r.ma_day_id, ma: r.khach, mo_ta: `${r.ma_day}: ${r.canh_bao === 'du' ? 'trả vượt / còn dư' : 'thiếu'} ${Math.abs(r.con_lai).toFixed(1)} kg` })))
  await luat('day-vuot-dm', 'lenh-sx', 'do', 'Dây thực tế vượt định mức theo lệnh (> 5%)', 'Kiểm tra phiếu xuất dây, phế, cân lại – xem Báo cáo › Giá thành', '/owner/bao-cao/gia-thanh', async () => {
    const r = await giaThanh(env, ctx, vn.thang, 'lenh'); if (r.err) return []
    return r.items.filter((o) => o.dm_day > 0 && o.tt_day > o.dm_day * 1.05).map((o) => ({ id: o.key, ma: o.lenh, mo_ta: `${o.san_pham}: dây +${Math.round(((o.tt_day - o.dm_day) / o.dm_day) * 1000) / 10}% so định mức` })) })
  const thu = { do: 0, vang: 1 }
  out.sort((a, b) => thu[a.mau] - thu[b.mau] || b.so - a.so)
  return { items: out, do: out.filter((x) => x.mau === 'do').reduce((s, x) => s + x.so, 0), vang: out.filter((x) => x.mau === 'vang').reduce((s, x) => s + x.so, 0), luc: hom }
}
