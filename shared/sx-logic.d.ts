export const LOAI_MA: Record<string, string>
export const VAI_TRO: Record<string, string>
export function maDay(dk: number, ma: string): string
export function maLuoiHan(dk: number, o: string, ma: string): string
export interface Phieu { ngay?: string; loai: 'nhap' | 'xuat' | 'dieu-chinh'; kg: number; don_gia?: number; [k: string]: unknown }
export function binhQuanDiDong<P extends Phieu>(phieu: P[], dau?: { ton_kg: number; gia_bq: number }): { ton_kg: number; gia_bq: number; gia_tri: number; am: boolean; dong: (P & { tri_gia: number; ton_kg: number; gia_bq: number })[] }
export function tieuHao(dinhMuc: { vai_tro: string; ma_day: string; kg_dv: number; hao_hut_pct?: number }[], sl: number): { vai_tro: string; ma_day: string; kg: number }[]
export function gopTheoLoaiMa(items: { ma_day: string; loai_ma: string; ton_kg: number; gia_tri: number }[]): { loai_ma: string; ton_kg: number; gia_tri: number; so_ma: number }[]
export function soGiaCong(dong: { ma_day: string; loai: 'nhan' | 'dung' | 'tra'; kg: number }[], opt?: { canhBaoPct?: number; dinhMucKg?: Record<string, number> }): { ma_day: string; nhan: number; da_dung: number; da_tra: number; con_lai: number; canh_bao: null | 'thieu' | 'sap-het' | 'vuot' }[]
export function chenhLechCuoiThang<S extends { ma_sp: string; kg_tp: number; gia_von_dm: number }>(sanLuong: S[], thucTe: { luong: number; dien: number }, dm: { luong_dkg: number; dien_dkg: number }): { tong_kg: number; dm_luong: number; dm_dien: number; cl_luong: number; cl_dien: number; dong: (S & { phan_bo_cl: number; gia_von_thuc: number })[] }
export function saleChoDonMoi(khach: { sale_id?: string | null } | null | undefined): string | null
export function duocSuaSaleDon(role: string): boolean
export function khoangCachM(a: [number, number], b: [number, number]): number
export function coChamCong(kieu: 'vao' | 'ra', gio: string, ca: { gio_vao: string; gio_ra: string } | null | undefined, viTri: { lat?: number; lng?: number } | null | undefined, xuong: { lat: number; lng: number; ban_kinh_m?: number } | null | undefined): { co: string[]; m: number | null }
export function tinhCong(vao?: string | null, ra?: string | null, gioCong?: number): number
export interface DonGiaSl { cong_doan_id?: string | null; quy_cach_id?: string | null; don_vi: 'kg' | 'cai'; don_gia: number; tu_ngay: string }
export function donGiaCho<D extends DonGiaSl>(bang: D[], q: { cong_doan_id?: string | null; quy_cach_id?: string | null; ngay: string }): D | null
export function ungTruThang<U extends { trang_thai: string; thang_tru?: string | null }>(list: U[], thang: string): U[]
export const CAU_HINH_LUONG: { bhxh: boolean; bhxhPct: number; ngayCongChuan: number; coDinhTheoCong: boolean; hoaHongTheo: string }
export const CA_MAC_DINH: { ma: string; ten: string; gio_vao: string; gio_ra: string; gio_cong: number }
export function tinhLuong(a: { nv: any; cong: number; sanLuong?: any[]; donGia?: any[]; khoan?: any[]; ung?: any[]; doanhSo?: number; cfg?: Record<string, unknown> }): { kieu_luong: string; cong: number; tien_cong: number; co_ban: number; tien_sl: number; hoa_hong: number; doanh_so: number; phu_cap: number; thuong: number; phat: number; ung: number; bhxh: number; tong_thu_nhap: number; thuc_linh: number; dong_sl: any[]; sl_chua_gia: number }

export const LOAI_MA_TS: Record<string, { heSo: number; giaDuPhong: number }>
export function dayTheoLoaiMa<T extends { ma: string; loai_ma: string; duong_kinh_mm?: number | null }>(day: T, loaiMaSp: string | null | undefined, dsDay: T[]): T
export function tieuHaoTheoSp(dinhMuc: { vai_tro: string; ma_day: string; kg_dv: number; hao_hut_pct?: number }[], sl: number, sp?: { kg_dv?: number | null; hao_hut_pct?: number | null } | null): { vai_tro: string; ma_day: string; kg: number }[]
export function kgThanhPham(sl: number, sp?: { kg_dv?: number | null } | null, dinhMuc?: { kg_dv: number }[]): number
export const THAM_SO_MAC_DINH: Record<string, any>
export const HOA_DON_MAC_DINH: Record<string, string>
