import { getDB, update } from '../../core/store'
import type { Vehicle, VehicleStatus } from '../../core/types'

export const STATUS: Record<VehicleStatus, { label: string; color: string; text: string }> = {
  running: { label: 'Đang chạy', color: '#22a447', text: 'text-[#15803d]' },
  stopped: { label: 'Dừng đỗ', color: '#f08a1c', text: 'text-[#b85309]' },
  warning: { label: 'Cảnh báo', color: '#e0262d', text: 'text-[#d9262c]' },
  offline: { label: 'Ngoại tuyến', color: '#8f959e', text: 'text-[#6b7280]' },
}
export const countByStatus = (vs: Vehicle[]) => {
  const c: Record<VehicleStatus, number> = { running: 0, stopped: 0, warning: 0, offline: 0 }
  vs.forEach((v) => c[v.status]++)
  return c
}

// ---------- Vị trí xe (lần cập nhật gần nhất; khi có API hộp đen GPS sẽ cập nhật liên tục) ----------
type Pos = { lng: number; lat: number; t: number; dir: 1 | -1; speed: number }
const pos = new Map<string, Pos>()
const subs = new Set<() => void>()
const tick = 0
export const getPos = (id: string) => pos.get(id)
export const getTick = () => tick
export function subscribeSim(f: () => void) { subs.add(f); return () => { subs.delete(f) } }
/** Vị trí xe = toạ độ lưu gần nhất (0,0 = chưa có vị trí → không vẽ trên bản đồ). */
export function startSim(vehicles: Vehicle[]) {
  for (const v of vehicles) if (!pos.get(v.id)?.t) pos.set(v.id, { lng: v.lng, lat: v.lat, t: 0, dir: 1, speed: v.speed })
  subs.forEach((f) => f())
}
/** Vị trí trực tiếp từ GPS (điện thoại lái xe / hộp đen) → di chuyển chấm xe trên bản đồ. */
export function setLivePos(id: string, p: { lat: number; lng: number; at: number; speed: number }) {
  const o = pos.get(id); if (o && o.t >= p.at) return
  pos.set(id, { lng: p.lng, lat: p.lat, t: p.at, dir: 1, speed: p.speed }); subs.forEach((f) => f())
}
/** Xoá xe khỏi đội. Không xoá khi xe đang chạy chuyến hoặc là xe của tài khoản tài xế đang dùng app. */
export function removeVehicle(id: string): string | null {
  const db = getDB()
  if (db.trips.some((t) => t.vehicleId === id && t.status === 'running')) return 'Xe đang chạy chuyến – chờ giao xong hoặc huỷ chuyến trước.'
  const drv = db.drivers.find((d) => d.vehicleId === id)
  if (drv && db.users.some((u) => u.driverId === drv.id)) return `Xe đang gán cho ${drv.name} (đang dùng app tài xế) – đổi xe cho tài xế trước.`
  update((d) => { d.vehicles = d.vehicles.filter((v) => v.id !== id); d.drivers.forEach((x) => { if (x.vehicleId === id) x.vehicleId = undefined }) })
  return null
}

/** Giao xe từ form Xe (ô "Lái xe chính"): ghi luôn vào hồ sơ lái xe để app lái xe thấy xe ngay, gỡ xe khỏi lái xe cũ,
 *  và báo cho lái xe mới (âm báo + rung trên app lái xe). Gọi sau khi lưu xe. */
export function syncVehicleDriver(vehicleId: string, driverId: string | undefined, prevDriverId?: string) {
  const db = getDB(), v = db.vehicles.find((x) => x.id === vehicleId)
  if (!v) return
  const now = Date.now()
  let changed = false
  update((d) => {
    for (const x of d.drivers) {
      const has = x.vehicleId === vehicleId || !!x.vehicleIds?.includes(vehicleId)
      if (x.id === driverId && x.vehicleId !== vehicleId) {
        x.vehicleIds = [vehicleId, ...(x.vehicleIds ?? []).filter((y) => y !== vehicleId)]
        x.vehicleId = vehicleId; x.updatedAt = now; x.synced = false; changed = true
      } else if (x.id !== driverId && has && (x.id === prevDriverId || x.vehicleId === vehicleId)) {
        x.vehicleIds = (x.vehicleIds ?? []).filter((y) => y !== vehicleId)
        if (x.vehicleId === vehicleId) x.vehicleId = x.vehicleIds[0]
        x.updatedAt = now; x.synced = false
      }
    }
  })
  if (changed && driverId) {
    void import('../../core/notify').then(({ notify }) => notify({ tenantId: v.tenantId, driverId, level: 'cao', title: `Bạn được giao xe ${v.plate}`, body: 'Mở app, bấm "Nhận xe" để xác nhận đã nhận xe.', to: '/driver' }, { local: false }))
  }
}
