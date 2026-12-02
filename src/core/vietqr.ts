// Mã VietQR (chuẩn EMVCo, dịch vụ NAPAS 247 chuyển tới số tài khoản – QRIBFTTA). Tạo ngay trên máy, không gọi API ngoài.
import BANK_LIST from './banks.json'
/** Danh sách ngân hàng NAPAS/VietQR đầy đủ (api.vietqr.io/v2/banks, lưu sẵn trong app): BIN, mã, tên ngắn, tên đầy đủ, logo. */
export const BANKS: { bin: string; code: string; name: string; full: string; logo: string }[] = BANK_LIST
export const bankOf = (bin?: string) => BANKS.find((b) => b.bin === bin)
export const bankName = (bin?: string) => BANKS.find((b) => b.bin === bin)?.name ?? '—'
const tlv = (id: string, v: string) => id + String(v.length).padStart(2, '0') + v
export function crc16(s: string) {
  let c = 0xffff
  for (const b of new TextEncoder().encode(s)) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff }
  return c.toString(16).toUpperCase().padStart(4, '0')
}
/** Bỏ dấu, chỉ giữ ký tự an toàn cho nội dung chuyển khoản. */
export const ascii = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9 .,\-/]/g, ' ').replace(/\s+/g, ' ').trim()
export function vietqr({ bin, account, amount, note }: { bin: string; account: string; amount?: number; note?: string }) {
  if (!BANKS.some((b) => b.bin === bin)) throw new Error('Chưa chọn ngân hàng hợp lệ')
  const acc = account.replace(/\s/g, '')
  if (!/^[0-9A-Za-z]{4,19}$/.test(acc)) throw new Error('Số tài khoản phải 4–19 ký tự chữ/số')
  const amt = amount ? Math.round(amount) : 0
  const mai = tlv('00', 'A000000727') + tlv('01', tlv('00', bin) + tlv('01', acc)) + tlv('02', 'QRIBFTTA')
  let s = tlv('00', '01') + tlv('01', amt ? '12' : '11') + tlv('38', mai) + tlv('53', '704') + (amt ? tlv('54', String(amt)) : '') + tlv('58', 'VN')
  const n = ascii(note ?? '').slice(0, 50); if (n) s += tlv('62', tlv('08', n))
  s += '6304'
  return s + crc16(s)
}
/** Vẽ mã QR thành SVG (tải thư viện khi cần). */
export async function qrSvg(text: string, size = 220) {
  const { default: qrcode } = await import('qrcode-generator')
  const q = qrcode(0, 'M'); q.addData(text); q.make()
  const n = q.getModuleCount(), cell = size / (n + 8)
  let d = ''
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${((c + 4) * cell).toFixed(2)} ${((r + 4) * cell).toFixed(2)}h${cell.toFixed(2)}v${cell.toFixed(2)}h-${cell.toFixed(2)}z`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Mã VietQR"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#0b1e3f"/></svg>`
}
