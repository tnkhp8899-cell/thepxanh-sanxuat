// Tự động nhắc hạn: đăng kiểm, bảo hiểm, bảo dưỡng theo km, bằng lái.
import type { Scoped } from '../../core/store'
import { estOdo, planOf } from '../gps/odo'
import { daysBetween, todayISO, viDate, num } from '../../core/format'

export interface Reminder { id: string; kind: 'registration' | 'insurance' | 'service' | 'license'; vehicleId?: string; plate?: string; title: string; detail: string; daysLeft: number; level: 'danger' | 'warning' | 'info'; due?: string }
const KIND_LABEL = { registration: 'đăng kiểm', insurance: 'bảo hiểm', service: 'bảo dưỡng', license: 'bằng lái' }
export function reminders(s: Scoped, horizonDays = 30): Reminder[] {
  const t = todayISO(), out: Reminder[] = []
  const lvl = (d: number): Reminder['level'] => (d <= 7 ? 'danger' : d <= 15 ? 'warning' : 'info')
  for (const v of s.vehicles) {
    for (const [kind, due] of [['registration', v.registrationDue], ['insurance', v.insuranceDue]] as const) {
      const d = daysBetween(t, due)
      if (d <= horizonDays) out.push({ id: `${kind}-${v.id}`, kind, vehicleId: v.id, plate: v.plate, due, daysLeft: d, level: lvl(d), title: d < 0 ? `Xe ${v.plate} đã quá hạn ${KIND_LABEL[kind]}` : `Xe ${v.plate} sắp hết hạn ${KIND_LABEL[kind]}`, detail: d < 0 ? `Quá hạn ${-d} ngày (hạn ${viDate(due)})` : d === 0 ? `Hết hạn hôm nay (${viDate(due)})` : `Còn ${d} ngày (hạn ${viDate(due)})` })
    }
    const odo = estOdo(v)
    for (const it of planOf(v)) {
      const km = Math.round(it.dueKm - odo); if (km > 1000) continue
      const d = Math.max(0, Math.round(km / 150)), tyre = it.kind === 'tyre'
      out.push({ id: `service-${v.id}-${it.id}`, kind: 'service', vehicleId: v.id, plate: v.plate, daysLeft: d, level: km <= 0 ? 'danger' : km <= 500 ? 'warning' : 'info', title: km < 0 ? `Xe ${v.plate} đã quá mốc: ${it.label}` : `Xe ${v.plate} sắp đến mốc: ${it.label}`, detail: km < 0 ? `Vượt mốc ${num(-km)} km (mốc ${num(it.dueKm)} km, odo ~${num(odo)} km)` : `Còn ${num(km)} km (mốc ${num(it.dueKm)} km, odo ~${num(odo)} km${tyre ? '' : `, ước ~${d} ngày`})` })
    }
  }
  for (const ty of s.tyres ?? []) {
    if (ty.status !== 'mounted' || ty.ownerType !== 'vehicle' || !(ty.normKm > 0)) continue
    const v = s.vehicles.find((x) => x.id === ty.ownerId); if (!v) continue
    const run = estOdo(v) - ty.installOdo, left = ty.normKm - run; if (run < ty.normKm * 0.9) continue
    out.push({ id: `tyre-${ty.id}`, kind: 'service', vehicleId: v.id, plate: v.plate, daysLeft: Math.max(0, Math.round(left / 150)), level: left <= 0 ? 'danger' : 'warning', title: left <= 0 ? `Lốp ${ty.serial} (${ty.position}) xe ${v.plate} đã hết định mức km` : `Lốp ${ty.serial} (${ty.position}) xe ${v.plate} sắp hết định mức km`, detail: `Đã chạy ${num(Math.round(run))}/${num(ty.normKm)} km` })
  }
  for (const d of s.drivers) {
    const n = daysBetween(t, d.licenseDue)
    if (n <= horizonDays) out.push({ id: `license-${d.id}`, kind: 'license', due: d.licenseDue, daysLeft: n, level: lvl(n), title: n < 0 ? `Bằng lái của ${d.name} đã hết hạn` : `Bằng lái của ${d.name} sắp hết hạn`, detail: n < 0 ? `Quá hạn ${-n} ngày (hạn ${viDate(d.licenseDue)})` : `Còn ${n} ngày (hạn ${viDate(d.licenseDue)})` })
  }
  const rank = { danger: 0, warning: 1, info: 2 }
  return out.sort((a, b) => rank[a.level] - rank[b.level] || a.daysLeft - b.daysLeft)
}
