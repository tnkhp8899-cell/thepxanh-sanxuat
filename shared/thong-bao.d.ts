export const SU_KIEN: [string, string, string][]
export const KENH: [string, string][]
export type CauHinhThongBao = { su_kien: Record<string, { bat: boolean; vai_tro: string[]; kenh: string[] }>; zalo: { oa_id: string; ghi_chu: string }; sapTreNgay: number; baoTriTruocNgay: number }
export const THONG_BAO_MAC_DINH: CauHinhThongBao
export function chuanHoaThongBao(v: unknown): CauHinhThongBao
