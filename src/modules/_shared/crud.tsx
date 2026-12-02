// Bộ khung dữ liệu thật dùng chung cho mọi module: tải danh sách từ /api/sx/*, form thêm/sửa trong Sheet, bảng CRUD.
// Thêm trang mới: khai báo cột (cols) + trường (fields) rồi dùng <CrudTab table="…" />. Không lưu dữ liệu trên máy.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Plus, RotateCw, Trash2 } from 'lucide-react'
import { sx } from '../../core/sx-api'
import { DataTable, Field, Toolbar, type Col } from '../../ui/ops'
import { ErrorState, Sheet, explainError, toast } from '../../ui/kit'
import { todayISO } from '../../core/format'
import { MANG_OPTS } from '../../core/mang'
import { tyLeMang } from '../../../shared/quyen.js'
import { laChu } from '../../core/quyen'
import { Note } from '../../ui/Note'

// Phiên bản dữ liệu chung: ghi xong ở đâu thì mọi danh sách tải lại.
let ver = 0; const subs = new Set<() => void>()
export const refreshAll = () => { ver++; subs.forEach((f) => f()) }
const useVer = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => ver)

export type Row = Record<string, any> & { id: string }
/** Tải GET /sx/<path> → { items } (hoặc cả object nếu raw). */
export function useSx<T = Row>(path: string | null) {
  const v = useVer()
  const [st, set] = useState<{ data: any; loading: boolean; err: string }>({ data: null, loading: !!path, err: '' })
  const load = useCallback(async () => {
    if (!path) return
    set((s) => ({ ...s, loading: true }))
    try { set({ data: await sx.getPath<any>(path), loading: false, err: '' }) } catch (e) { set({ data: null, loading: false, err: explainError(e) }) }
  }, [path])
  useEffect(() => { void load() }, [load, v])
  return { items: (st.data?.items ?? []) as T[], data: st.data, loading: st.loading, err: st.err, reload: load }
}
/** Danh sách chọn {v,l} từ một bảng. */
export function useOpts(table: string, label: (r: Row) => string = (r) => r.ma ? `${r.ma} – ${r.ten ?? ''}` : r.ten ?? r.so ?? r.id) {
  const { items } = useSx<Row>(table)
  return useMemo(() => items.map((r) => ({ v: r.id, l: label(r) })), [items]) // eslint-disable-line react-hooks/exhaustive-deps
}
export const nameOf = (opts: { v: string; l: string }[], id?: string | null) => (id ? opts.find((o) => o.v === id)?.l ?? '—' : '—')

export type FieldSpec = { k: string; label: string; type?: 'text' | 'number' | 'date' | 'month' | 'time' | 'select' | 'check' | 'area' | 'mang' | 'nhieu'; opts?: { v: string; l: string }[]; req?: boolean; full?: boolean; hint?: string; empty?: string }
export function Fields({ fields, f, set }: { fields: FieldSpec[]; f: Row | Record<string, any>; set: (k: string, v: unknown) => void }) {
  return <div className="grid sm:grid-cols-2 gap-3">{fields.map((x) => {
    const v = f[x.k]
    const el = x.type === 'select'
      ? <select className="input" value={v ?? ''} onChange={(e) => set(x.k, e.target.value || null)}><option value="">{x.empty ?? '— chọn —'}</option>{(x.opts ?? []).map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select>
      : x.type === 'check' ? <span className="flex items-center gap-2 min-h-11"><input type="checkbox" className="w-5 h-5" checked={!!v} onChange={(e) => set(x.k, e.target.checked ? 1 : 0)} />{x.hint}</span>
      : x.type === 'mang' ? <MangTyLe v={v} on={(nv) => set(x.k, nv)} />
      : x.type === 'nhieu' ? <span className="flex flex-wrap gap-x-4 gap-y-1 min-h-11 items-center">{(x.opts ?? []).map((o) => { const ds: string[] = Array.isArray(v) ? v : []; return <label key={o.v} className="flex items-center gap-1.5 text-[13.5px]"><input type="checkbox" className="w-4 h-4" checked={ds.includes(o.v)} onChange={(e) => set(x.k, e.target.checked ? [...ds, o.v] : ds.filter((d) => d !== o.v))} />{o.l}</label> })}</span>
      : x.type === 'area' ? <textarea className="input min-h-20" value={v ?? ''} onChange={(e) => set(x.k, e.target.value)} />
      : <input className="input" type={x.type ?? 'text'} inputMode={x.type === 'number' ? 'decimal' : undefined} value={v ?? ''} onChange={(e) => set(x.k, x.type === 'number' ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value)} />
    return <Field key={x.k} label={x.label + (x.req ? ' *' : '')} className={x.full || x.type === 'area' || x.type === 'mang' || x.type === 'nhieu' ? 'sm:col-span-2' : ''}>{el}{x.hint && x.type !== 'check' && <span className="text-[12px] text-muted">{x.hint}</span>}</Field>
  })}</div>
}
/** Form trong Sheet: gửi body (chỉ các trường đã khai báo) qua onSubmit; lỗi máy chủ hiện toast. */
export function FormSheet({ open, title, fields, init, onClose, onSubmit, onDelete, extra, submitLabel = 'Lưu' }: { open: boolean; title: string; fields: FieldSpec[]; init: Record<string, any>; onClose: () => void; onSubmit: (body: Record<string, any>) => Promise<unknown>; onDelete?: () => Promise<unknown>; extra?: ReactNode; submitLabel?: string }) {
  const [f, setF] = useState(init), [busy, setBusy] = useState(false)
  useEffect(() => { if (open) setF(init) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const go = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); try { await fn(); toast(ok); refreshAll(); onClose() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) } }
  const submit = () => {
    for (const x of fields) if (x.req && (f[x.k] == null || f[x.k] === '')) return toast(`Nhập ${x.label.toLowerCase()}`, 'err')
    const body: Record<string, any> = {}; for (const x of fields) if (f[x.k] !== undefined) body[x.k] = f[x.k] === '' ? null : f[x.k]
    void go(() => onSubmit(body), 'Đã lưu')
  }
  return <Sheet open={open} onClose={onClose} title={title}>
    <Fields fields={fields} f={f} set={(k, v) => setF((o) => ({ ...o, [k]: v }))} />
    {extra}
    <div className="flex gap-2 mt-4 justify-end">
      {onDelete && <button type="button" disabled={busy} className="btn-ghost btn-md text-[#d9262c] mr-auto" onClick={() => confirm('Xoá dòng này?') && void go(onDelete, 'Đã xoá')}><Trash2 className="w-4 h-4" />Xoá</button>}
      <button type="button" className="btn-ghost btn-md" onClick={onClose}>Huỷ</button>
      <button type="button" disabled={busy} className="btn-primary btn-md" onClick={submit}>{busy ? 'Đang lưu…' : submitLabel}</button>
    </div>
  </Sheet>
}
/** Trạng thái tải: đang tải / lỗi + thử lại. */
export function Loader({ loading, err, reload, children }: { loading: boolean; err: string; reload: () => void; children: ReactNode }) {
  if (err) return <ErrorState compact cause={err} onRetry={reload} />
  return <>{loading && <div className="text-[12.5px] text-muted mb-1" role="status">Đang tải…</div>}{children}</>
}
/** Bảng CRUD trên một bảng /api/sx/<table>: thêm, sửa (bấm dòng), xoá mềm. */
export function CrudTab({ table, title, cols, fields, defaults = {}, addLabel = 'Thêm', note, editable = true, toolbar, filter, extra }: { table: string; title: string; cols: Col<Row>[]; fields: FieldSpec[]; defaults?: Record<string, any>; addLabel?: string; note?: ReactNode; editable?: boolean; toolbar?: ReactNode; filter?: (r: Row) => boolean; extra?: (r: Row) => ReactNode }) {
  const all = useSx<Row>(table), { loading, err, reload } = all, items = filter ? all.items.filter(filter) : all.items
  const [cur, setCur] = useState<Row | Record<string, any> | null>(null)
  const isNew = cur && !('id' in cur && cur.id)
  return <>
    {note && <Note>{note}</Note>}
    <Toolbar>
      {editable && <button type="button" className="btn-primary btn-md" onClick={() => setCur({ ...defaults })}><Plus className="w-4 h-4" />{addLabel}</button>}
      <button type="button" className="btn-ghost btn-md" onClick={reload}><RotateCw className="w-4 h-4" />Tải lại</button>
      {toolbar}
      <span className="text-[12.5px] text-muted ml-auto">{items.length} dòng</span>
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}><DataTable rows={items} cols={cols} onRow={editable ? (r) => setCur(r) : undefined} empty={`Chưa có ${title.toLowerCase()} – bấm “${addLabel}”.`} /></Loader>
    {editable && <FormSheet open={!!cur} title={isNew ? `${addLabel}: ${title}` : `Sửa: ${title}`} fields={fields} init={cur ?? {}} onClose={() => setCur(null)}
      onSubmit={(b) => (isNew ? sx.create(table, b) : sx.patch(table, (cur as Row).id, b))}
      onDelete={!isNew ? () => sx.remove(table, (cur as Row).id) : undefined} extra={!isNew && cur && extra ? extra(cur as Row) : undefined} />}
  </>
}
export const today = todayISO
export const monthNow = () => todayISO().slice(0, 7)
/** Ô mã danh mục: máy chủ tự cấp (NV0001, KH0001…; tiền tố trong Tham số) – chỉ quản trị thấy ô để sửa (có nhật ký). */
export const maTuCap = (label: string): FieldSpec[] => (laChu() ? [{ k: 'ma', label: `${label} (tự cấp – chỉ quản trị sửa)`, hint: 'Để trống khi thêm mới: hệ thống tự cấp mã kế tiếp' }] : [])
/** Số phiếu gợi ý: TIENTO-yymmdd-xxxx (máy chủ vẫn kiểm trùng). */
export const soPhieu = (p: string) => `${p}-${todayISO().slice(2).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
export const Live = ({ text }: { text?: ReactNode }) => (text ? <Note>{text}</Note> : null)
/** Hạng mục của nhân viên + tỷ lệ chia công/lương: tick hạng mục, nhập % (trống = chia đều). Lưu JSON ["a"] hoặc {"a":60,"b":40}. */
function MangTyLe({ v, on }: { v: unknown; on: (v: string) => void }) {
  let o: unknown = v; try { if (typeof v === 'string') o = JSON.parse(v || '[]') } catch { o = [] }
  const pct: Record<string, number | ''> = Array.isArray(o) ? Object.fromEntries(o.map((k) => [String(k), ''])) : o && typeof o === 'object' ? { ...(o as Record<string, number>) } : {}
  const ghi = (p: Record<string, number | ''>) => { const ks = Object.keys(p); on(ks.some((k) => p[k] !== '' && p[k] != null) ? JSON.stringify(Object.fromEntries(ks.map((k) => [k, Number(p[k]) || 0]))) : JSON.stringify(ks)) }
  const tl = tyLeMang(o)
  return <span className="flex flex-col gap-1">{MANG_OPTS.map((m) => { const on1 = m.v in pct; return <span key={m.v} className="flex items-center gap-2 min-h-11">
    <label className="flex items-center gap-1.5 min-w-40"><input type="checkbox" className="w-5 h-5" checked={on1} onChange={(e) => { const p = { ...pct }; if (e.target.checked) p[m.v] = ''; else delete p[m.v]; ghi(p) }} />{m.l}</label>
    {on1 && <><input className="input !w-24" type="number" inputMode="decimal" placeholder="%" aria-label={`Tỷ lệ ${m.l} (%)`} value={pct[m.v] ?? ''} onChange={(e) => ghi({ ...pct, [m.v]: e.target.value === '' ? '' : Number(e.target.value) })} /><span className="text-[12px] text-muted">= {Math.round((tl.find(([k]) => k === m.v)?.[1] ?? 0) * 100)}% công/lương</span></>}
  </span> })}</span>
}
