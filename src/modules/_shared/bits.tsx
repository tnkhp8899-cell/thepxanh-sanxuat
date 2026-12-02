// Mảnh giao diện dùng chung cho các trang sản xuất (theo bộ UI của khung gốc: Card, Kpi, DataTable, Sheet).
import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { FlaskConical } from 'lucide-react'
import { num } from '../../core/format'
import { SAMPLE_NOTE } from './sample'
import { sk } from '../../project'

/** Băng ghi rõ "DỮ LIỆU MẪU" trên mọi trang khung. */
export function SampleBanner({ extra }: { extra?: ReactNode }) {
  return <div className="card px-3.5 py-2.5 mb-3 flex items-start gap-2 text-[13px]" role="note"><FlaskConical className="w-4 h-4 mt-0.5 shrink-0 text-[var(--warn)]" /><div><b>DỮ LIỆU MẪU.</b> {SAMPLE_NOTE}{extra && <> {extra}</>}</div></div>
}
export const kg = (n: number) => `${num(n, 1)} kg`
export const Pill = ({ cls, children }: { cls: string; children: ReactNode }) => <span className={`pill ${cls}`}>{children}</span>
export const Grid = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-3">{children}</div>

// Kho cục bộ nhỏ cho bản khung: lưu localStorage (chỉ trên máy này). Khi nối máy chủ sẽ đổi sang API /api/sx/*.
const subs = new Map<string, Set<() => void>>()
const read = <T,>(k: string, init: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : init } catch { return init } }
const cache = new Map<string, unknown>()
export function useLocal<T>(key: string, init: T): [T, (f: (v: T) => T) => void, () => void] {
  const k = sk('demo:' + key)
  const get = () => { if (!cache.has(k)) cache.set(k, read(k, init)); return cache.get(k) as T }
  const sub = (cb: () => void) => { const s = subs.get(k) ?? new Set(); s.add(cb); subs.set(k, s); return () => { s.delete(cb) } }
  const v = useSyncExternalStore(sub, get)
  const set = (f: (v: T) => T) => { const n = f(get()); cache.set(k, n); localStorage.setItem(k, JSON.stringify(n)); subs.get(k)?.forEach((cb) => cb()) }
  const reset = () => { localStorage.removeItem(k); cache.delete(k); subs.get(k)?.forEach((cb) => cb()) }
  return [v, set, reset]
}
export function useForm<T extends object>(init: T) {
  const [f, setF] = useState(init)
  const bind = (k: keyof T, type: 'text' | 'number' | 'date' = 'text') => ({ className: 'input', type, value: String((f[k] as unknown) ?? ""), onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: type === 'number' ? Number(e.target.value) : e.target.value }) })
  return { f, setF, bind }
}
