// DỮ LIỆU MẪU cho bản khung (rọ đá / thảm đá / lưới hàn). Số liệu minh hoạ, KHÔNG phải số thật của công ty.
// Định mức, mã dây, quy cách thật sẽ nạp từ file Excel quy trình của anh Phong (docs/PHAN-TICH-EXCEL.md).
import { maDay } from '../../../shared/sx-logic.js'

export const SAMPLE_NOTE = 'Dữ liệu mẫu để duyệt giao diện – không phải số liệu thật.'

export interface MaDay { id: string; ma: string; dk: number; loai_ma: string; nhom: 'day' | 'thep-khung'; min: number }
export const MA_DAY: MaDay[] = [
  { id: 'd1', ma: maDay(2.7, 'MK'), dk: 2.7, loai_ma: 'MK', nhom: 'day', min: 3000 },
  { id: 'd2', ma: maDay(3.4, 'MK'), dk: 3.4, loai_ma: 'MK', nhom: 'day', min: 1500 },
  { id: 'd3', ma: maDay(2.2, 'MK'), dk: 2.2, loai_ma: 'MK', nhom: 'day', min: 800 },
  { id: 'd4', ma: maDay(2.7, 'PVC'), dk: 2.7, loai_ma: 'PVC', nhom: 'day', min: 2000 },
  { id: 'd5', ma: maDay(3.4, 'PVC'), dk: 3.4, loai_ma: 'PVC', nhom: 'day', min: 800 },
  { id: 'd6', ma: maDay(2.2, 'PVC'), dk: 2.2, loai_ma: 'PVC', nhom: 'day', min: 400 },
  { id: 'd7', ma: maDay(4.0, 'ĐP'), dk: 4.0, loai_ma: 'ĐP', nhom: 'day', min: 2000 },
]
export type PhieuDay = { id: string; so: string; ngay: string; loai: 'nhap' | 'xuat' | 'dieu-chinh'; ma_day: string; kg: number; don_gia?: number; doi_tac?: string; ghi_chu?: string }
export const PHIEU_DAY: PhieuDay[] = [
  { id: 'p1', so: 'PN-2612-001', ngay: '2026-12-01', loai: 'nhap', ma_day: 'D2.7-MK', kg: 8000, don_gia: 21500, doi_tac: 'Nhà cung cấp mẫu A' },
  { id: 'p2', so: 'PN-2612-002', ngay: '2026-12-01', loai: 'nhap', ma_day: 'D3.4-MK', kg: 3000, don_gia: 21200, doi_tac: 'Nhà cung cấp mẫu A' },
  { id: 'p3', so: 'PN-2612-003', ngay: '2026-12-01', loai: 'nhap', ma_day: 'D2.2-MK', kg: 1200, don_gia: 22800, doi_tac: 'Nhà cung cấp mẫu A' },
  { id: 'p4', so: 'PN-2612-004', ngay: '2026-12-01', loai: 'nhap', ma_day: 'D2.7-PVC', kg: 5000, don_gia: 27500, doi_tac: 'Nhà cung cấp mẫu B' },
  { id: 'p5', so: 'PN-2612-005', ngay: '2026-12-01', loai: 'nhap', ma_day: 'D3.4-PVC', kg: 1500, don_gia: 27000, doi_tac: 'Nhà cung cấp mẫu B' },
  { id: 'p6', so: 'PN-2612-006', ngay: '2026-12-01', loai: 'nhap', ma_day: 'D2.2-PVC', kg: 600, don_gia: 28500, doi_tac: 'Nhà cung cấp mẫu B' },
  { id: 'p7', so: 'PN-2612-007', ngay: '2026-12-01', loai: 'nhap', ma_day: 'D4.0-ĐP', kg: 6000, don_gia: 17800, doi_tac: 'Nhà cung cấp mẫu C' },
  { id: 'p8', so: 'PN-2612-008', ngay: '2026-12-02', loai: 'nhap', ma_day: 'D2.7-MK', kg: 4000, don_gia: 22100, doi_tac: 'Nhà cung cấp mẫu A' },
  { id: 'p9', so: 'XSX-2612-001', ngay: '2026-12-02', loai: 'xuat', ma_day: 'D2.7-MK', kg: 2205, ghi_chu: 'Dây lưới – LSX-2612-001 (tự tách theo định mức)' },
  { id: 'p10', so: 'XSX-2612-001', ngay: '2026-12-02', loai: 'xuat', ma_day: 'D3.4-MK', kg: 441, ghi_chu: 'Dây viền – LSX-2612-001' },
  { id: 'p11', so: 'XSX-2612-001', ngay: '2026-12-02', loai: 'xuat', ma_day: 'D2.2-MK', kg: 126, ghi_chu: 'Dây buộc – LSX-2612-001' },
]

export interface QuyCach { id: string; ma: string; ten: string; nhom: 'ro-da' | 'tham-da' | 'luoi-han'; kt: string; mat: string; luoi: number; vien: number; buoc: number; loai_ma: string }
export const QUY_CACH: QuyCach[] = [
  { id: 'q1', ma: 'RD-2x1x1-8x10-MK', ten: 'Rọ đá 2×1×1 m, mắt 8×10', nhom: 'ro-da', kt: '2×1×1 m', mat: '8×10 cm', luoi: 2.7, vien: 3.4, buoc: 2.2, loai_ma: 'MK' },
  { id: 'q2', ma: 'RD-2x1x0.5-8x10-MK', ten: 'Rọ đá 2×1×0,5 m, mắt 8×10', nhom: 'ro-da', kt: '2×1×0,5 m', mat: '8×10 cm', luoi: 2.7, vien: 3.4, buoc: 2.2, loai_ma: 'MK' },
  { id: 'q3', ma: 'RD-2x1x1-8x10-PVC', ten: 'Rọ đá 2×1×1 m bọc PVC, mắt 8×10', nhom: 'ro-da', kt: '2×1×1 m', mat: '8×10 cm', luoi: 2.7, vien: 3.4, buoc: 2.2, loai_ma: 'PVC' },
  { id: 'q4', ma: 'TD-6x2x0.3-6x8-PVC', ten: 'Thảm đá 6×2×0,3 m bọc PVC, mắt 6×8', nhom: 'tham-da', kt: '6×2×0,3 m', mat: '6×8 cm', luoi: 2.7, vien: 3.4, buoc: 2.2, loai_ma: 'PVC' },
  { id: 'q5', ma: 'LH-4.0-100x100-ĐP', ten: 'Lưới hàn Ø4.0 ô 100×100 (đen)', nhom: 'luoi-han', kt: 'theo tấm', mat: '100×100 mm', luoi: 4.0, vien: 0, buoc: 0, loai_ma: 'ĐP' },
]
/** Định mức kg / 1 đơn vị sản phẩm, tách theo vai trò dây (MẪU). */
export const DINH_MUC: Record<string, { vai_tro: string; ma_day: string; kg_dv: number; hao_hut_pct?: number }[]> = {
  q1: [{ vai_tro: 'luoi', ma_day: 'D2.7-MK', kg_dv: 10.5, hao_hut_pct: 1.5 }, { vai_tro: 'vien', ma_day: 'D3.4-MK', kg_dv: 2.1 }, { vai_tro: 'buoc', ma_day: 'D2.2-MK', kg_dv: 0.6 }],
  q2: [{ vai_tro: 'luoi', ma_day: 'D2.7-MK', kg_dv: 7.4, hao_hut_pct: 1.5 }, { vai_tro: 'vien', ma_day: 'D3.4-MK', kg_dv: 1.6 }, { vai_tro: 'buoc', ma_day: 'D2.2-MK', kg_dv: 0.4 }],
  q3: [{ vai_tro: 'luoi', ma_day: 'D2.7-PVC', kg_dv: 11.8, hao_hut_pct: 2 }, { vai_tro: 'vien', ma_day: 'D3.4-PVC', kg_dv: 2.4 }, { vai_tro: 'buoc', ma_day: 'D2.2-PVC', kg_dv: 0.7 }],
  q4: [{ vai_tro: 'luoi', ma_day: 'D2.7-PVC', kg_dv: 38.5, hao_hut_pct: 2 }, { vai_tro: 'vien', ma_day: 'D3.4-PVC', kg_dv: 6.2 }, { vai_tro: 'buoc', ma_day: 'D2.2-PVC', kg_dv: 1.8 }],
  q5: [{ vai_tro: 'luoi', ma_day: 'D4.0-ĐP', kg_dv: 1, hao_hut_pct: 1 }],
}
export interface CongDoan { id: string; ma: string; ten: string; thu_tu: number; nhom_sp: string; may: string; nang_suat: string }
/** Danh sách công đoạn MẪU – cấu hình được, sẽ thay bằng quy trình trong Excel. */
export const CONG_DOAN: CongDoan[] = [
  { id: 'c1', ma: 'CD01', ten: 'Chuẩn bị / nắn dây', thu_tu: 1, nhom_sp: 'Rọ đá, thảm đá', may: 'Máy nắn dây', nang_suat: '—' },
  { id: 'c2', ma: 'CD02', ten: 'Đan lưới (xoắn kép)', thu_tu: 2, nhom_sp: 'Rọ đá, thảm đá', may: 'Máy đan lưới', nang_suat: '—' },
  { id: 'c3', ma: 'CD03', ten: 'Cắt tấm & viền biên', thu_tu: 3, nhom_sp: 'Rọ đá, thảm đá', may: 'Máy viền', nang_suat: '—' },
  { id: 'c4', ma: 'CD04', ten: 'Ghép, buộc thành rọ', thu_tu: 4, nhom_sp: 'Rọ đá, thảm đá', may: 'Thủ công', nang_suat: '—' },
  { id: 'c5', ma: 'CD05', ten: 'Hàn lưới', thu_tu: 2, nhom_sp: 'Lưới hàn', may: 'Máy hàn lưới', nang_suat: '—' },
  { id: 'c6', ma: 'CD06', ten: 'Kiểm tra, cân & đóng kiện', thu_tu: 9, nhom_sp: 'Tất cả', may: 'Cân bàn', nang_suat: '—' },
]
export type TrangThai = 'moi' | 'da-duyet' | 'dang-sx' | 'tam-dung' | 'hoan-thanh' | 'huy'
export const TT_LABEL: Record<TrangThai, [string, string]> = { moi: ['Mới', 'pill-mute'], 'da-duyet': ['Đã duyệt', 'pill-info'], 'dang-sx': ['Đang SX', 'pill-warn'], 'tam-dung': ['Tạm dừng', 'pill-bad'], 'hoan-thanh': ['Hoàn thành', 'pill-ok'], huy: ['Huỷ', 'pill-mute'] }
export interface Lenh { id: string; so: string; quy_cach: string; so_luong: number; da_lam: number; bat_dau: string; han: string; trang_thai: TrangThai; uu_tien: 'thuong' | 'cao' | 'khan'; don: string; gia_cong?: string }
export const LENH: Lenh[] = [
  { id: 'l1', so: 'LSX-2612-001', quy_cach: 'q1', so_luong: 400, da_lam: 210, bat_dau: '2026-12-01', han: '2026-12-05', trang_thai: 'dang-sx', uu_tien: 'cao', don: 'DH-2611-018' },
  { id: 'l2', so: 'LSX-2612-002', quy_cach: 'q3', so_luong: 250, da_lam: 0, bat_dau: '2026-12-03', han: '2026-12-08', trang_thai: 'da-duyet', uu_tien: 'thuong', don: 'DH-2611-020' },
  { id: 'l3', so: 'LSX-2612-003', quy_cach: 'q4', so_luong: 60, da_lam: 60, bat_dau: '2026-11-28', han: '2026-12-01', trang_thai: 'hoan-thanh', uu_tien: 'thuong', don: 'DH-2611-015' },
  { id: 'l4', so: 'LGC-2612-001', quy_cach: 'q2', so_luong: 300, da_lam: 120, bat_dau: '2026-12-02', han: '2026-12-06', trang_thai: 'dang-sx', uu_tien: 'khan', don: 'DH-2612-002', gia_cong: 'Khách gia công mẫu 01' },
  { id: 'l5', so: 'LSX-2612-004', quy_cach: 'q5', so_luong: 5000, da_lam: 0, bat_dau: '2026-12-04', han: '2026-12-10', trang_thai: 'moi', uu_tien: 'thuong', don: 'DH-2612-004' },
]
export const KHACH = [
  { id: 'k1', ma: 'KH001', ten: 'Khách hàng mẫu 01', sale: 'Sale A', don: 6 },
  { id: 'k2', ma: 'KH002', ten: 'Khách hàng mẫu 02', sale: 'Sale B', don: 3 },
  { id: 'k3', ma: 'KH003', ten: 'Khách gia công mẫu 01', sale: 'Sale A', don: 2 },
]
export const DON = [
  { so: 'DH-2611-018', ngay: '2026-11-27', khach: 'Khách hàng mẫu 01', sale: 'Sale A', loai: 'Bán', tt: 'Đang SX' },
  { so: 'DH-2611-020', ngay: '2026-11-29', khach: 'Khách hàng mẫu 02', sale: 'Sale B', loai: 'Bán', tt: 'Chờ SX' },
  { so: 'DH-2611-015', ngay: '2026-11-20', khach: 'Khách hàng mẫu 01', sale: 'Sale C (sale cũ – giữ nguyên)', loai: 'Bán', tt: 'Đã giao' },
  { so: 'DH-2612-002', ngay: '2026-12-01', khach: 'Khách gia công mẫu 01', sale: 'Sale A', loai: 'Gia công', tt: 'Đang SX' },
  { so: 'DH-2612-004', ngay: '2026-12-02', khach: 'Khách hàng mẫu 02', sale: 'Sale B', loai: 'Bán', tt: 'Mới' },
]
export const GC_SO = [
  { khach: 'Khách gia công mẫu 01', ma_day: 'D2.7-MK', loai: 'nhan' as const, kg: 2500 },
  { khach: 'Khách gia công mẫu 01', ma_day: 'D3.4-MK', loai: 'nhan' as const, kg: 500 },
  { khach: 'Khách gia công mẫu 01', ma_day: 'D2.2-MK', loai: 'nhan' as const, kg: 120 },
  { khach: 'Khách gia công mẫu 01', ma_day: 'D2.7-MK', loai: 'dung' as const, kg: 901 },
  { khach: 'Khách gia công mẫu 01', ma_day: 'D3.4-MK', loai: 'dung' as const, kg: 192 },
  { khach: 'Khách gia công mẫu 01', ma_day: 'D2.2-MK', loai: 'dung' as const, kg: 108 },
]
export const MAY = [
  { ma: 'M01', ten: 'Máy đan lưới số 1', cd: 'Đan lưới', tt: 'Đang chạy', bt: '2026-12-15' },
  { ma: 'M02', ten: 'Máy đan lưới số 2', cd: 'Đan lưới', tt: 'Bảo trì', bt: '2026-12-02' },
  { ma: 'M03', ten: 'Máy viền biên', cd: 'Cắt & viền', tt: 'Đang chạy', bt: '2026-12-20' },
  { ma: 'M04', ten: 'Máy hàn lưới', cd: 'Hàn lưới', tt: 'Dừng – chờ lệnh', bt: '2027-01-05' },
  { ma: 'C01', ten: 'Cân bàn (nhập tay kg)', cd: 'Cân & đóng kiện', tt: 'Đang chạy', bt: '2026-12-31' },
]
export const CA = [
  { ca: 'Ca 1 (06:00–14:00)', to: 'Tổ đan lưới', truong: 'Trưởng ca mẫu 1', so_nguoi: 8, sl: '120 rọ' },
  { ca: 'Ca 2 (14:00–22:00)', to: 'Tổ đan lưới', truong: 'Trưởng ca mẫu 2', so_nguoi: 7, sl: '90 rọ' },
  { ca: 'Ca 1 (06:00–14:00)', to: 'Tổ ghép rọ', truong: 'Trưởng ca mẫu 3', so_nguoi: 10, sl: '150 rọ' },
]
export const QC = [
  { ngay: '2026-12-02', lenh: 'LSX-2612-001', chi_tieu: 'Kích thước mắt lưới, đường kính dây, lớp mạ', kiem: 50, loi: 1, kq: 'dat' as const },
  { ngay: '2026-12-01', lenh: 'LSX-2612-003', chi_tieu: 'Kích thước thảm, độ bám PVC', kiem: 20, loi: 0, kq: 'dat' as const },
  { ngay: '2026-12-02', lenh: 'LGC-2612-001', chi_tieu: 'Kích thước rọ, mối buộc', kiem: 30, loi: 4, kq: 'khong-dat' as const },
]
export const TP = [
  { ma: 'RD-2x1x1-8x10-MK', ten: 'Rọ đá 2×1×1 mạ kẽm', dvt: 'cái', ton: 340, kg: 4505 },
  { ma: 'RD-2x1x0.5-8x10-MK', ten: 'Rọ đá 2×1×0,5 mạ kẽm', dvt: 'cái', ton: 120, kg: 1128 },
  { ma: 'TD-6x2x0.3-6x8-PVC', ten: 'Thảm đá 6×2×0,3 PVC', dvt: 'cái', ton: 45, kg: 2142 },
  { ma: 'LH-4.0-100x100-ĐP', ten: 'Lưới hàn Ø4.0 ô 100×100', dvt: 'kg', ton: 1800, kg: 1800 },
]
