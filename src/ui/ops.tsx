// Thành phần dùng chung cho các màn nghiệp vụ: tab, KPI, bảng rộng (cột đầu dính), khoảng ngày, xuất Excel, in chứng từ.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import type { LucideIcon } from 'lucide-react'
import { Download, Printer } from 'lucide-react'
import { addDays, todayISO } from '../core/format'
import { toast } from './kit'

/** Mục lớn nhúng lại một trang cũ nhưng chỉ hiện vài tab của nó: <Only k={['dau']}><FleetPage /></Only>.
 *  Tabs/useTab bên trong chỉ lọc khi có tab trùng danh sách; còn đúng 1 tab thì ẩn thanh tab. */
const OnlyCtx = createContext<readonly string[] | null>(null)
export function Only({ k, children }: { k: readonly string[]; children: ReactNode }) { return <OnlyCtx.Provider value={k}>{children}</OnlyCtx.Provider> }
const pick = <K extends string>(only: readonly string[] | null, all: readonly K[]) => { if (!only) return all; const x = all.filter((a) => only.includes(a)); return x.length ? x : all }

/** Vùng cuộn ngang: gắn data-more="l|r|lr" để CSS làm mờ mép còn nội dung bị ẩn (gợi ý vuốt ngang). */
export function useScrollFade() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const upd = () => { const l = el.scrollLeft > 4, r = el.scrollLeft + el.clientWidth < el.scrollWidth - 4; el.dataset.more = (l ? 'l' : '') + (r ? 'r' : '') }
    upd(); el.addEventListener('scroll', upd, { passive: true }); const ro = new ResizeObserver(upd); ro.observe(el); if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => { el.removeEventListener('scroll', upd); ro.disconnect() }
  }, [])
  return ref
}
export function Tabs<K extends string>({ tabs: all, v, on, label = 'Mục' }: { tabs: { k: K; label: string; cnt?: number; icon?: LucideIcon }[]; v: K; on: (k: K) => void; label?: string }) {
  const ref = useScrollFade(), only = useContext(OnlyCtx), keep = pick(only, all.map((t) => t.k)), tabs = all.filter((t) => keep.includes(t.k))
  // Thanh tab cuộn ngang: làm mờ mép bên còn mục ẩn + cuộn tab đang chọn vào giữa
  useEffect(() => { const el = ref.current, b = el?.querySelector<HTMLElement>('[aria-selected=true]'); if (el && b && el.scrollWidth > el.clientWidth) el.scrollTo({ left: b.offsetLeft - (el.clientWidth - b.offsetWidth) / 2 }) }, [v])
  if (only && tabs.length === 1 && tabs.length < all.length) return <div ref={ref} hidden />
  return (
    <div ref={ref} className="tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => <button key={t.k} type="button" role="tab" aria-selected={v === t.k} onClick={() => on(t.k)}>{t.icon && <t.icon className="w-4 h-4" />}{t.label}{!!t.cnt && <span className="cnt">{t.cnt}</span>}</button>)}
    </div>
  )
}
export function Kpi({ icon: I, color, label, value, sub, onClick }: { icon: LucideIcon; color: string; label: string; value: ReactNode; sub?: ReactNode; onClick?: () => void }) {
  const C = onClick ? 'button' : 'div'
  return (
    <C type={onClick ? 'button' : undefined} onClick={onClick} className="card kpi p-3 flex gap-3 items-start text-left min-w-0" style={{ ['--c' as string]: color }}>
      <span className="kpi-ic" style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${color} 75%, #fff), ${color})` }}><I className="w-5 h-5" /></span>
      <span className="min-w-0 flex-1"><span className="block text-[12px] text-muted leading-tight">{label}</span><span className="block text-[18px] xl:text-[20px] font-bold text-ink leading-tight mt-0.5 truncate tabular-nums">{value}</span>{sub && <span className="block text-[11.5px] text-muted mt-0.5 leading-snug">{sub}</span>}</span>
    </C>
  )
}
export interface Col<T> { h: ReactNode; r: (row: T, i: number) => ReactNode; num?: boolean; f?: ReactNode; cls?: string }
/** Bảng rộng: cuộn ngang trong khung riêng, cột đầu dính, tiêu đề dính. Không bao giờ làm tràn trang. */
export function DataTable<T>({ cols, rows, foot, maxH = '70vh', empty = 'Chưa có dữ liệu', rowCls, onRow, limit = 400 }: { cols: Col<T>[]; rows: T[]; foot?: boolean; maxH?: string; empty?: string; rowCls?: (r: T) => string; onRow?: (r: T) => void; limit?: number; importable?: boolean }) {
  const [more, setMore] = useState(false), fade = useScrollFade()
  const show = more ? rows : rows.slice(0, limit)
  return (
    <div className="card overflow-hidden min-w-0">
      {/* Bảng trống: chỉ hiện lời nhắn (không hiện hàng tiêu đề bị cắt trên điện thoại) */}
      {!rows.length ? <div className="py-8 px-4 flex flex-col items-center gap-2 text-center text-muted text-[13.5px]"><span>{empty}</span></div> :
      <div ref={fade} className="overflow-auto scroll-thin hfade" style={{ maxHeight: maxH }}>
        <table className="tbl">
          <thead><tr>{cols.map((c, i) => <th key={i} className={`${i === 0 ? 'sc' : ''} ${c.num ? 'num' : ''}`}>{c.h}</th>)}</tr></thead>
          <tbody>
            {show.map((r, i) => <tr key={i} className={`${rowCls?.(r) ?? ''} ${onRow ? 'cursor-pointer' : ''}`} onClick={onRow ? () => onRow(r) : undefined}>{cols.map((c, j) => <td key={j} className={`${j === 0 ? 'sc' : ''} ${c.num ? 'num' : ''} ${c.cls ?? ''}`}>{c.r(r, i)}</td>)}</tr>)}
            {!rows.length && <tr><td colSpan={cols.length} className="!py-8"><div className="sticky left-0 max-w-[calc(100vw-48px)] flex flex-col items-center gap-2 text-center text-muted"><span>{empty}</span></div></td></tr>}
          </tbody>
          {foot && rows.length > 0 && <tfoot><tr>{cols.map((c, i) => <td key={i} className={`${i === 0 ? 'sc' : ''} ${c.num ? 'num' : ''}`}>{c.f ?? ''}</td>)}</tr></tfoot>}
        </table>
      </div>}
      {rows.length > limit && !more && <button type="button" onClick={() => setMore(true)} className="w-full min-h-11 text-[13px] font-semibold text-primary border-t border-line">Xem thêm {rows.length - limit} dòng</button>}
    </div>
  )
}
export const Field = ({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) => <label className={`field ${className}`}>{label}{children}</label>
export const Toolbar = ({ children }: { children: ReactNode }) => <div className="tb flex flex-wrap items-end gap-2 my-3">{children}</div>
export function Empty({ icon: I, title, desc }: { icon: LucideIcon; title: string; desc?: string }) {
  return <div className="card p-8 text-center"><I className="w-9 h-9 mx-auto text-muted" /><p className="font-semibold mt-2 text-ink">{title}</p>{desc && <p className="text-[13px] text-muted mt-1">{desc}</p>}</div>
}

const monthStart = (d = todayISO()) => d.slice(0, 8) + '01'
const monthEnd = (d: string) => addDays(addDays(d.slice(0, 8) + '28', 4).slice(0, 8) + '01', -1)
export const PRESETS: { k: string; label: string; get: () => [string, string] }[] = [
  { k: 'm', label: 'Tháng này', get: () => [monthStart(), todayISO()] },
  { k: 'pm', label: 'Tháng trước', get: () => { const s = monthStart(addDays(monthStart(), -1)); return [s, monthEnd(s)] } },
  { k: 'q', label: 'Quý này', get: () => { const t = todayISO(), m = Math.floor((+t.slice(5, 7) - 1) / 3) * 3 + 1; return [`${t.slice(0, 4)}-${String(m).padStart(2, '0')}-01`, t] } },
  { k: 'y', label: 'Năm nay', get: () => [todayISO().slice(0, 4) + '-01-01', todayISO()] },
]
export { monthStart, monthEnd }
export function RangePicker({ from, to, on }: { from: string; to: string; on: (f: string, t: string) => void }) {
  return (
    <>
      <Field label="Từ ngày"><input type="date" className="input !w-[150px]" value={from} max={to} onChange={(e) => e.target.value && on(e.target.value, to)} /></Field>
      <Field label="Đến ngày"><input type="date" className="input !w-[150px]" value={to} min={from} onChange={(e) => e.target.value && on(from, e.target.value)} /></Field>
      <div className="flex gap-1 flex-wrap">{PRESETS.map((p) => { const [a, b] = p.get(); return <button key={p.k} type="button" onClick={() => on(a, b)} className={`btn-ghost btn-sm ${from === a && to === b ? '!border-primary text-primary' : ''}`}>{p.label}</button> })}</div>
    </>
  )
}
/** Khoảng ngày mặc định. `latest` = ngày phát sinh gần nhất của dữ liệu đang xem: nếu tháng này chưa có gì mà dữ liệu cũ hơn thì tự mở tháng gần nhất có dữ liệu (auto=true) cho đến khi người dùng tự chọn khoảng. */
export function useRange(preset = 'm', latest?: string) {
  const [r, setR] = useState<[string, string]>(() => PRESETS.find((p) => p.k === preset)!.get()), [touched, setTouched] = useState(false)
  const base = PRESETS.find((p) => p.k === preset)!.get()[0], auto = !touched && preset === 'm' && !!latest && latest < base
  const eff: [string, string] = auto ? [monthStart(latest!), monthEnd(monthStart(latest!))] : r
  return { from: eff[0], to: eff[1], auto, set: (a: string, b: string) => { setTouched(true); setR([a, b]) } }
}

/** Xuất Excel nhiều sheet (thư viện chỉ tải khi bấm). */
export async function exportXlsx(file: string, sheets: { name: string; rows: (string | number | null | undefined)[][]; widths?: number[] }[]) {
  try {
    const X = await import('xlsx')
    const wb = X.utils.book_new()
    for (const s of sheets) { const ws = X.utils.aoa_to_sheet(s.rows); ws['!cols'] = (s.widths ?? s.rows[0]?.map(() => 16) ?? []).map((w) => ({ wch: w })); X.utils.book_append_sheet(wb, ws, s.name.slice(0, 31)) }
    X.writeFile(wb, file.endsWith('.xlsx') ? file : file + '.xlsx', { compression: true })
    toast('Đã xuất file Excel')
  } catch (e) { toast('Không xuất được Excel: ' + String((e as Error)?.message ?? e), 'err') }
}
export const ExportBtn = ({ onClick, label = 'Xuất Excel' }: { onClick: () => void; label?: string }) => <button type="button" onClick={onClick} className="btn-ghost btn-md"><Download className="w-4 h-4" />{label}</button>
/** Mở bản in A4 (tab mới) — người dùng In hoặc Lưu PDF. */
export function openPrint(kind: string, id: string, q = '') { const u = `${import.meta.env.BASE_URL}in/${kind}/${encodeURIComponent(id)}${q ? '?' + q : ''}`; const w = window.open(u, '_blank'); if (!w) location.assign(u) }
export const PrintBtn = ({ kind, id, q, label = 'In / PDF', sm }: { kind: string; id: string; q?: string; label?: string; sm?: boolean }) => <button type="button" onClick={(e) => { e.stopPropagation(); openPrint(kind, id, q) }} className={`btn-ghost ${sm ? 'btn-sm' : 'btn-md'}`}><Printer className="w-4 h-4" />{label}</button>
export const pct = (v: number, d = 1) => (isFinite(v) ? (v * 100).toFixed(d).replace('.', ',') + '%' : '—')
/** Tab lưu trên URL (?tab=…) để link thẳng từ cảnh báo / thông báo. */
export function useTab<K extends string>(def0: K, all: readonly K[]): [K, (k: K) => void] {
  const [sp, setSp] = useSearchParams(), allowed = pick(useContext(OnlyCtx), all), def = allowed.includes(def0) ? def0 : allowed[0]
  const v = sp.get('tab') as K | null
  return [v && allowed.includes(v) ? v : def, (k: K) => { const n = new URLSearchParams(sp); n.set('tab', k); setSp(n, { replace: true }) }]
}
export const Select = ({ label, value, on, opts, all, className = '' }: { label: string; value: string; on: (v: string) => void; opts: { v: string; l: string }[]; all?: string; className?: string }) => (
  <Field label={label} className={className}><select className="input !w-auto min-w-[140px] max-w-[220px]" value={value} onChange={(e) => on(e.target.value)}>{all && <option value="">{all}</option>}{opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
)
export function ModeToggle<K extends string>({ v, on, opts, label }: { v: K; on: (k: K) => void; opts: [K, string][]; label: string }) {
  return <div className="seg seg-m" role="radiogroup" aria-label={label}>{opts.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={v === k} className={v === k ? 'sel' : ''} onClick={() => on(k)}>{l}</button>)}</div>
}
