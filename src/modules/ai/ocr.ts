// Đọc hoá đơn bằng OCR THẬT chạy trên trình duyệt (tesseract.js, tiếng Việt + Anh).
// Lần đầu sẽ tải ~10MB dữ liệu ngôn ngữ từ CDN, sau đó được service worker lưu cache.
import { norm } from './text'

export interface OcrResult { text: string; total?: number; liters?: number; unitPrice?: number; confidence: number }
type Progress = (p: number, status: string) => void

let workerP: Promise<import('tesseract.js').Worker> | null = null
async function getWorker(onProgress?: Progress) {
  if (!workerP) workerP = (async () => {
    const { createWorker } = await import('tesseract.js')
    return createWorker('vie+eng', 1, { logger: (m: { progress: number; status: string }) => onProgress?.(m.progress, m.status) })
  })()
  return workerP
}

const toNum = (s: string) => {
  s = s.replace(/\s/g, '')
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ''))
  return Number(s.replace(',', '.'))
}
export function parseReceipt(text: string): Omit<OcrResult, 'confidence' | 'text'> {
  const lines = text.split(/\n+/).map((l) => ({ raw: l, n: norm(l) }))
  const numsIn = (l: string) => (l.match(/\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?/g) ?? []).map(toNum).filter((x) => !isNaN(x))
  let total: number | undefined, liters: number | undefined, unitPrice: number | undefined
  for (const { raw, n } of lines) {
    const ns = numsIn(raw)
    if (!ns.length) continue
    if (total === undefined && /(thanh tien|tong cong|tong tien|tong|total|amount|phai tra)/.test(n)) total = Math.max(...ns.filter((x) => x >= 1000), 0) || undefined
    if (unitPrice === undefined && /(don gia|gia ban|price|gia\/l)/.test(n)) unitPrice = ns.find((x) => x >= 10000 && x <= 60000)
    if (liters === undefined && /(so luong|so lit|lit\b|lít|\bl\b|qty|lượng)/.test(n + ' ' + raw.toLowerCase())) liters = ns.find((x) => x > 0 && x < 1000 && !Number.isInteger(x)) ?? ns.find((x) => x > 0 && x < 1000)
  }
  // Ưu tiên số đứng ngay trước chữ "lít"/"lit"/"L"
  for (const { raw } of lines) { const m = raw.match(/(\d+(?:[.,]\d+)?)\s*(lít|lit|ltr|l)\b/i); if (m) { liters = toNum(m[1]); break } }
  if (total === undefined) { const all = lines.flatMap((l) => numsIn(l.raw)).filter((x) => x >= 10000); if (all.length) total = Math.max(...all) }
  // Kiểm tra chéo: số lít × đơn giá phải ≈ thành tiền
  if (total && unitPrice && (!liters || Math.abs(liters * unitPrice - total) / total > 0.05)) liters = Math.round((total / unitPrice) * 100) / 100
  if (liters && unitPrice && !total) total = Math.round(liters * unitPrice)
  if (total && unitPrice && !liters) liters = Math.round((total / unitPrice) * 100) / 100
  return { total, liters, unitPrice }
}
export async function recognizeReceipt(image: string | Blob, onProgress?: Progress): Promise<OcrResult> {
  const w = await getWorker(onProgress)
  const { data } = await w.recognize(image)
  return { text: data.text, confidence: data.confidence, ...parseReceipt(data.text) }
}

/** Tạo một ảnh hoá đơn xăng dầu MẪU để thử OCR khi không có hoá đơn thật. */
export function sampleReceiptDataURL(liters = 45.5, price = 19850) {
  const c = document.createElement('canvas'); c.width = 620; c.height = 560
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#111'
  const L = (t: string, y: number, size = 26, bold = false, x = 40) => { g.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`; g.fillText(t, x, y) }
  L('CỬA HÀNG XĂNG DẦU SỐ 15', 60, 30, true)
  L('Petrolimex Hà Nội - QL1A, Gia Lâm', 100, 22)
  L('HOÁ ĐƠN BÁN LẺ', 150, 28, true, 190)
  L('Mặt hàng: Dầu DO 0,05S-II', 210)
  L(`Số lượng: ${liters.toFixed(2).replace('.', ',')} lít`, 260)
  L(`Đơn giá: ${price.toLocaleString('vi-VN')} đ`, 310)
  const total = Math.round(liters * price)
  L(`Thành tiền: ${total.toLocaleString('vi-VN')} đ`, 370, 30, true)
  L('Biển số: 29C-123.45', 430)
  L('Cảm ơn quý khách!', 500, 22, false, 200)
  return c.toDataURL('image/png')
}
