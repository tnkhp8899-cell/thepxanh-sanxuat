// Đọc số tiền bằng chữ tiếng Việt (dùng trên phiếu thu, phiếu chi).
const D = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']
function tri(n: number, full: boolean) {
  const h = Math.floor(n / 100), t = Math.floor((n % 100) / 10), u = n % 10, out: string[] = []
  if (full || h) out.push(D[h] + ' trăm')
  if (t > 1) out.push(D[t] + ' mươi')
  else if (t === 1) out.push('mười')
  else if ((full || h) && u) out.push('lẻ')
  if (u) out.push(t > 1 && u === 1 ? 'mốt' : t >= 1 && u === 5 ? 'lăm' : t > 1 && u === 4 ? 'tư' : D[u])
  return out.join(' ')
}
export function docSo(n: number) {
  n = Math.round(Math.abs(n)); if (!n) return 'Không đồng'
  const units = ['', ' nghìn', ' triệu', ' tỷ', ' nghìn tỷ', ' triệu tỷ'], parts: string[] = []
  let i = 0, first = true
  const groups: number[] = []; while (n > 0) { groups.push(n % 1000); n = Math.floor(n / 1000) }
  for (i = groups.length - 1; i >= 0; i--) { const g = groups[i]; if (g) { parts.push(tri(g, !first) + units[i]); } first = false }
  const s = parts.join(' ').replace(/\s+/g, ' ').trim()
  return s.charAt(0).toUpperCase() + s.slice(1) + ' đồng'
}
