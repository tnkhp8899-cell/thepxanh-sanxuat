// QR dùng chung: đọc QR từ ảnh (BarcodeDetector → jsQR, tải khi cần), vẽ QR (thư viện qrcode, tải khi cần), đường dẫn tem QR.
// Tem lệnh: <gốc>/owner/lenh-sx/kanban?lenh=<id>  ·  tem cuộn dây (phiếu nhập): <gốc>/owner/kho-day/nhap?cuon=<id>. Điện thoại quét bằng camera là mở thẳng.
import { useEffect, useState } from 'react'

export const linkQr = (loai: 'lenh' | 'cuon', id: string) => `${location.origin}${(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')}owner/${loai === 'lenh' ? 'lenh-sx/kanban?lenh=' : 'kho-day/nhap?cuon='}${encodeURIComponent(id)}`
/** Nội dung QR (đường dẫn tem) → { loai, id } nếu là tem của app. */
export function docTem(s: string): { loai: 'lenh' | 'cuon'; id: string } | null {
  try { const u = new URL(s), l = u.searchParams.get('lenh'), c = u.searchParams.get('cuon'); return l ? { loai: 'lenh', id: l } : c ? { loai: 'cuon', id: c } : null } catch { return null }
}
export async function docAnhQr(f: File): Promise<string | null> {
  const bmp = await createImageBitmap(f)
  const BD = (globalThis as any).BarcodeDetector
  if (BD) { try { const r = await new BD({ formats: ['qr_code'] }).detect(bmp); if (r?.[0]?.rawValue) return r[0].rawValue } catch { /* rơi về jsQR */ } }
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k)
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.drawImage(bmp, 0, 0, w, h)
  const { default: jsQR } = await import('jsqr'), d = g.getImageData(0, 0, w, h)
  return jsQR(d.data, w, h, { inversionAttempts: 'attemptBoth' })?.data ?? null
}
export function QrSvg({ text, size = 120 }: { text: string; size?: number }) {
  const [svg, setSvg] = useState('')
  useEffect(() => { let on = true; void import('qrcode').then((q) => q.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })).then((s) => on && setSvg(s)); return () => { on = false } }, [text])
  return <span role="img" aria-label="Mã QR" style={{ width: size, height: size, display: 'inline-block' }} dangerouslySetInnerHTML={{ __html: svg }} />
}
