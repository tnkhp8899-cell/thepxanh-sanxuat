import { update } from '../../core/store'
import { todayISO, uid, addDays } from '../../core/format'

export const SERVICE_INTERVAL_KM = 10000
export function addMaintenance(tenantId: string, vehicleId: string, kind: string, cost: number, odometerKm: number) {
  update((d) => {
    d.maintenance.push({ id: uid('m'), tenantId, vehicleId, kind, cost, odometerKm, date: todayISO(), updatedAt: Date.now(), synced: true })
    const v = d.vehicles.find((x) => x.id === vehicleId)
    if (v) {
      if (/bảo dưỡng|dầu/i.test(kind)) v.nextServiceKm = odometerKm + SERVICE_INTERVAL_KM
      if (/đăng kiểm/i.test(kind)) v.registrationDue = addDays(todayISO(), 180)
      if (/bảo hiểm/i.test(kind)) v.insuranceDue = addDays(todayISO(), 365)
      if (odometerKm > v.odometerKm) { v.odometerKm = odometerKm; v.odoAt = Date.now() }
    }
  })
}
