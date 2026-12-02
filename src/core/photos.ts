// Ảnh chụp (tài sản, chấm công, hoá đơn): nén WebP ~1600px, lưu IndexedDB rồi tải lên kho ảnh máy chủ; máy khác tải về khi xem.
import { idbGet, idbSet } from './idb'
import { uid } from './format'

const urls = new Map<string, string>()
export async function compressToWebp(file: Blob, max = 1600, q = 0.8): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => null)
  const img: CanvasImageSource & { width: number; height: number } = bmp ?? await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file) })
  const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas')
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', q))
  return out && out.type === 'image/webp' ? out : await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', q))
}
export async function savePhoto(file: Blob, opts: { max?: number; q?: number } = {}) {
  const blob = await compressToWebp(file, opts.max, opts.q), id = uid('ph')
  await idbSet(`ph:${id}`, blob)
  urls.set(id, URL.createObjectURL(blob))
  void import('./sync').then((m) => m.queuePhoto(id)) // gửi lên máy chủ khi có mạng
  return id
}
export async function photoURL(id: string): Promise<string> {
  if (urls.has(id)) return urls.get(id)!
  let u = ''
  if (id.startsWith('data:')) u = id
  else {
    let b = await idbGet<Blob>(`ph:${id}`)
    if (!b) { // ảnh chụp trên máy khác → tải từ máy chủ rồi lưu đệm
      const { fetchBlob } = await import('./api')
      b = await fetchBlob('/media/' + encodeURIComponent(id)).catch(() => undefined)
      if (!b) throw new Error('Chưa tải được ảnh (máy chụp chưa gửi lên hoặc đang mất mạng).')
      await idbSet(`ph:${id}`, b).catch(() => {})
    }
    u = URL.createObjectURL(b)
  }
  urls.set(id, u); return u
}

/** Tải trước ảnh về máy (để xem được khi mất mạng). Trả về số ảnh đã có trên máy. */
export async function prefetchPhotos(ids: string[]): Promise<number> {
  let ok = 0
  for (const id of ids) {
    if (!id || id.startsWith('data:')) { ok++; continue }
    try { if (await idbGet<Blob>(`ph:${id}`)) { ok++; continue } } catch { continue }
    if (!navigator.onLine) continue
    try { const { fetchBlob } = await import('./api'); const b = await fetchBlob('/media/' + encodeURIComponent(id)); await idbSet(`ph:${id}`, b); ok++ } catch { /* thử lại lần sau */ }
  }
  return ok
}
