import { PROJECT } from '../project'
// Nhận biết đang chạy trong vỏ app Android FleetPro (WebView) và gọi các hàm native.
declare global { interface Window { FleetProNative?: { versionCode: () => number; versionName: () => string; openAuth: (url: string) => void; openExternal: (url: string) => void; retry: () => void } } }
export const nativeVersion = (): number | null => { const m = navigator.userAgent.match(new RegExp(PROJECT.uaApp + '/(\\d+)')); return m ? Number(m[1]) : null }
export const isNativeApp = () => nativeVersion() !== null
/** Mở trang đăng nhập OAuth: trong app Android -> Chrome Custom Tab; trên web -> chuyển trang. */
export function openAuthUrl(url: string) {
  if (window.FleetProNative?.openAuth) window.FleetProNative.openAuth(url)
  else location.href = url
}
/** Vite base, always with a trailing slash ('/' or '/xe/'). */
export const appBase = () => import.meta.env.BASE_URL || '/'
/** Public asset URL that respects the Vite base path. */
export function assetUrl(path: string) {
  return appBase() + String(path).replace(/^\//, '')
}
export const APK_URL = assetUrl('app.apk')
