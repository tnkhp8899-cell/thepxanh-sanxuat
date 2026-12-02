// Hiểu câu hỏi → chọn công cụ + khoảng thời gian. Bước 1: luật từ khoá (tức thì, chạy cả khi mất mạng).
// Bước 2 (khi không hiểu): hỏi máy chủ (mô hình ngôn ngữ chỉ chọn công cụ, KHÔNG tạo con số).
import { norm } from './text'
import { call } from '../../core/api'
import type { Period, Tool } from './tools'
import { addDays, todayISO } from '../../core/format'

export interface Route { tool: Tool; period: Period; plate?: string; day?: string }
export const TOOLS: Tool[] = ['pnl', 'revenue', 'cost', 'fuel', 'trips', 'vehicles', 'drivers', 'debts', 'expiring', 'safety', 'hours', 'anomaly', 'status', 'where', 'maint', 'dispatch', 'brief']
export function periodOf(question: string, def: Period = 'month'): Period {
  const q = norm(question)
  const m = q.match(/thang (\d{1,2})(?:[/ -](\d{4}))?/)
  if (m && !/thang (nay|truoc)/.test(q)) { const t = todayISO(), mo = +m[1]; if (mo >= 1 && mo <= 12) { let y = m[2] ? +m[2] : +t.slice(0, 4); if (!m[2] && mo > +t.slice(5, 7)) y--; return `m:${y}-${String(mo).padStart(2, '0')}` } }
  if (/hom nay|ngay nay/.test(q)) return 'today'
  if (/tuan|7 ngay/.test(q)) return 'week'
  if (/thang truoc|thang roi/.test(q)) return 'lastMonth'
  if (/\bquy\b/.test(q)) return 'quarter'
  if (/nam nay|ca nam|\bnam\b/.test(q)) return 'year'
  return def
}
export function localRoute(question: string): Route | null {
  const q = norm(question), has = (re: RegExp) => re.test(q)
  const plate = question.match(/\d{2}[A-Z]{1,2}-?\d{3}\.?\d{2}/i)?.[0]
  const p = (d: Period = 'month') => periodOf(question, d)
  const day = has(/ngay mai/) ? addDays(todayISO(), 1) : has(/ngay kia/) ? addDays(todayISO(), 2) : has(/hom qua/) ? addDays(todayISO(), -1) : todayISO()
  if (has(/tom tat|tinh hinh|bao cao nhanh|hom nay (the nao|ra sao)|co gi moi|diem tin/)) return { tool: 'brief', period: 'today' }
  if (has(/theo km|thay dau may|thay nhot may|thay lop|dao lop|lop xe|moc bao duong|sap bao duong|den han bao duong|bao duong|\bodo\b/)) return { tool: 'maint', period: p(), plate }
  if (has(/\bo dau\b|toi dau|den dau|vi tri|bao gio (toi|den)|may gio (toi|den)|khi nao (toi|den)|gio den|sap den|sap toi|con bao xa/)) return { tool: 'where', period: 'today', plate }
  if (has(/xe (nao )?(con )?trong|xe ranh|lich dieu xe|bang dieu xe|dieu xe|trung gio|trung lich|chua gan xe|chua co xe/) || (has(/ngay mai|ngay kia/) && has(/chuyen|xe|lich/))) return { tool: 'dispatch', period: 'today', day }
  if (has(/gio lai|lai lien tuc|qua gio|vuot gio|vi pham gio/)) return { tool: 'hours', period: p('week') }
  if (has(/an toan|diem lai|cham diem|diem thi dua/)) return { tool: 'safety', period: p() }
  if (has(/cong no|phai thu|khach no|no qua han|\bno\b/)) return { tool: 'debts', period: p() }
  if (has(/het han|den han|dang kiem|bao hiem|giay to|phu hieu|bang lai/)) return { tool: 'expiring', period: p() }
  if (has(/bat thuong|gian lan|hut dau|nghi van/)) return { tool: 'anomaly', period: p() }
  if (has(/xang|dau|nhien lieu|dinh muc/) && !has(/dau tu|dau thang|dau nam/)) return { tool: 'fuel', period: p() }
  if (has(/tai xe|lai xe|nhan vien/) && has(/nhieu|nhat|xep hang|gioi|cham chi|top/)) return { tool: 'drivers', period: p() }
  if (has(/chuyen|don hang|dung gio|tre gio/)) return { tool: 'trips', period: p() }
  if (plate) return { tool: 'pnl', period: p(), plate }
  if (has(/dang chay|mat tin hieu/) && !has(/lai|lo\b|doanh thu|chi phi/)) return { tool: 'status', period: p() }
  if (has(/xe nao|theo xe|tung xe|xep hang xe|xe lai|xe lo|top xe/)) return { tool: 'vehicles', period: p() }
  if (has(/chi phi|ton kem|tieu ton|chi tieu|khoan chi/)) return { tool: 'cost', period: p() }
  if (has(/doanh thu|thu nhap|tien ve|doanh so/)) return { tool: 'revenue', period: p() }
  if (has(/\blai\b|\blo\b|loi nhuan|ket qua kinh doanh|lai lo|loi lo/)) return { tool: 'pnl', period: p() }
  if (has(/dang chay|trang thai|bao nhieu xe|mat tin hieu|dung do/)) return { tool: 'status', period: p() }
  return null
}
export async function serverRoute(question: string): Promise<Route | null> {
  try {
    const r = await call<{ tool?: string; period?: string; plate?: string }>('POST', '/ai', { q: question.slice(0, 300) }, { timeout: 9000 })
    if (!r.tool || !TOOLS.includes(r.tool as Tool)) return null
    const per = (['today', 'week', 'month', 'lastMonth', 'quarter', 'year'] as const).includes(r.period as 'month') ? r.period as Period : periodOf(question)
    const q = norm(question), day = /ngay mai|\bmai\b/.test(q) ? addDays(todayISO(), 1) : /ngay kia/.test(q) ? addDays(todayISO(), 2) : undefined
    return { tool: r.tool as Tool, period: per, plate: r.plate || undefined, day }
  } catch { return null }
}

/** Câu hỏi ghép ("lãi tháng này và xe nào tốn dầu") → nhiều công cụ (tối đa 3). */
export function multiRoute(question: string): Route[] | null {
  const parts = question.split(/\s+(?:và|với cả|rồi|còn|thêm)\s+|[;?]\s*|,\s+(?=\S)/i).map((x) => x.trim()).filter((x) => x.length > 3)
  if (parts.length < 2) return null
  const rs = parts.map((x) => localRoute(x)).filter((x): x is Route => !!x), seen = new Set<string>(), out: Route[] = []
  for (const r of rs) { const k = r.tool + (r.plate ?? ''); if (!seen.has(k)) { seen.add(k); out.push(r) } }
  return out.length >= 2 ? out.slice(0, 3) : null
}
/** Hỏi nối tiếp ("còn tháng trước thì sao?", "xe 15C-222.22 thì sao?") → dùng lại công cụ câu trước. */
export function followRoute(question: string, last: Route | null): Route | null {
  if (!last) return null
  const q = norm(question), plate = question.match(/\d{2}[A-Z]{1,2}-?\d{3}\.?\d{2}/i)?.[0]
  const hasPer = /hom nay|tuan|7 ngay|thang|\bquy\b|\bnam\b|ngay mai|ngay kia|hom qua/.test(q)
  if (!(hasPer || plate) || !(/^(con|the|vay|nhung|neu)\b/.test(q) || /thi sao|the nao|ra sao|nhi\b|\?$/.test(q) || q.split(' ').length <= 5)) return null
  const day = /ngay mai/.test(q) ? addDays(todayISO(), 1) : /ngay kia/.test(q) ? addDays(todayISO(), 2) : /hom qua/.test(q) ? addDays(todayISO(), -1) : last.day
  return { ...last, period: hasPer ? periodOf(question, last.period) : last.period, plate: plate ?? last.plate, day }
}
