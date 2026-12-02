// Thêm / sửa / xoá bản ghi theo tenant (mọi bản ghi có tenantId, đánh dấu chờ đồng bộ).
import type { DB } from './types'
import { update, type Coll } from './store'
import { uid } from './format'

type Row<K extends Coll> = DB[K][number]
export function add<K extends Coll>(coll: K, tenantId: string, rec: Omit<Row<K>, 'id' | 'tenantId' | 'updatedAt'> & { id?: string }): string {
  const id = rec.id ?? uid(String(coll).slice(0, 3))
  update((d) => { (d[coll] as Row<K>[]).push({ ...rec, id, tenantId, updatedAt: Date.now(), synced: false } as Row<K>) })
  return id
}
export function patch<K extends Coll>(coll: K, id: string, p: Partial<Row<K>>) {
  update((d) => { const r = (d[coll] as Row<K>[]).find((x) => x.id === id); if (r) Object.assign(r, p, { updatedAt: Date.now(), synced: false }) })
}
export function remove<K extends Coll>(coll: K, id: string) {
  update((d) => { const a = d[coll] as Row<K>[]; const i = a.findIndex((x) => x.id === id); if (i >= 0) a.splice(i, 1) })
}
/** Số chứng từ tiếp theo theo tiền tố + năm tháng, VD PT-2611-0007. */
export function nextCode(list: { code: string }[], prefix: string, date: string) {
  const ym = date.slice(2, 4) + date.slice(5, 7), head = `${prefix}-${ym}-`
  const n = list.filter((x) => x.code?.startsWith(head)).map((x) => +x.code.slice(head.length) || 0)
  return head + String((n.length ? Math.max(...n) : 0) + 1).padStart(4, '0')
}
