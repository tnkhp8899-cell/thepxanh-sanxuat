// Kỳ xem số liệu dùng chung cho mọi trang tổng quan: Ngày / Tuần / Tháng / Năm / Tuỳ chọn.
import { useState } from 'react'
import { addDays, daysBetween, toISO, todayISO, viDate } from '../core/format'

export type PKind = 'ngay' | 'tuan' | 'thang' | 'nam' | 'tuy-chon'
export const PKIND_LABEL: Record<PKind, string> = { ngay: 'Ngày', tuan: 'Tuần', thang: 'Tháng', nam: 'Năm', 'tuy-chon': 'Tuỳ chọn' }
export interface Span { from: string; to: string }
export interface Period { kind: PKind; cur: Span; prev: Span; label: string; prevLabel: string; buckets: (Span & { label: string })[] }
const d = (iso: string) => new Date(iso + 'T00:00:00')
const pad = (n: number) => String(n).padStart(2, '0')
const monday = (iso: string) => { const x = d(iso); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return toISO(x) }
const monthStart = (iso: string) => iso.slice(0, 8) + '01'
const monthEnd = (iso: string) => { const x = d(iso); return toISO(new Date(x.getFullYear(), x.getMonth() + 1, 0)) }
const addMonths = (iso: string, n: number) => { const x = d(iso); return toISO(new Date(x.getFullYear(), x.getMonth() + n, 1)) }
const minIso = (a: string, b: string) => (a < b ? a : b)

export function makePeriod(kind: PKind, custom?: Span, today = todayISO()): Period {
  if (kind === 'ngay') {
    const buckets = Array.from({ length: 14 }, (_, i) => { const x = addDays(today, i - 13); return { from: x, to: x, label: `${+x.slice(8)}/${+x.slice(5, 7)}` } })
    return { kind, cur: { from: today, to: today }, prev: { from: addDays(today, -1), to: addDays(today, -1) }, label: 'Hôm nay', prevLabel: 'hôm qua', buckets }
  }
  if (kind === 'tuan') {
    const m = monday(today), n = daysBetween(m, today)
    const buckets = Array.from({ length: 8 }, (_, i) => { const f = addDays(m, (i - 7) * 7); return { from: f, to: minIso(addDays(f, 6), today), label: `${+f.slice(8)}/${+f.slice(5, 7)}` } })
    return { kind, cur: { from: m, to: today }, prev: { from: addDays(m, -7), to: addDays(m, n - 7) }, label: 'Tuần này', prevLabel: 'cùng kỳ tuần trước', buckets }
  }
  if (kind === 'thang') {
    const m = monthStart(today), pm = addMonths(m, -1), n = daysBetween(m, today)
    const buckets = Array.from({ length: 12 }, (_, i) => { const f = addMonths(m, i - 11); return { from: f, to: minIso(monthEnd(f), today), label: `T${+f.slice(5, 7)}` } })
    return { kind, cur: { from: m, to: today }, prev: { from: pm, to: minIso(addDays(pm, n), monthEnd(pm)) }, label: `Tháng ${+today.slice(5, 7)}/${today.slice(0, 4)}`, prevLabel: 'cùng kỳ tháng trước', buckets }
  }
  if (kind === 'nam') {
    const y = +today.slice(0, 4), f = `${y}-01-01`
    const buckets = Array.from({ length: 5 }, (_, i) => { const yy = y - 4 + i; return { from: `${yy}-01-01`, to: minIso(`${yy}-12-31`, today), label: String(yy) } })
    return { kind, cur: { from: f, to: today }, prev: { from: `${y - 1}-01-01`, to: `${y - 1}${today.slice(4)}` }, label: `Năm ${y}`, prevLabel: 'cùng kỳ năm trước', buckets }
  }
  const c = custom ?? { from: monthStart(today), to: today }, n = daysBetween(c.from, c.to)
  const buckets = n <= 31 ? Array.from({ length: n + 1 }, (_, i) => { const x = addDays(c.from, i); return { from: x, to: x, label: `${+x.slice(8)}/${+x.slice(5, 7)}` } })
    : Array.from({ length: Math.min(24, Math.ceil(n / 30.4) + 1) }, (_, i) => { const f = addMonths(monthStart(c.from), i); return { from: f < c.from ? c.from : f, to: minIso(monthEnd(f), c.to), label: `T${+f.slice(5, 7)}/${f.slice(2, 4)}` } }).filter((b) => b.from <= c.to)
  return { kind, cur: c, prev: { from: addDays(c.from, -n - 1), to: addDays(c.from, -1) }, label: `${viDate(c.from)} – ${viDate(c.to)}`, prevLabel: 'kỳ trước', buckets }
}
export function usePeriod(key = 'txsx-period', def: PKind = 'thang') {
  const [kind, setKind] = useState<PKind>(() => (localStorage.getItem(key) as PKind) || def)
  const [custom, setCustom] = useState<Span>(() => ({ from: monthStart(todayISO()), to: todayISO() }))
  return { p: makePeriod(kind, custom), kind, custom, setKind: (k: PKind) => { localStorage.setItem(key, k); setKind(k) }, setCustom }
}
export const inSpan = (date: string | undefined, s: Span) => !!date && date >= s.from && date <= s.to
export const pad2 = pad
