import { sk } from '../project'
// Gọi máy chủ API. Mặc định cùng nguồn, dưới đường dẫn gốc của app: <BASE_URL>api (vd <basePath>api).
// Đổi bằng biến VITE_API lúc build nếu máy chủ nằm chỗ khác. Không có máy chủ → dùng "Xem bản demo" (dữ liệu mẫu, chỉ trên máy).
export const API = (import.meta.env.VITE_API as string | undefined) || ((import.meta.env.BASE_URL || '/').replace(/\/?$/, '/') + 'api')
const TKEY = sk('token')
export const getToken = () => localStorage.getItem(TKEY)
export const setToken = (t: string | null) => { if (t) localStorage.setItem(TKEY, t); else localStorage.removeItem(TKEY) }

export class ApiError extends Error { status: number; constructor(msg: string, status: number) { super(msg); this.status = status } }
/** Lỗi mạng (không tới được máy chủ) → status 0. */
export async function call<T>(method: string, path: string, body?: unknown, opts: { timeout?: number; raw?: BodyInit; type?: string } = {}): Promise<T> {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), opts.timeout ?? 20000)
  const tok = getToken()
  let r: Response
  try {
    r = await fetch(API + path, {
      method, signal: ctl.signal, cache: 'no-store',
      headers: { ...(opts.raw ? { 'content-type': opts.type || 'application/octet-stream' } : body !== undefined ? { 'content-type': 'application/json' } : {}), ...(tok ? { authorization: 'Bearer ' + tok } : {}) },
      body: opts.raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
    })
  } catch { throw new ApiError('Không kết nối được máy chủ – kiểm tra mạng rồi thử lại', 0) } finally { clearTimeout(timer) }
  const j = await r.json().catch(() => null) as (T & { error?: string }) | null
  if (!r.ok) throw new ApiError(j?.error || `Lỗi máy chủ (${r.status})`, r.status)
  return j as T
}
export async function fetchBlob(path: string): Promise<Blob> {
  const tok = getToken()
  const r = await fetch(API + path, { headers: tok ? { authorization: 'Bearer ' + tok } : {} })
  if (!r.ok) throw new ApiError('Không tải được ảnh', r.status)
  return r.blob()
}
