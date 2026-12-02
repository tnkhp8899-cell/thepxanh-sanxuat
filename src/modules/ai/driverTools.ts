// Trợ lý cho lái xe / nhân viên dùng app lái xe: chỉ trả lời bằng dữ liệu CỦA CHÍNH NGƯỜI ĐÓ (máy chủ chỉ gửi xuống bản ghi của họ).
import type { Scoped } from '../../core/store'
import type { User } from '../../core/types'
import { addDays, num, todayISO, viDate, vnd } from '../../core/format'
import { driveStats } from '../drive/hours'
import { docsOf, docState, DOC_KIND } from '../fleet/docs'
import type { Card, Tool } from './tools'
import { gpsNow } from '../gps/tracker'
import { etaOf } from '../gps/live'
import { estOdo, planOf } from '../gps/odo'

export type DTool = 'xe' | 'chuyen' | 'chiphi' | 'ung' | 'luong' | 'giolai' | 'giayto' | 'viec' | 'diemgiao' | 'baoduong' | 'ngoai'
export const DTOOLS: DTool[] = ['xe', 'chuyen', 'chiphi', 'ung', 'luong', 'giolai', 'giayto', 'viec', 'diemgiao', 'baoduong', 'ngoai']
export const DRIVER_CHIPS: { q: string; t: DTool }[] = [
  { q: 'Xe của tôi là xe nào?', t: 'xe' }, { q: 'Chuyến của tôi tháng này', t: 'chuyen' }, { q: 'Chi phí tôi đã ghi tháng này', t: 'chiphi' },
  { q: 'Yêu cầu ứng tiền của tôi', t: 'ung' }, { q: 'Lương tháng gần nhất', t: 'luong' }, { q: 'Giờ lái hôm nay', t: 'giolai' },
  { q: 'Giấy tờ xe sắp hết hạn', t: 'giayto' }, { q: 'Việc được giao cho tôi', t: 'viec' },
  { q: 'Điểm giao tiếp theo, còn bao xa?', t: 'diemgiao' }, { q: 'Xe tôi bao giờ thay dầu, đảo lốp?', t: 'baoduong' },
]
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
export function driverRoute(q: string): DTool | null {
  const x = fold(q), chip = DRIVER_CHIPS.find((c) => c.q === q); if (chip) return chip.t
  if (/lai lo|loi nhuan|doanh thu|cong no|cong ty|ca doi|toan doi|xe khac|lai xe khac|nguoi khac|tai xe khac|luong cua (anh|chi|ong|ba|thang|tai xe)/.test(x)) return 'ngoai'
  if (/diem giao|giao o dau|giao cho ai|nguoi nhan|dia chi giao|con bao xa|bao gio (toi|den)|may gio (toi|den)|dan duong|chuyen tiep|chuyen sau|tiep theo|sap toi noi/.test(x)) return 'diemgiao'
  if (/bao duong|thay dau may|thay nhot|lop|\bodo\b|theo km|thay loc/.test(x)) return 'baoduong'
  if (/giay to|dang kiem|bao hiem|het han/.test(x)) return 'giayto'
  if (/gio lai|lai lien tuc|nghi/.test(x)) return 'giolai'
  if (/luong|phieu luong|thuc linh/.test(x)) return 'luong'
  if (/ung|tam ung|hoan chi|yeu cau/.test(x)) return 'ung'
  if (/chi phi|do dau|dau|phi/.test(x)) return 'chiphi'
  if (/chuyen|km|giao hang/.test(x)) return 'chuyen'
  if (/viec|nhiem vu/.test(x)) return 'viec'
  if (/xe|bien so/.test(x)) return 'xe'
  return null
}
const H = (n: number) => `${Math.floor(n / 3.6e6)} giờ ${Math.round((n % 3.6e6) / 6e4)} phút`

export function driverAnswer(s: Scoped, user: User, q: string, forced?: DTool | null): Card {
  const did = user.driverId ?? '', d = s.drivers.find((x) => x.id === did), t = todayISO(), m = t.slice(0, 7)
  const tool = forced ?? driverRoute(q)
  const card = (title: string, say: string, extra: Partial<Card> = {}): Card => ({ tool: 'status' as Tool, title, say, ...extra })
  if (!d) return card('Trợ lý', 'Chưa tải xong hồ sơ của bạn. Đợi app đồng bộ rồi hỏi lại nhé.', { empty: true })
  const vids = [d.vehicleId, ...(d.vehicleIds ?? [])].filter(Boolean) as string[]
  const vs = s.vehicles.filter((v) => vids.includes(v.id) || v.driverId === d.id)
  switch (tool) {
    case 'ngoai': return card('Trợ lý', 'Em chỉ trả lời về dữ liệu của chính bạn (xe được giao, chuyến, chi phí, lương, giờ lái, giấy tờ, bảo dưỡng). Thông tin của công ty hay người khác bạn hỏi văn phòng nhé.', { empty: true })
    case 'diemgiao': {
      const mine = s.trips.filter((x) => x.driverId === d.id && (x.status === 'running' || (x.status === 'pending' && x.date >= t)))
      const tr0 = mine.find((x) => x.status === 'running') ?? mine.sort((a, b) => (a.date + (a.departAt || '')).localeCompare(b.date + (b.departAt || '')))[0]
      if (!tr0) return card('Điểm giao tiếp theo', 'Bạn chưa có chuyến nào đang chạy hoặc sắp chạy.', { empty: true })
      const g = gpsNow().pos, fresh = g && Date.now() - g.at < 15 * 60e3, dest = tr0.destLat != null && tr0.destLng != null ? { lat: tr0.destLat, lng: tr0.destLng } : null
      const e = fresh && dest ? etaOf(g!, dest, g!.speed > 5 ? g!.speed : null) : null, hm = (ms: number) => new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
      const where = tr0.deliveryAddress || tr0.to, nav = dest ? `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(where)}`
      return card('Điểm giao tiếp theo', `${tr0.status === 'running' ? 'Chuyến đang chạy' : `Chuyến ${tr0.date === t ? 'hôm nay' : viDate(tr0.date)}${tr0.departAt ? ` lúc ${tr0.departAt}` : ''}`} ${tr0.orderNo ?? tr0.code}: giao tại ${where}${tr0.receiverName ? `, người nhận ${tr0.receiverName}` : ''}.${tr0.arrivedAt ? ' Bạn đã đến điểm giao.' : e ? ` Còn khoảng ${num(e.km, 1)} km, dự kiến đến lúc ${hm(e.at)}.` : !dest ? ' Chuyến chưa có toạ độ điểm giao.' : ' Bật GPS chuyến để em tính quãng đường còn lại.'}`,
        { kpis: [{ label: 'Còn lại', value: e ? `${num(e.km, 1)} km` : '—' }, { label: 'Dự kiến đến', value: e ? hm(e.at) : tr0.etaAt || '—' }], table: { head: ['Mục', 'Thông tin'], rows: [['Tuyến', `${tr0.from} → ${tr0.to}`], ['Địa chỉ giao', where], ['Người nhận', [tr0.receiverName, tr0.receiverPhone].filter(Boolean).join(' · ') || '—']] }, link: { to: nav, label: 'Dẫn đường' } })
    }
    case 'baoduong': {
      const items = vs.flatMap((v) => { const o = estOdo(v); return planOf(v).map((m) => ({ v, m, o, left: m.dueKm - o })) }).sort((a, b) => a.left - b.left)
      if (!items.length) return card('Bảo dưỡng xe của tôi', vs.length ? 'Xe của bạn chưa được đặt mốc bảo dưỡng theo km. Hỏi văn phòng nhé.' : 'Bạn chưa được giao xe nào.', { empty: true })
      const f = (x: typeof items[number]) => `${x.m.label.toLowerCase()} ${x.left <= 0 ? `đã quá ${num(-x.left)} km` : `còn ${num(x.left)} km`}`
      return card('Bảo dưỡng xe của tôi', `Xe ${items[0].v.plate} (odo ~${num(items[0].o)} km): ${items.filter((x) => x.v.id === items[0].v.id).slice(0, 3).map(f).join('; ')}.${items[0].left <= 0 ? ' Báo văn phòng để xếp lịch bảo dưỡng.' : ''}`,
        { kpis: [{ label: 'Quá hạn', value: String(items.filter((x) => x.left <= 0).length), tone: items.some((x) => x.left <= 0) ? 'bad' : 'ok' }, { label: 'Gần nhất', value: items[0].left <= 0 ? 'quá hạn' : `${num(items[0].left)} km` }], table: { head: ['Xe', 'Hạng mục', 'Còn lại'], rows: items.slice(0, 8).map((x) => [x.v.plate, x.m.label, x.left <= 0 ? `quá ${num(-x.left)} km` : `${num(x.left)} km`]) } })
    }
    case 'xe': return vs.length ? card('Xe của tôi', `Bạn đang được giao ${vs.length} xe: ${vs.map((v) => v.plate).join(', ')}.`, { table: { head: ['Biển số', 'Hiệu xe', 'Định mức dầu'], rows: vs.map((v) => [v.plate, v.model || '—', v.fuelNormL100 ? `${num(v.fuelNormL100, 1)} L/100km` : '—']) }, link: { to: '/driver', label: 'Mở Nhận xe' } }) : card('Xe của tôi', 'Bạn chưa được giao xe. Khi chủ giao xe, app sẽ báo và hiện nút "Nhận xe".', { empty: true })
    case 'chuyen': { const tr = s.trips.filter((x) => x.driverId === d.id && x.date.slice(0, 7) === m), done = tr.filter((x) => x.status === 'delivered')
      return card('Chuyến của tôi tháng này', tr.length ? `Tháng này bạn có ${tr.length} chuyến, đã giao xong ${done.length}, tổng ${num(done.reduce((a, x) => a + x.distanceKm, 0))} km.` : 'Tháng này bạn chưa có chuyến nào.', { empty: !tr.length, kpis: [{ label: 'Tổng chuyến', value: num(tr.length) }, { label: 'Đã giao', value: num(done.length), tone: 'ok' }, { label: 'Km đã chạy', value: num(done.reduce((a, x) => a + x.distanceKm, 0)) }, { label: 'Lương chuyến tạm tính', value: vnd(done.reduce((a, x) => a + (x.driverPay ?? 0), 0)) }], link: { to: '/driver/bao-cao', label: 'Xem báo cáo của tôi' } }) }
    case 'chiphi': { const cs = s.costs.filter((c) => c.driverId === d.id && c.date.slice(0, 7) === m), sum = cs.reduce((a, c) => a + c.amount, 0), fuel = cs.filter((c) => c.type === 'fuel')
      return card('Chi phí tôi đã ghi tháng này', cs.length ? `Bạn đã ghi ${cs.length} khoản, tổng ${vnd(sum)}, trong đó dầu ${num(fuel.reduce((a, c) => a + (c.liters ?? 0), 0))} lít.` : 'Tháng này bạn chưa ghi khoản chi nào.', { empty: !cs.length, kpis: [{ label: 'Tổng chi', value: vnd(sum) }, { label: 'Dầu (lít)', value: num(fuel.reduce((a, c) => a + (c.liters ?? 0), 0)) }], link: { to: '/driver/chi-phi', label: 'Ghi chi phí' } }) }
    case 'ung': { const a = s.advances.filter((x) => x.driverId === d.id), wait = a.filter((x) => x.status === 'cho' || x.status === 'duyet'), held = a.filter((x) => x.status === 'da_ung' || x.status === 'cho_qt')
      return card('Yêu cầu ứng / hoàn chi / lương', a.length ? `Bạn có ${wait.length} yêu cầu đang chờ (${vnd(wait.reduce((x, y) => x + y.amount, 0))}) và đang giữ ${vnd(held.reduce((x, y) => x + y.amount, 0))} tạm ứng.` : 'Bạn chưa gửi yêu cầu nào. Bấm "Yêu cầu" để xin ứng tiền, hoàn chi mua đồ hoặc thanh toán lương.', { empty: !a.length, table: a.length ? { head: ['Mã', 'Ngày', 'Số tiền', 'Trạng thái'], rows: a.slice(-6).reverse().map((x) => [x.code, viDate(x.date), vnd(x.amount), x.status]) } : undefined, link: { to: '/driver/tam-ung', label: 'Mở Yêu cầu' } }) }
    case 'luong': { const p = s.payslips.filter((x) => x.driverId === d.id).sort((a, b) => b.month.localeCompare(a.month))[0]
      return p ? card(`Lương tháng ${+p.month.slice(5)}/${p.month.slice(0, 4)}`, `Thực lĩnh ${vnd(p.net)} (tổng thu nhập ${vnd(p.gross)}, khấu trừ ${vnd(p.deduct)}).`, { kpis: [{ label: 'Thực lĩnh', value: vnd(p.net), tone: 'ok' }, { label: 'Khấu trừ', value: vnd(p.deduct) }], link: { to: '/driver/luong', label: 'Xem phiếu lương' } }) : card('Lương', 'Chưa có phiếu lương nào gửi cho bạn.', { empty: true, link: { to: '/driver/luong', label: 'Mở Lương' } }) }
    case 'giolai': { const st = driveStats(s.driveLogs, d.id)
      return card('Giờ lái của tôi', `Hôm nay bạn đã lái ${H(st.today)}, tuần này ${H(st.week)}.${st.driving ? ` Đang lái liên tục ${H(st.cont)} – quá 4 giờ phải nghỉ 15 phút.` : ''}`, { kpis: [{ label: 'Hôm nay', value: H(st.today) }, { label: 'Tuần này', value: H(st.week) }], link: { to: '/driver/gio-lai', label: 'Mở Giờ lái' } }) }
    case 'giayto': { const rows = vs.flatMap((v) => docsOf(s, v).map((x) => ({ v, x, st: docState(x.expires) }))).filter((r) => r.x.expires && r.x.expires <= addDays(t, 30))
      return card('Giấy tờ xe sắp hết hạn', rows.length ? `${rows.length} giấy tờ hết hạn trong 30 ngày tới.` : 'Không có giấy tờ nào sắp hết hạn trong 30 ngày.', { empty: !rows.length, table: rows.length ? { head: ['Xe', 'Giấy tờ', 'Hạn'], rows: rows.map((r) => [r.v.plate, DOC_KIND[r.x.kind as keyof typeof DOC_KIND] ?? String(r.x.kind), viDate(r.x.expires!)]) } : undefined, link: { to: '/driver/giay-to', label: 'Mở Giấy tờ xe' } }) }
    case 'viec': { const tk = s.tasks.filter((x) => x.driverId === d.id && x.status === 'open')
      return card('Việc được giao', tk.length ? `Bạn còn ${tk.length} việc chưa xong.` : 'Bạn không còn việc nào chưa xong.', { empty: !tk.length, table: tk.length ? { head: ['Việc', 'Hạn'], rows: tk.map((x) => [x.title, x.due ? viDate(x.due) : '—']) } : undefined, link: { to: '/driver/viec', label: 'Mở Việc được giao' } }) }
  }
  return card('Trợ lý', 'Em trả lời được về xe của bạn, chuyến, điểm giao tiếp theo, chi phí, yêu cầu ứng tiền, lương, giờ lái, giấy tờ xe, bảo dưỡng và việc được giao. Bạn chọn một câu gợi ý bên dưới nhé.', { empty: true })
}
