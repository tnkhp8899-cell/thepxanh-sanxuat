import { useEffect, useState } from 'react'
import { nativeVersion, assetUrl } from '../core/native'

/** Chỉ hiện trong app Android khi vỏ app (native) có bản mới. Giao diện web thì luôn tự cập nhật. */
export default function NativeUpdateBanner() {
  const [latest, setLatest] = useState<{ versionCode: number; versionName: string; url: string } | null>(null)
  const cur = nativeVersion()
  useEffect(() => { if (cur !== null && navigator.onLine) fetch(assetUrl('android-version.json'), { cache: 'no-store' }).then((r) => r.json()).then(setLatest).catch(() => {}) }, [cur])
  if (cur === null || !latest || latest.versionCode <= cur) return null
  return (
    <div className="fixed z-[999] left-3 right-3 top-3 bg-white border border-line shadow-lg rounded-xl p-3 text-sm flex items-center gap-3">
      <span className="flex-1">Có bản app Android mới ({latest.versionName}). Tải về để cài đè, dữ liệu vẫn giữ nguyên.</span>
      <a href={latest.url && /^https?:\/\//i.test(latest.url) ? latest.url : assetUrl(latest.url || 'app.apk')} className="btn-accent px-3 py-2 text-[13px]">Tải về</a>
    </div>
  )
}
