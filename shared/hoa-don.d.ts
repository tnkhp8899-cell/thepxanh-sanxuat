export const SUAT: string[]
export function tyLeThue(ts: unknown): number | null
export function docXmlHoaDon(xml: string): any
export function docQrHoaDon(txt: string): { mst_ban?: string; ky_hieu?: string; so?: string; ngay?: string; tong?: number; tra_cuu?: string }
export function tinhVat(ra: any[], vao: any[]): { ra: any[]; vao: any[]; vat_ra: number; vat_vao: number; chenh: number }
export const MAU_KE_TOAN: Record<string, { ten: string; cot: [string, string][] }>
export function dongKeToan(mau: string, d: Record<string, any>): (string | number)[]
