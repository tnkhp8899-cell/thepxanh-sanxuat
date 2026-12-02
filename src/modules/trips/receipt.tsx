// Chữ ký người nhận & biên nhận giao hàng: lưu chữ ký thành ảnh trên kho R2, hiển thị (kể cả chữ ký cũ base64), gửi link biên nhận cho khách.
import { useState } from 'react'
import { Share2, Loader2 } from 'lucide-react'
import type { Trip } from '../../core/types'
import { Photo, toast } from '../../ui/kit'

/** Ảnh chữ ký (data URL từ khung ký) → ảnh trên máy + hàng đợi gửi lên R2. Trả mã ảnh. */
export async function saveSignature(dataUrl: string) {
  const { savePhoto } = await import('../../core/photos')
  const blob = await (await fetch(dataUrl)).blob()
  return savePhoto(blob, { max: 1200, q: 0.92 })
}
export function SigView({ id, legacy, className = 'h-16 w-48', alt = 'Chữ ký người nhận' }: { id?: string; legacy?: string; className?: string; alt?: string }) {
  if (id) return <Photo id={id} className={`${className} object-contain bg-white border border-line rounded`} alt={alt} />
  if (legacy) return <img src={legacy} alt={alt} className={`${className} object-contain bg-white border border-line rounded`} />
  return null
}
export const signerLine = (t: Trip) => t.signedBy ? `${t.signedBy.name}${t.signedBy.phone ? ` · ${t.signedBy.phone}` : ''} · ${new Date(t.signedBy.at).toLocaleString('vi-VN')}` : t.signature ? 'Đã ký (chuyến cũ, chưa ghi tên)' : ''

/** Nút "Gửi biên nhận cho khách": tạo link riêng (khách mở không cần đăng nhập) → chia sẻ Zalo/SMS/email hoặc chép link. */
export function ShareReceipt({ t, className = 'btn-ghost btn-md' }: { t: Trip; className?: string }) {
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try {
      const { syncNow, pendingCount } = await import('../../core/sync')
      for (let i = 0; i < 12; i++) { await syncNow().catch(() => false); if (!pendingCount()) break; await new Promise((r) => setTimeout(r, 900)) } // chờ chuyến + ảnh chữ ký lên máy chủ
      const { call } = await import('../../core/api')
      const { url } = await call<{ url: string }>('POST', '/bien-nhan-link', { tripId: t.id }).catch((e) => { toast(String((e as Error)?.message ?? 'Không tạo được link – kiểm tra mạng'), 'err'); return { url: '' } })
      if (!url) return
      const title = `Biên nhận giao hàng ${t.orderNo ?? t.code}`
      const text = `${title}: ${t.from} → ${t.to}${t.signedBy ? `, người nhận ${t.signedBy.name} đã ký` : ''}.`
      if (navigator.share) await navigator.share({ title, text, url }).catch(() => {})
      else { await navigator.clipboard?.writeText(url).catch(() => {}); toast('Đã chép link biên nhận – dán vào Zalo/SMS gửi khách') }
      document.documentElement.dataset.receiptUrl = url
    } finally { setBusy(false) }
  }
  return <button type="button" className={className} disabled={busy} onClick={go} data-testid="share-receipt">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}Gửi biên nhận cho khách</button>
}
