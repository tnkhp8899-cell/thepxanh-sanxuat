// Thông tin giao hàng của 1 chuyến cho lái xe: khách, người nhận, SĐT, địa chỉ giao, điểm dừng, link dẫn đường.
import type { Scoped } from '../../core/store'
import type { Trip } from '../../core/types'
export const mapsDir = (dest: string, origin?: string) => `https://www.google.com/maps/dir/?api=1${origin ? `&origin=${encodeURIComponent(origin)}` : ''}&destination=${encodeURIComponent(dest)}&travelmode=driving`
export function tripInfo(s: Scoped, t: Trip) {
  const cu = s.customers.find((c) => c.id === t.customerId) ?? s.customers.find((c) => c.name === t.customer)
  const address = t.deliveryAddress || cu?.address || t.to
  const phone = (t.receiverPhone || cu?.phone || '').replace(/[^\d+]/g, '')
  const receiver = t.receiverName || cu?.contact || ''
  const stops = [...(t.stops ?? []), address].filter(Boolean)
  return { cu, address, phone, receiver, stops, nav: mapsDir(address, t.status === 'pending' ? t.from : undefined), pickupNav: mapsDir(t.from) }
}
