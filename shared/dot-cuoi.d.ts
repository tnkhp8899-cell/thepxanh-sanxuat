export const CHI_TIEU: { k: string; ten: string; loai: 'thu' | 'chi'; dv?: string }[]
export function mauChiTieu(k: string, kh: number, tt: number, tyLe: number, cfg?: Record<string, any>): { pct: number; mau: 'xanh' | 'vang' | 'do'; du_kien: number | null }
