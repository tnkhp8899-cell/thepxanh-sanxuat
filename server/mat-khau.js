// Băm mật khẩu phía máy chủ (tách từ api.js). Máy khách gửi "khoá" đã kéo giãn PBKDF2 100.000 vòng (muối theo SĐT);
// máy chủ băm tiếp PBKDF2 có muối ngẫu nhiên riêng trước khi lưu. Không bao giờ nhận/lưu mật khẩu gốc.
export const SRV_ITER = 100000
const enc = new TextEncoder()
export const b64 = (u) => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s) }
export const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
export async function pbkdf2(key, salt, iter) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256))
}
export async function hashKey(key) { const salt = crypto.getRandomValues(new Uint8Array(16)); return `pbkdf2$${SRV_ITER}$${b64(salt)}$${b64(await pbkdf2(key, salt, SRV_ITER))}` }
export async function verifyKey(key, stored) {
  const [alg, it, s, h] = String(stored || '').split('$')
  if (alg !== 'pbkdf2') return false
  const got = await pbkdf2(key, unb64(s), Number(it)), want = unb64(h)
  if (got.length !== want.length) return false
  let d = 0; for (let i = 0; i < got.length; i++) d |= got[i] ^ want[i]; return d === 0
}
export const keyOk = (k) => typeof k === 'string' && /^[A-Za-z0-9+/=]{40,64}$/.test(k)
