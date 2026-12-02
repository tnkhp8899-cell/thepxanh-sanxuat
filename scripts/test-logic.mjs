// Kiểm thử nhanh logic dùng chung (không cần máy chủ). Chạy trong npm run check.
import assert from 'node:assert/strict'
import { tinhCong, coChamCong, gopTheoLoaiMa, soGiaCong, tieuHao } from '../shared/sx-logic.js'
import { NGANH, nganhOf } from '../shared/nganh/index.js'
let n = 0; const t = (ten, f) => { f(); n++; console.log('ĐẠT', ten) }
t('công: 07:00–17:00 = 1 công', () => assert.equal(tinhCong('07:00', '17:00'), 1))
t('công: 07:00–11:00 = 0,5 công', () => assert.equal(tinhCong('07:00', '11:00'), 0.5))
t('chấm công không GPS bị gắn cờ', () => assert.ok(coChamCong('vao', '07:00', { bat_dau: '07:00', ket_thuc: '17:00' }, null, null).co.includes('khong-gps')))
t('gộp tồn theo loại mạ', () => assert.equal(gopTheoLoaiMa([{ loai_ma: 'MK', ton_kg: 1, gia_tri: 2 }, { loai_ma: 'MK', ton_kg: 2, gia_tri: 3 }])[0].ton_kg, 3))
t('sổ gia công báo thiếu', () => assert.equal(soGiaCong([{ ma_day: 'A', loai: 'nhan', kg: 1 }, { ma_day: 'A', loai: 'dung', kg: 2 }])[0].canh_bao, 'thieu'))
t('tiêu hao theo định mức', () => assert.equal(tieuHao([{ vai_tro: 'luoi', kg_dv: 10, hao_hut_pct: 0, ma_day: 'A' }], 5)[0].kg, 50))
t('gói ngành rọ đá có quy tắc lưới hàn', () => assert.ok(nganhOf('ro-da')?.kiemTraSanPham({ ma: 'LH-4.0-100x100-ĐP', ten: 'x', nhom: 'Lưới hàn' })))
t('mọi gói ngành có id + tên', () => Object.values(NGANH).forEach((g) => assert.ok(g.id && g.ten)))
console.log(`${n} kiểm thử logic đạt`)
