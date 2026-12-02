export interface GoiNganh { id: string; ten: string; vatTu: { nhan: string; dvt: string; thuocTinh: { k: string; nhan: string; kieu: string; chon?: Record<string, string> }[] }; quyCach: { thuocTinh: string[]; nhom: string[] }; kieu?: "san-xuat" | "thuong-mai"; vaiTroTieuHao: Record<string, string>; gopTonTheo: string | null; kiemTraSanPham(out: Record<string, unknown>): string | null; kiemTraVatTu?(out: Record<string, unknown>, moi: boolean): string | null }
export const NGANH: Record<string, GoiNganh>
export const MAC_DINH: string
export function nganhOf(id: string): GoiNganh | null
export function hangMucBat(cfgMang: unknown): { id: string; ten: string }[]
