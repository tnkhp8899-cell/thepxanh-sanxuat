import { useEffect, useState } from 'react'
import { Download, Share, Smartphone } from 'lucide-react'
import { APK_URL, isNativeApp } from '../core/native'
import { isIos, isIosSafari, isStandalone, useInstallPrompt } from './install'
import { PROJECT } from '../project'

type Props = { variant?: 'card' | 'compact'; showApk?: boolean; className?: string }

function IosShareIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 3v11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 7l4-4 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 11v8.2A1.8 1.8 0 0 0 7.8 21h8.4A1.8 1.8 0 0 0 18 19.2V11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export default function InstallGuide({ variant = 'card', showApk = false, className = '' }: Props) {
  const bip = useInstallPrompt()
  const [installed, setInstalled] = useState(() => isStandalone())
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(variant === 'card')

  useEffect(() => {
    const mq = window.matchMedia('(display-mode: standalone)')
    const sync = () => setInstalled(isStandalone())
    mq.addEventListener('change', sync)
    window.addEventListener('appinstalled', sync)
    return () => { mq.removeEventListener('change', sync); window.removeEventListener('appinstalled', sync) }
  }, [])

  if (isNativeApp() || installed) return null

  const ios = isIos()
  const safari = isIosSafari()

  const install = async () => {
    if (!bip) return
    setBusy(true)
    try { await bip.prompt(); await bip.userChoice } finally { setBusy(false) }
  }

  const steps = ios ? (
    safari ? (
      <ol className="mt-2 space-y-1.5 text-[13px] text-ink/90 list-decimal pl-5">
        <li>Bấm nút <b>Chia sẻ</b> <IosShareIcon className="inline-block w-4 h-4 -mt-0.5 text-primary align-text-bottom" /> (hình vuông có mũi tên lên) ở thanh Safari.</li>
        <li>Kéo xuống, chọn <b>Thêm vào MH chính</b>.</li>
        <li>Bấm <b>Thêm</b>.</li>
      </ol>
    ) : (
      <p className="mt-2 text-[13px] text-ink/90">Bạn đang mở bằng trình duyệt khác. Hãy mở trang này trong <b>Safari</b>, rồi bấm <b>Chia sẻ</b> → <b>Thêm vào MH chính</b>.</p>
    )
  ) : bip ? null : (
    <ol className="mt-2 space-y-1.5 text-[13px] text-ink/90 list-decimal pl-5">
      <li>Bấm nút menu <b>⋮</b> ở góc trên trình duyệt.</li>
      <li>Chọn <b>Thêm vào màn hình chính</b> hoặc <b>Cài đặt ứng dụng</b>.</li>
    </ol>
  )

  const cta = bip && !ios ? (
    <button type="button" onClick={install} disabled={busy} className="btn-primary h-10 px-4 flex items-center justify-center gap-2 text-[13.5px] disabled:opacity-70">
      <Download className="w-4 h-4" />{busy ? 'Đang mở…' : 'Cài đặt'}
    </button>
  ) : null

  const apk = showApk ? (
    <a href={APK_URL} download={PROJECT.slug + ".apk"} className="inline-block py-2 text-[12px] text-muted hover:text-ink underline underline-offset-2">Tải APK (tùy chọn)</a>
  ) : null

  if (variant === 'compact') {
    return (
      <div id="cai-dat-app" className={`card p-3 ${className}`}>
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg bg-[#e8f0ff] text-primary flex items-center justify-center shrink-0"><Smartphone className="w-[18px] h-[18px]" /></span>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-[13.5px]">Cài đặt lên màn hình chính</div>
            <div className="text-[11.5px] text-muted">Dùng như app, tự cập nhật, không cần tải lại.</div>
          </div>
          {cta ?? (
            <button type="button" onClick={() => setOpen((v) => !v)} className="hit px-1 text-primary text-[12.5px] font-semibold shrink-0">
              {open ? 'Thu gọn' : 'Hướng dẫn'}
            </button>
          )}
        </div>
        {(open || !bip || ios) && (steps || apk) && (
          <div className="mt-2 pt-2 border-t border-line">
            {ios && <div className="text-[12px] font-semibold text-muted flex items-center gap-1"><Share className="w-3.5 h-3.5" />{safari ? 'Trên iPhone (Safari)' : 'Mở bằng Safari'}</div>}
            {!ios && !bip && <div className="text-[12px] font-semibold text-muted">Trên Android (Chrome)</div>}
            {steps}
            {apk && <div className="mt-2">{apk}</div>}
          </div>
        )}
      </div>
    )
  }

  return (
    <div id="cai-dat-app" className={`card p-4 ${className}`}>
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-[#e8f0ff] text-primary flex items-center justify-center shrink-0"><Smartphone className="w-5 h-5" /></span>
        <div className="flex-1 min-w-0">
          <div className="font-bold text-[15px]">Cài đặt lên màn hình chính</div>
          <p className="text-[12.5px] text-muted mt-0.5">Dùng như app, tự cập nhật từ máy chủ, không cần tải cửa hàng hay cài lại.</p>
        </div>
      </div>
      {ios && <div className="mt-3 text-[12px] font-semibold text-muted flex items-center gap-1"><Share className="w-3.5 h-3.5" />{safari ? 'Trên iPhone (Safari)' : 'Mở bằng Safari'}</div>}
      {!ios && !bip && <div className="mt-3 text-[12px] font-semibold text-muted">Trên Android (Chrome)</div>}
      {steps}
      {cta && <div className="mt-3">{cta}</div>}
      {apk && <div className={cta || steps ? 'mt-2.5' : 'mt-3'}>{apk}</div>}
    </div>
  )
}
