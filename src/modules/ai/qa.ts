// Hỏi đáp báo cáo bằng tiếng Việt — phân tích câu hỏi theo từ khoá/luật (chạy offline, không gửi dữ liệu ra ngoài).
import type { Scoped } from '../../core/store'
import { norm } from './text'
import { pnlByVehicle, RANGE_LABEL, type Range, totals } from '../reports/service'
import { countByStatus } from '../vehicles/service'
import { reminders } from './reminders'
import { anomalies } from './anomaly'
import { trieu, vnd, num, todayISO } from '../../core/format'
import { tripsToday } from '../trips/service'

export interface Answer { text: string; table?: { head: string[]; rows: (string | number)[][] }; intent: string }
export const SUGGESTIONS = ['Tháng này xe nào lỗ nhất?', 'Xe nào lãi nhiều nhất tháng trước?', 'Tổng chi phí xăng dầu tuần này?', 'Hôm nay có bao nhiêu chuyến?', 'Xe nào sắp hết hạn đăng kiểm?', 'Có chi phí nào bất thường không?', 'Tài xế nào chạy nhiều chuyến nhất tháng này?', 'Lãi lỗ xe 29C-567.89 tháng này?']

function detectRange(q: string): Range {
  if (/hom nay|ngay nay|today/.test(q)) return 'today'
  if (/tuan|7 ngay/.test(q)) return 'week'
  if (/thang truoc|thang roi/.test(q)) return 'lastMonth'
  if (/nam nay|ca nam/.test(q)) return 'year'
  return 'month'
}
const fmtRow = (r: ReturnType<typeof pnlByVehicle>[number]) => [r.plate, trieu(r.revenue), trieu(r.cost), trieu(r.profit)]

export function ask(s: Scoped, question: string): Answer {
  const q = norm(question), range = detectRange(q), rl = RANGE_LABEL[range].toLowerCase()
  const rows = pnlByVehicle(s, range).filter((r) => r.trips > 0 || r.cost > 0)
  const plateM = question.match(/\d{2}[A-Z]{1,2}-?\d{3}\.?\d{2}/i) ?? question.match(/\b\d{3}\.\d{2}\b/)
  const has = (re: RegExp) => re.test(q)

  if (plateM) {
    const key = plateM[0].replace(/[-.]/g, '').toUpperCase()
    const r = pnlByVehicle(s, range).find((x) => x.plate.replace(/[-.]/g, '').toUpperCase().endsWith(key))
    if (r) return { intent: 'vehicle', text: `Xe ${r.plate} ${rl}: ${r.trips} chuyến, ${num(r.km)} km. Doanh thu ${vnd(r.revenue)}, chi phí ${vnd(r.cost)} (dầu ${trieu(r.fuel)}, cầu đường ${trieu(r.toll)}, sửa chữa ${trieu(r.repair)}). ${r.profit >= 0 ? 'Lãi' : 'Lỗ'} ${vnd(Math.abs(r.profit))}.` }
  }
  if (has(/\blo\b|lo nhat|thua lo|bi lo|am tien/)) {
    const sorted = [...rows].sort((a, b) => a.profit - b.profit), w = sorted[0]
    if (!w) return { intent: 'loss', text: `Chưa có dữ liệu ${rl}.` }
    const losers = sorted.filter((r) => r.profit < 0)
    return { intent: 'loss', text: w.profit < 0 ? `${RANGE_LABEL[range]}, xe lỗ nhất là ${w.plate}: lỗ ${vnd(-w.profit)} (doanh thu ${trieu(w.revenue)}, chi phí ${trieu(w.cost)}, trong đó sửa chữa ${trieu(w.repair)}, dầu ${trieu(w.fuel)}). Có ${losers.length} xe đang lỗ.` : `${RANGE_LABEL[range]} không có xe nào lỗ. Xe lãi thấp nhất là ${w.plate} (${trieu(w.profit)}).`, table: { head: ['Biển số', 'Doanh thu', 'Chi phí', 'Lãi/Lỗ'], rows: sorted.slice(0, 5).map(fmtRow) } }
  }
  if (has(/lai nhat|loi nhat|lai nhieu|loi nhieu|hieu qua|lai cao|loi nhuan cao|lai nhieu nhat/)) {
    const sorted = [...rows].sort((a, b) => b.profit - a.profit), b = sorted[0]
    return { intent: 'profit', text: `${RANGE_LABEL[range]}, xe lãi nhiều nhất là ${b.plate}: lãi ${vnd(b.profit)} từ ${b.trips} chuyến.`, table: { head: ['Biển số', 'Doanh thu', 'Chi phí', 'Lãi/Lỗ'], rows: sorted.slice(0, 5).map(fmtRow) } }
  }
  if (has(/bat thuong|gian lan|hut dau|trom|nghi van|canh bao chi phi/)) {
    const a = anomalies(s)
    return { intent: 'anomaly', text: a.length ? `AI phát hiện ${a.length} điểm bất thường:\n` + a.slice(0, 5).map((x) => `• ${x.title}: ${x.detail}`).join('\n') : 'Không phát hiện chi phí bất thường trong 21 ngày qua.' }
  }
  if (has(/xang|dau|nhien lieu|do dau/) && !has(/dau tu/)) {
    const fuel = rows.reduce((a, r) => a + r.fuel, 0), lit = rows.reduce((a, r) => a + r.liters, 0)
    const top = [...rows].sort((a, b) => b.fuel - a.fuel).slice(0, 5)
    return { intent: 'fuel', text: `Chi phí nhiên liệu ${rl}: ${vnd(fuel)} cho ${num(lit, 0)} lít (bình quân ${vnd(lit ? fuel / lit : 0)}/lít). Xe tốn dầu nhất: ${top[0]?.plate ?? '—'} (${trieu(top[0]?.fuel ?? 0)}).`, table: { head: ['Biển số', 'Lít', 'Tiền dầu'], rows: top.map((r) => [r.plate, num(r.liters), trieu(r.fuel)]) } }
  }
  if (has(/dang kiem|bao hiem|bao duong|het han|den han|bang lai/)) {
    let list = reminders(s, 60)
    if (has(/dang kiem/)) list = list.filter((r) => r.kind === 'registration')
    else if (has(/bao hiem/)) list = list.filter((r) => r.kind === 'insurance')
    else if (has(/bao duong/)) list = list.filter((r) => r.kind === 'service')
    else if (has(/bang lai/)) list = list.filter((r) => r.kind === 'license')
    return { intent: 'reminder', text: list.length ? `Có ${list.length} mục sắp đến hạn:\n` + list.map((r) => `• ${r.title} — ${r.detail}`).join('\n') : 'Không có mục nào sắp đến hạn trong 60 ngày tới.' }
  }
  if (has(/tai xe|lai xe|nhan vien/)) {
    const m = new Map<string, number>()
    s.trips.filter((t) => pnlRangeDate(t.date, range)).forEach((t) => m.set(t.driverId, (m.get(t.driverId) ?? 0) + 1))
    const list = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => [s.drivers.find((d) => d.id === id)?.name ?? id, n])
    return { intent: 'driver', text: list.length ? `Tài xế chạy nhiều chuyến nhất ${rl}: ${list[0][0]} (${list[0][1]} chuyến).` : 'Chưa có dữ liệu.', table: { head: ['Tài xế', 'Số chuyến'], rows: list } }
  }
  if (has(/chuyen|don hang/)) {
    if (range === 'today') { const t = tripsToday(s), done = t.filter((x) => x.status === 'delivered').length; return { intent: 'trips', text: `Hôm nay có ${t.length} chuyến: đã hoàn thành ${done}, đang chạy ${t.filter((x) => x.status === 'running').length}, chờ nhận ${t.filter((x) => x.status === 'pending').length}.` } }
    const n = rows.reduce((a, r) => a + r.trips, 0)
    return { intent: 'trips', text: `${RANGE_LABEL[range]} có ${num(n)} chuyến, tổng ${num(rows.reduce((a, r) => a + r.km, 0))} km.` }
  }
  if (has(/bao nhieu xe|xe dang chay|dang chay|dung do|ngoai tuyen|trang thai/)) {
    const c = countByStatus(s.vehicles)
    return { intent: 'status', text: `Đội có ${s.vehicles.length} xe: ${c.running} đang chạy, ${c.stopped} dừng đỗ, ${c.warning} cảnh báo, ${c.offline} ngoại tuyến.` }
  }
  if (has(/chi phi|ton kem|tieu ton|chi tieu/)) {
    const top = [...rows].sort((a, b) => b.cost - a.cost).slice(0, 5)
    const sum = (k: 'fuel' | 'toll' | 'repair' | 'other') => rows.reduce((a, r) => a + r[k], 0)
    return { intent: 'cost', text: `Tổng chi phí ${rl}: ${vnd(totals(s, range).cost)} — nhiên liệu ${trieu(sum('fuel'))}, cầu đường ${trieu(sum('toll'))}, sửa chữa ${trieu(sum('repair'))}. ${top[0] ? `Xe tốn nhất: ${top[0].plate}.` : 'Chưa có chi phí xe nào được ghi.'}`, table: { head: ['Biển số', 'Doanh thu', 'Chi phí', 'Lãi/Lỗ'], rows: top.map(fmtRow) } }
  }
  if (has(/doanh thu|thu nhap|tien ve|lai|loi nhuan|ket qua/)) {
    const t = totals(s, range), top = [...rows].sort((a, b) => b.revenue - a.revenue).slice(0, 5)
    return { intent: 'revenue', text: `${RANGE_LABEL[range]}: doanh thu ${vnd(t.revenue)}, chi phí ${vnd(t.cost)}, lãi gộp ${vnd(t.profit)} (biên lãi ${num(t.revenue ? (t.profit / t.revenue) * 100 : 0)}%).`, table: { head: ['Biển số', 'Doanh thu', 'Chi phí', 'Lãi/Lỗ'], rows: top.map(fmtRow) } }
  }
  return { intent: 'help', text: `Em chưa hiểu câu hỏi. Anh/chị thử hỏi về: lãi/lỗ, doanh thu, chi phí, xăng dầu, chuyến, tài xế, hạn đăng kiểm/bảo hiểm, chi phí bất thường. Ví dụ: "${SUGGESTIONS[0]}" (dữ liệu tính đến ${todayISO().split('-').reverse().join('/')}).` }
}
import { inRange as pnlRangeDate } from '../reports/service'
