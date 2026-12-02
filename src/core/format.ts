export const vnd = (n: number) => new Intl.NumberFormat('vi-VN').format(Math.round((Number(n) || 0) / 1000) * 1000) + 'đ'   // quy tắc giao diện: làm tròn nghìn, đủ số
export const num = (n: number, d = 0) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: d }).format(n)
/** 86500000 -> "86,5 triệu" */
export const trieu = (n: number) => {
  const a = Math.abs(n)
  if (a >= 1e9) return num(n / 1e9, 2) + ' tỷ'
  if (a >= 1e6) return num(n / 1e6, 1) + ' triệu'
  if (a >= 1e3) return num(n / 1e3, 0) + 'k'
  return num(n)
}
export const tr = (n: number) => num(n / 1e6, 1) + 'tr'
export const todayISO = () => toISO(new Date())
export const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return toISO(d) }
export const daysBetween = (a: string, b: string) => Math.round((new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()) / 86400000)
export const viDate = (iso?: string) => { if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso ? String(iso) : '—'; const [y, m, d] = iso.slice(0, 10).split('-'); return `${d}/${m}/${y}` }
export const uid = (p = '') => p + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-5)
export const hhmm = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
/** Chữ viết tắt cho logo tạm: bỏ "Công ty / TNHH / CP / Vận tải…" → "Kiểm Thử" → "KT". */
export const initials = (name: string) => {
  const w = String(name || '').replace(/\b(công ty|cong ty|cty|tnhh|cổ phần|cp|mtv|một thành viên|vận tải|thương mại|dịch vụ|và|tm|dv|vt|xnk)\b/giu, ' ').split(/\s+/).filter(Boolean)
  const src = w.length ? w : String(name || 'FP').split(/\s+/)
  return (src.length >= 2 ? src[0][0] + src[src.length - 1][0] : src[0].slice(0, 2)).toUpperCase()
}
