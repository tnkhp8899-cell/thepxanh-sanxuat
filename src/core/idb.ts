import { PROJECT } from '../project'
// Bộ lưu trữ IndexedDB tối giản (key/value) — dữ liệu công ty lưu trong trình duyệt của máy này.
const DB_NAME = PROJECT.tenIdb, STORE = 'kv'
let dbp: Promise<IDBDatabase> | null = null
function open() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
  return dbp
}
export async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await open()
  return new Promise((res, rej) => { const q = db.transaction(STORE).objectStore(STORE).get(key); q.onsuccess = () => res(q.result as T); q.onerror = () => rej(q.error) })
}
export async function idbSet(key: string, val: unknown) {
  const db = await open()
  return new Promise<void>((res, rej) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(val, key); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error) })
}
