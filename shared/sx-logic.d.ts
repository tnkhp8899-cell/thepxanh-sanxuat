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
