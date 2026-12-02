import { PROJECT } from '../project'
// Mật khẩu băm PBKDF2-SHA256 (WebCrypto), muối ngẫu nhiên 16 byte. Định dạng: pbkdf2$<vòng lặp>$<muối b64>$<băm b64>.
const ITER = 210_000
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
async function derive(pw: string, salt: Uint8Array, iter: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: iter }, key, 256))
}
export async function hashPassword(pw: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return `pbkdf2$${ITER}$${b64(salt)}$${b64(await derive(pw, salt, ITER))}`
}
export async function verifyPassword(pw: string, stored: string) {
  const [alg, it, s, h] = String(stored || '').split('$')
  if (alg !== 'pbkdf2' || !it || !s || !h) return false
  const got = await derive(pw, unb64(s), Number(it)), want = unb64(h)
  if (got.length !== want.length) return false
  let diff = 0; for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i]
  return diff === 0
}
export const pwRule = (pw: string) => pw.length >= 6 ? null : 'Mật khẩu tối thiểu 6 ký tự'

/** Khoá đăng nhập gửi lên máy chủ: PBKDF2 100.000 vòng (muối theo SĐT) — mật khẩu gốc không rời khỏi máy.
 *  Máy chủ băm tiếp một lần nữa bằng PBKDF2 với muối ngẫu nhiên riêng trước khi lưu. */
export async function clientKey(phone: string, pw: string) {
  return b64(await derive(pw, new TextEncoder().encode(PROJECT.muoiMatKhau + phone), 100_000))
}
