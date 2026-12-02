export type Quyen = { m: Record<string, string>; d: string[]; chu?: boolean; mang?: string[] | null }
export const HANH_DONG: [string, string][]
export const MUC: [string, string, string, string][]
export const DAC_BIET: [string, string][]
export const VAI_TRO_MAU: { ma: string; ten: string; co_so: string; mang?: string[]; quyen: Quyen }[]
export const MAU_THEO_ROLE: Record<string, string>
export const CO_SO: string[]
export function chuanHoaQuyen(q: unknown): Quyen
export function coQuyen(q: Quyen | null | undefined, muc: string, hd?: string): boolean
export function coDacBiet(q: Quyen | null | undefined, k: string): boolean
export function phamVi(q: Quyen | null | undefined): string[] | null
export function tyLeMang(v: unknown, hopLe?: string[] | null): [string, number][]
