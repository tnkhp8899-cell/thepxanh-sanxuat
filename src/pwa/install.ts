// Phát hiện môi trường PWA và lưu sự kiện beforeinstallprompt (chỉ phát một lần).
import { useSyncExternalStore } from 'react'

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let bip: BeforeInstallPromptEvent | null = null
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

function onBeforeInstall(e: Event) {
  e.preventDefault()
  bip = e as BeforeInstallPromptEvent
  emit()
}
function onInstalled() {
  bip = null
  emit()
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', onBeforeInstall)
  window.addEventListener('appinstalled', onInstalled)
}

export const getInstallPrompt = () => bip
export function useInstallPrompt() {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, getInstallPrompt)
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches
}

export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  if (/iPad|iPhone|iPod/i.test(ua)) return true
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
}

/** Safari thật trên iOS — chỉ Safari mới thêm được vào MH chính. */
export function isIosSafari(): boolean {
  if (!isIos()) return false
  const ua = navigator.userAgent
  if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|YaBrowser|GSA\/|FBAN|FBAV|Instagram|Line\/|MicroMessenger|Twitter/i.test(ua)) return false
  return /Safari/i.test(ua)
}
