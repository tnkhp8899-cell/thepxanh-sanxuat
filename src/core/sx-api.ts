// Khách API sản xuất: mọi module gọi qua đây, đường dẫn /api/sx/<bảng> (cùng gốc API của dự án).
// Ngành/xưởng hiện tại gắn vào mọi lời gọi (?nganh=) — đặt bởi mục lớn đang mở (src/areas, trường nganh).
import { call } from './api'
export type SxList<T> = { items: T[] }
export type SxItem<T> = { item: T }
let nganh = 'ro-da'
export const setNganh = (id: string) => { nganh = id }
export const getNganh = () => nganh
/** Gắn ?nganh= (trừ khi đường dẫn đã tự chỉ định, vd danh mục chung nganh=tat-ca). */
const q = (p: string) => (/[?&]nganh=/.test(p) ? p : p + (p.includes('?') ? '&' : '?') + 'nganh=' + encodeURIComponent(nganh))
export const sx = {
  list: <T>(table: string) => call<SxList<T>>('GET', q('/sx/' + table)),
  get: <T>(table: string, id: string) => call<SxItem<T>>('GET', q(`/sx/${table}/${encodeURIComponent(id)}`)),
  create: <T>(table: string, body: unknown) => call<SxItem<T>>('POST', q('/sx/' + table), body),
  patch: <T>(table: string, id: string, body: unknown) => call<SxItem<T>>('PATCH', q(`/sx/${table}/${encodeURIComponent(id)}`), body),
  remove: (table: string, id: string) => call<{ ok: boolean }>('DELETE', q(`/sx/${table}/${encodeURIComponent(id)}`)),
  getPath: <T>(path: string) => call<T>('GET', q('/sx/' + path)),
  postPath: <T>(path: string, body?: unknown) => call<T>('POST', q('/sx/' + path), body),
}
