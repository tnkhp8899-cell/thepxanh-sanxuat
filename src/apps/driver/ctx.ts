import type { Vehicle } from '../../core/types'
import { currentUser, scoped, useDB } from '../../core/store'
import type { Driver, User } from '../../core/types'
// Người dùng cuối cùng hợp lệ: khi phiên vừa bị xoá (đăng xuất / hết hạn), các màn hình còn mở dùng tạm
// thông tin này trong khoảnh khắc trước khi Guard chuyển về /login — không văng lỗi "reading 'tenantId'".
let last: User | null = null
export function useDriverCtx() {
  useDB((d) => d) // re-render on changes
  const cur = currentUser(); if (cur) last = cur
  const user = (cur ?? last)!
  if (!user) throw new Error('Phiên đăng nhập đã hết – vui lòng đăng nhập lại')
  const s = scoped(user.tenantId)
  const driver = s.drivers.find((d) => d.id === user.driverId)! // có thể chưa có khi vừa đăng nhập → DriverApp hiện màn chờ
  // Xe được giao có thể ghi ở hồ sơ lái xe (vehicleId / vehicleIds – form Lái xe) HOẶC ở xe (driverId – ô "Lái xe chính" của form Xe).
  const vehicle: Vehicle | undefined = driver ? assignedVehicle(s.vehicles, driver) : undefined
  return { user, s, driver, vehicle, tenantId: user.tenantId }
}
/** Xe chính của lái xe: ưu tiên xe ghi trong hồ sơ lái xe, rồi tới xe có "Lái xe chính" là người này. */
export function assignedVehicle(vehicles: Vehicle[], d: Pick<Driver, 'id' | 'vehicleId' | 'vehicleIds'>): Vehicle | undefined {
  const ids = [d.vehicleId, ...(d.vehicleIds ?? [])].filter(Boolean)
  for (const id of ids) { const v = vehicles.find((x) => x.id === id); if (v) return v }
  return vehicles.find((v) => v.driverId === d.id)
}
