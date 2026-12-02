export const HANG_MUC: { thu: [string, string, string][]; chi: [string, string, string][] }
export const NHOM_HM: Record<string, string>
export const DONG_KQKD: [string, string, number?][]
export function tinhKqkd(x: Record<string, any>, thueTndn?: number): Record<string, number>
export function congKqkd(list: Record<string, number>[]): Record<string, number>
export function soThang(tu: string, den: string): number
export function khauHaoThang(dt: Record<string, any>, thang: string): number
export function danhGiaDauTu(dt: Record<string, any>, lnThang: { thang: string; ln: number }[], thang: string, cfg?: { xanhPct?: number; vangPct?: number }): Record<string, any>
export function giaVonLo(lo: Record<string, any>, dong: Record<string, any>[], chiPhi: Record<string, any>[]): { dong: Record<string, any>[]; tien_hang: number; chi_phi: number; tong: number }
export function mauNguong(v: number, vang: number, do_: number, xauKhiCao?: boolean): 'xanh' | 'vang' | 'do'
export const CAU_HINH_MANG: { phanBo: Record<string, number>; gopVon: Record<string, { ten: string; pct: number }[]> }
export function phanBoChung(lnttChung: number, phanBo?: Record<string, number>): { theoMang: Record<string, number>; conLaiPct: number }
export function chiaLai(ln: number, gop?: { ten: string; pct: number }[]): { ten: string; pct: number; so_tien: number }[]
