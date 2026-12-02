// Theo dõi giờ lái trên máy lái xe: báo trước & báo vượt ngưỡng (âm thanh + rung cho lái xe, thông báo đồng bộ cho chủ xe).
import { useEffect } from 'react'
import type { Driver, Vehicle } from '../../core/types'
import type { Scoped } from '../../core/store'
import { notify } from '../../core/notify'
import { chains, driveStats, fmtH, isoDay, LIMIT, PRE, segments, weekStart } from './hours'

const KEY = 'fp-drive-warn'
const seen = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }
function once(k: string) {
  const m = seen(); if (m[k]) return false
  m[k] = Date.now(); const cut = Date.now() - 9 * 24 * 3600_000
  for (const x of Object.keys(m)) if (m[x] < cut) delete m[x]
  try { localStorage.setItem(KEY, JSON.stringify(m)) } catch { /* đầy bộ nhớ */ }
  return true
}
export function checkDrive(s: Scoped, driver: Driver, vehicle?: Vehicle, now = Date.now()) {
  const st = driveStats(s.driveLogs, driver.id, now)
  if (!st.driving && st.cont === 0) return st
  const ch = chains(segments(s.driveLogs, driver.id, now)), c0 = ch[ch.length - 1]?.a ?? 0
  const plate = vehicle?.plate ? ` · xe ${vehicle.plate}` : '', T = s.tenant.id
  const toOwner = (title: string, body: string) => (['owner', 'dispatcher'] as const).forEach((role) => notify({ tenantId: T, role, level: 'khan', title, body, to: '/owner/lai-xe/gio-lai' }, { local: false }))
  const me = (level: 'khan' | 'cao', title: string, body: string) => notify({ tenantId: T, driverId: driver.id, level, title, body, to: '/driver/gio-lai' })
  if (st.cont >= LIMIT.cont) { if (once(`c4:${driver.id}:${c0}`)) { me('khan', 'Đã lái liên tục 4 giờ – dừng nghỉ ngay', 'Dừng xe nơi an toàn, nghỉ ít nhất 15 phút rồi bấm "Lái tiếp".'); toOwner(`${driver.name} lái liên tục quá 4 giờ`, `Đã lái ${fmtH(st.cont)} không nghỉ${plate}.`) } }
  else if (st.cont >= LIMIT.cont - PRE.cont && once(`c3:${driver.id}:${c0}`)) me('cao', `Còn 15 phút là đủ 4 giờ lái liên tục`, 'Tìm chỗ dừng nghỉ ít nhất 15 phút.')
  const day = isoDay(now), wk = weekStart(now)
  if (st.today >= LIMIT.day) { if (once(`d10:${driver.id}:${day}`)) { me('khan', 'Đã lái đủ 10 giờ hôm nay', 'Theo quy định không lái quá 10 giờ/ngày. Báo điều độ để đổi lái.'); toOwner(`${driver.name} lái quá 10 giờ hôm nay`, `Tổng ${fmtH(st.today)}${plate}.`) } }
  else if (st.today >= LIMIT.day - PRE.day && once(`d9:${driver.id}:${day}`)) me('cao', 'Còn 30 phút là đủ 10 giờ lái hôm nay', `Đã lái ${fmtH(st.today)} trong ngày.`)
  if (st.week >= LIMIT.week) { if (once(`w48:${driver.id}:${wk}`)) { me('khan', 'Đã lái đủ 48 giờ tuần này', 'Không nhận thêm chuyến trong tuần; báo điều độ.'); toOwner(`${driver.name} lái quá 48 giờ tuần này`, `Tổng ${fmtH(st.week)}${plate}.`) } }
  else if (st.week >= LIMIT.week - PRE.week && once(`w46:${driver.id}:${wk}`)) me('cao', 'Còn 2 giờ là đủ 48 giờ lái tuần này', `Đã lái ${fmtH(st.week)} từ thứ Hai.`)
  return st
}
/** Kiểm tra mỗi phút khi app lái xe đang mở. */
export function useDriveWatch(s: Scoped, driver: Driver, vehicle?: Vehicle) {
  useEffect(() => {
    const run = () => { try { checkDrive(s, driver, vehicle) } catch { /* bỏ qua */ } }
    run(); const t = setInterval(run, 60_000); return () => clearInterval(t)
  }, [s, driver, vehicle])
}
