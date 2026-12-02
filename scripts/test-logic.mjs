// Kiểm thử nhanh logic dùng chung (không cần máy chủ). Chạy trong npm run check.
import assert from 'node:assert/strict'
import { tinhCong, coChamCong, gopTheoLoaiMa, soGiaCong, tieuHao, tinhLuong, tieuHaoTheoSp, kgThanhPham, dayTheoLoaiMa, binhQuanDiDong } from '../shared/sx-logic.js'
import { NGANH, nganhOf } from '../shared/nganh/index.js'
import { tyLeMang } from '../shared/quyen.js'
import { phanBoChung, tinhKqkd, khauHaoThang, conLaiTaiSan } from '../shared/kqkd.js'
import { mauChiTieu } from '../shared/dot-cuoi.js'
import { hangMucBat } from '../shared/nganh/index.js'
import { docXmlHoaDon, docQrHoaDon, tinhVat, dongKeToan } from '../shared/hoa-don.js'
import { readFileSync } from 'node:fs'
let n = 0; const t = (ten, f) => { f(); n++; console.log('ĐẠT', ten) }
t('hạng mục bật: mặc định mọi gói, lọc theo cấu hình, bỏ id lạ', () => { assert.equal(hangMucBat({}).length, Object.keys(NGANH).length); assert.deepEqual(hangMucBat({ bat: ['sale', 'khong-co'] }).map((h) => h.id), ['sale']) })
t('công: 07:00–17:00 = 1 công', () => assert.equal(tinhCong('07:00', '17:00'), 1))
t('công: 07:00–11:00 = 0,5 công', () => assert.equal(tinhCong('07:00', '11:00'), 0.5))
t('chấm công không GPS bị gắn cờ', () => assert.ok(coChamCong('vao', '07:00', { bat_dau: '07:00', ket_thuc: '17:00' }, null, null).co.includes('khong-gps')))
t('gộp tồn theo loại mạ', () => assert.equal(gopTheoLoaiMa([{ loai_ma: 'ĐP', ton_kg: 1, gia_tri: 2 }, { loai_ma: 'ĐP', ton_kg: 2, gia_tri: 3 }])[0].ton_kg, 3))
t('sổ gia công báo thiếu', () => assert.equal(soGiaCong([{ ma_day: 'A', loai: 'nhan', kg: 1 }, { ma_day: 'A', loai: 'dung', kg: 2 }])[0].canh_bao, 'thieu'))
t('tiêu hao theo định mức', () => assert.equal(tieuHao([{ vai_tro: 'luoi', kg_dv: 10, hao_hut_pct: 0, ma_day: 'A' }], 5)[0].kg, 50))
t('gói ngành rọ đá có quy tắc lưới hàn', () => assert.ok(nganhOf('ro-da')?.kiemTraSanPham({ ma: 'LH-4.0-100x100-ĐP', ten: 'x', nhom: 'Lưới hàn' })))
t('mọi gói ngành có id + tên', () => Object.values(NGANH).forEach((g) => assert.ok(g.id && g.ten)))
t('lương sx = công + sản lượng theo kg', () => { const r = tinhLuong({ nv: { kieu_luong: 'sx', luong_ngay: 300000 }, cong: 2, sanLuong: [{ ngay: '2026-12-02', cong_doan_id: 'c1', kg_can: 100, sl_dat: 4 }], donGia: [{ cong_doan_id: 'c1', don_vi: 'kg', don_gia: 500, tu_ngay: '2026-01-01' }] }); assert.equal(r.tien_cong, 600000); assert.equal(r.tien_sl, 50000) })
t('lương cố định chia theo công / 26', () => assert.equal(tinhLuong({ nv: { kieu_luong: 'co-dinh', luong_co_ban: 7800000 }, cong: 13 }).co_ban, 3900000))
t('sale = lương cứng + hoa hồng', () => assert.equal(tinhLuong({ nv: { kieu_luong: 'sale', luong_co_ban: 5200000, hoa_hong_pct: 2 }, cong: 26, doanhSo: 100000000 }).tong_thu_nhap, 7200000))
t('BHXH chỉ trừ khi bật', () => { const nv = { kieu_luong: 'co-dinh', luong_co_ban: 1000, bhxh_luong: 1000000 }; assert.equal(tinhLuong({ nv, cong: 26 }).bhxh, 0); assert.equal(tinhLuong({ nv, cong: 26, cfg: { bhxh: true } }).bhxh, 105000) })
t('ứng trừ vào thực lĩnh', () => assert.equal(tinhLuong({ nv: { kieu_luong: 'co-dinh', luong_co_ban: 2600000 }, cong: 26, ung: [{ so_tien: 600000 }] }).thuc_linh, 2000000))
// Ví dụ tính của Excel xưởng (dac-ta 07_VI_DU_TINH)
const QC02 = [{ vai_tro: 'luoi', ma_day: 'DV_27_DP', kg_dv: 9.9 * 1.1885, hao_hut_pct: 2 }, { vai_tro: 'vien', ma_day: 'DV_34_DP', kg_dv: 1.44 * 1.1885, hao_hut_pct: 2 }, { vai_tro: 'buoc', ma_day: 'DV_22_DP', kg_dv: 0.2 * 1.1885, hao_hut_pct: 2 }]
t('Excel VD03: 200 rọ 2x1x1 → 2.743,0 kg TP', () => assert.equal(Math.round(kgThanhPham(200, { kg_dv: 13.715 }) * 10) / 10, 2743))
t('Excel VD03: dây tiêu hao 2.797,9 kg (hao hụt 2%)', () => assert.equal(Math.round(tieuHaoTheoSp(QC02, 200, { kg_dv: 13.715, hao_hut_pct: 2 }).reduce((a, x) => a + x.kg, 0) * 10) / 10, 2797.9))
t('Excel: SP mạ NN dùng dây NN cùng cỡ', () => assert.equal(dayTheoLoaiMa({ ma: 'DV_27_DP', loai_ma: 'ĐP', duong_kinh_mm: 2.7 }, 'NN', [{ ma: 'DV_27_NN', loai_ma: 'NN', duong_kinh_mm: 2.7 }]).ma, 'DV_27_NN'))
t('Excel: thép khung không đổi theo loại mạ SP', () => assert.equal(dayTheoLoaiMa({ ma: 'DV_Phi6', loai_ma: 'Thép đen', duong_kinh_mm: 6 }, 'BN', []).ma, 'DV_Phi6'))
t('Excel VD01: giá BQ di động 19.721,67', () => { const r = binhQuanDiDong([{ loai: 'nhap', kg: 5000, don_gia: 19866 }], { ton_kg: 1000, gia_bq: 19000 }); const g = r.gia_bq ?? r.at?.(-1)?.gia_bq_sau ?? r; assert.ok(Math.abs(Number(g.gia_bq ?? g) - 19721.67) < 1, JSON.stringify(r)) })
t('hạng mục: NV ["a","b"] chia đều', () => assert.deepEqual(tyLeMang('["ro-da","nhap-khau"]'), [['ro-da', 0.5], ['nhap-khau', 0.5]]))
t('hạng mục: NV {"ro-da":60,"nhap-khau":40} chia theo %', () => assert.deepEqual(tyLeMang({ 'ro-da': 60, 'nhap-khau': 40 }), [['ro-da', 0.6], ['nhap-khau', 0.4]]))
t('phân bổ chi phí chung 70/30 (lỗ chung 10tr)', () => { const r = phanBoChung(-10_000_000, { 'ro-da': 70, 'nhap-khau': 30 }); assert.deepEqual(r, { theoMang: { 'ro-da': 7_000_000, 'nhap-khau': 3_000_000 }, conLaiPct: 0 }) })
t('KQKD trừ chi phí chung phân bổ', () => assert.equal(tinhKqkd({ dt_ban: 100, gia_von: 50, cp_chung_pb: 20 }, 0).lntt, 30))
t('hoá đơn XML: đầu, người bán/mua, dòng (bỏ ghi chú, chiết khấu âm), tổng', () => { const h = docXmlHoaDon(readFileSync(new URL('./mau/hoa-don-mau.xml', import.meta.url), 'utf8')); assert.equal(h.ky_hieu, 'C26TAA'); assert.equal(h.so, '123'); assert.equal(h.ngay, '2026-11-28'); assert.equal(h.ban.mst, '0109999999'); assert.equal(h.ban.ten, 'CÔNG TY THÉP MẪU & CỘNG SỰ'); assert.equal(h.dong.length, 3); assert.equal(h.dong[2].thanh_tien, -500000); assert.equal(h.dong[2].tien_thue, -50000); assert.equal(h.tien_thue, 2030000); assert.equal(h.tong, 22530000); assert.equal(h.ma_cqt, '00A1B2C3D4E5F6'); assert.equal(h.theo_suat.length, 2) })
t('hoá đơn XML: không phải hoá đơn → lỗi', () => assert.ok(docXmlHoaDon('<a>x</a>').err))
t('hoá đơn XML: tiền tố namespace', () => assert.equal(docXmlHoaDon(readFileSync(new URL('./mau/hoa-don-mau.xml', import.meta.url), 'utf8').replace(/<(\/?)(\w+)/g, '<$1inv:$2')).so, '123'))
t('QR hoá đơn: MST|ký hiệu|số|ngày|tổng', () => assert.deepEqual(docQrHoaDon('0109999999|1|C26TAA|123|20261128|22530000'), { mst_ban: '0109999999', ky_hieu: 'C26TAA', so: '123', ngay: '2026-11-28', tong: 22530000 }))
t('QR hoá đơn: đường dẫn tra cứu', () => { const q = docQrHoaDon('https://tracuu.vd.vn/?mst=0109999999&khhdon=C26TAA&shdon=00123&tong=1000'); assert.equal(q.mst_ban, '0109999999'); assert.equal(q.so, '123'); assert.equal(q.tong, 1000) })
t('VAT tạm tính = ra − vào theo thuế suất', () => { const v = tinhVat([{ thue_suat: '10%', tien_hang: 100, tien_thue: 10 }, { thue_suat: '8%', tien_hang: 50, tien_thue: 4 }], [{ thue_suat: '10%', tien_hang: 30, tien_thue: 3 }]); assert.equal(v.chenh, 11); assert.deepEqual(v.ra.map((r) => r.thue_suat), ['10%', '8%']) })
t('xuất MISA: ngày dd/mm/yyyy, thuế suất số', () => { const r = dongKeToan('misa', { ngay: '2026-11-28', thue_suat: '10%', so_ct: 'X', ten_hang: 'A' }); assert.equal(r[0], '28/11/2026'); assert.equal(r[13], 10) })
t('chỉ tiêu thu: theo tiến độ tháng (50% tháng, đạt 45% KH = vàng với ngưỡng 90)', () => { assert.equal(mauChiTieu('dt', 100, 50, 0.5).mau, 'xanh'); assert.equal(mauChiTieu('dt', 100, 45, 0.5).mau, 'vang'); assert.equal(mauChiTieu('dt', 100, 30, 0.5).mau, 'do'); assert.equal(mauChiTieu('dt', 100, 45, 0.5).du_kien, 90) })
t('chỉ tiêu chi: ≤100% xanh, ≤110% vàng, vượt đỏ', () => { assert.equal(mauChiTieu('cp_quan_ly', 100, 100, 0.3).mau, 'xanh'); assert.equal(mauChiTieu('cp_quan_ly', 100, 108, 0.3).mau, 'vang'); assert.equal(mauChiTieu('cp_quan_ly', 100, 120, 0.3).mau, 'do') })
t('thanh lý: khấu hao đến hết tháng thanh lý rồi dừng; lãi = giá bán − còn lại', () => { const d = { von: 1200, ngay_bat_dau: '2026-01-01', so_thang_khau_hao: 12, trang_thai: 'thanh-ly', ngay_thanh_ly: '2026-06-15', gia_thanh_ly: 700 }; assert.equal(khauHaoThang(d, '2026-06'), 100); assert.equal(khauHaoThang(d, '2026-07'), 0); const r = conLaiTaiSan(d, '2026-09'); assert.equal(r.luy_ke, 600); assert.equal(r.lai_thanh_ly, 100) })
console.log(`${n} kiểm thử logic đạt`)
