// Khách API sản xuất: mọi module gọi qua đây, đường dẫn /api/sx/<bảng> (cùng gốc /thepxanh/api).
import { call } from './api'
export type SxList<T> = { items: T[] }
export type SxItem<T> = { item: T }
export const sx = {
  list: <T>(table: string) => call<SxList<T>>('GET', '/sx/' + table),
  get: <T>(table: string, id: string) => call<SxItem<T>>('GET', `/sx/${table}/${id}`),
  create: <T>(table: string, body: unknown) => call<SxItem<T>>('POST', '/sx/' + table, body),
  patch: <T>(table: string, id: string, body: unknown) => call<SxItem<T>>('PATCH', `/sx/${table}/${id}`, body),
  remove: (table: string, id: string) => call<{ ok: boolean }>('DELETE', `/sx/${table}/${id}`),
  getPath: <T>(path: string) => call<T>('GET', '/sx/' + path),
  postPath: <T>(path: string, body?: unknown) => call<T>('POST', '/sx/' + path, body),
}
