import { update, getDB } from '../../core/store'
import type { Cost, CostType } from '../../core/types'
import { todayISO, uid } from '../../core/format'

/** Nhóm chi phí xe: dầu · phí cầu đường (ETC/BOT, theo chuyến) · sửa chữa & bảo dưỡng · phụ tùng (thuộc sửa chữa) · phí bảo trì đường bộ (định kỳ) · khác. */
export const COST_TYPE: Record<CostType, string> = { fuel: 'Nhiên liệu', toll: 'Phí cầu đường (ETC/BOT)', repair: 'Sửa chữa & bảo dưỡng', parts: 'Phụ tùng', roadfee: 'Phí bảo trì đường bộ', other: 'Khác' }
export const COST_GROUP: Record<CostType, string> = { fuel: 'Nhiên liệu', toll: 'Phí cầu đường', repair: 'Sửa chữa & bảo dưỡng', parts: 'Sửa chữa & bảo dưỡng', roadfee: 'Giấy tờ & phí định kỳ', other: 'Khác' }
export const DEFAULT_FUEL_PRICE = 19850

/** Đơn giá dầu lần gần nhất của tài xế/xe — dùng để điền sẵn. */
export function lastFuelPrice(tenantId: string, vehicleId?: string) {
  const list = getDB().costs.filter((c) => c.tenantId === tenantId && c.type === 'fuel' && c.unitPrice && (!vehicleId || c.vehicleId === vehicleId))
  list.sort((a, b) => (a.date < b.date ? 1 : -1))
  return list[0]?.unitPrice ?? DEFAULT_FUEL_PRICE
}
export function addCosts(items: Omit<Cost, 'id' | 'updatedAt' | 'synced' | 'date'>[]) {
  update((d) => items.forEach((c) => d.costs.push({ ...c, id: uid('c'), date: todayISO(), updatedAt: Date.now(), synced: false })))
}
