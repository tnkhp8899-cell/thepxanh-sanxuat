type R = Record<string, any>
export const CAN_TRU_LOAI: [string, string, 'kh' | 'ncc' | 'ca-hai', string, number][]
export const HACH_TOAN: Record<string, string>
export function canTruAnh(loai: string, soTien: number): { giam_kh: number | null; giam_ncc: number | null; hach_toan: string | null }
export const NHOM_TUOI: [string, string][]
export function nhomTuoi(soNgayQua: number): string
export function congNgay(s: string, n: number): string
export function soNgay(tu: string, den: string): number
export function tuoiNo(x: { ps?: { ngay: string; so_tien: number }[]; daTra?: number; noDauKy?: number; hanNgay?: number; homNay: string }): { nhom: Record<string, number>; dau_ky_con: number; con_no: number; qua_han: number; han_gan_nhat: string | null; dong: R[] }
export function phanBoThang(k: R, thang: string): number
export function daPhanBo(k: R, thang: string): { da: number | null; con: number | null; thang_cuoi: string | null; moi_thang?: number }
export function vayKyToi(v: R, gocDaTra: number, laiDaTra: number, homNay: string): R | null
export function kiemKeDong(soSach: number, can: number | null | string, giaBq: number, nguongKg: number): { chenh: number | null; pct: number | null; gia_tri: number | null; de_xuat: string | null }
export function bangGiaDong(x: R): R
export function keHoachSp(x: R): R
export function canMuaDay(x: R): R
export function tyLePhe(phe: number, loi: number, kgSx: number): number | null
export function tienBanPhe(r: R): number | null
export const PHE_LOAI: [string, string][]
export const PHE_XU_LY: [string, string][]
export const PTTC: [string, string, (v: number) => string, string][]
export function chia(a: number, b: number): number | null
