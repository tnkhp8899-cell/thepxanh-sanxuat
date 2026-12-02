// Tuỳ chọn giao diện trên máy (không đồng bộ): giao diện sáng/tối, chế độ người cao tuổi, rung, nhắc hạn.
import { useSyncExternalStore } from 'react'
import { sk } from '../project'

export type Theme = 'light' | 'dark' | 'auto'
export interface Prefs { theme: Theme; elder: boolean; haptics: boolean; remindDays: number; seenVersion: string; sound: boolean; volume: number; quiet: boolean; quietFrom: string; quietTo: string; push: boolean; calm: boolean }
const KEY = sk('prefs')
const DEF: Prefs = { theme: 'auto', elder: false, haptics: true, remindDays: 30, seenVersion: '', sound: true, volume: 70, quiet: true, quietFrom: '22:00', quietTo: '06:00', push: false, calm: false }
let prefs: Prefs = load()
const subs = new Set<() => void>()

function load(): Prefs {
  try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { ...DEF } }
}
export const getPrefs = () => prefs
export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...prefs, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* private mode */ }
  apply(); subs.forEach((f) => f())
}
export function usePrefs() {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => prefs)
}

const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null
export const isDark = () => prefs.theme === 'dark' || (prefs.theme === 'auto' && !!mq?.matches)
export function apply() {
  const r = document.documentElement, dark = isDark()
  r.classList.toggle('dark', dark)
  r.style.colorScheme = dark ? 'dark' : 'light'
  r.classList.toggle('elder', prefs.elder)
  r.classList.toggle('reduce-motion', prefs.calm) // "Giảm chuyển động" bật tay (ngoài cài đặt hệ thống)
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0b1220' : '#0b2a5b')
}
mq?.addEventListener('change', () => { if (prefs.theme === 'auto') { apply(); subs.forEach((f) => f()) } })

/** Đổi giao diện có hiệu ứng mượt (View Transition nếu có, tôn trọng giảm chuyển động). */
export function setThemeSmooth(theme: Theme) {
  const go = () => setPrefs({ theme })
  const vt = (document as Document & { startViewTransition?: (f: () => void) => unknown }).startViewTransition?.bind(document)
  if (vt && !matchMedia('(prefers-reduced-motion: reduce)').matches) vt(go); else go()
}

/** Rung nhẹ, chỉ khi máy hỗ trợ và người dùng bật. */
export function buzz(p: number | number[] = 8) {
  if (!prefs.haptics) return
  try { navigator.vibrate?.(p) } catch { /* not allowed */ }
}
