// Phần bổ sung cho màn hình chính lái xe (tách riêng để thêm lối tắt mới không đụng TripsScreen).
import type { LucideIcon } from 'lucide-react'
import { MessageCircle, Truck } from 'lucide-react'
import { useDriverCtx } from './ctx'
import { unreadFor } from '../../modules/chat/service'
export const hhmmOf = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` }
export function useQuickTilesExtra(): { l: string; to: string; I: LucideIcon; c: string; badge?: number }[] {
  const { s, driver } = useDriverCtx()
  const pend = s.trips.filter((t) => t.driverId === driver.id && t.status === 'pending').length
  return [{ l: 'Chạy xe', to: '/driver/chay-xe', I: Truck, c: '#ea580c', badge: pend }, { l: 'Chat với chủ', to: '/driver/chat', I: MessageCircle, c: '#0d9488', badge: unreadFor(s, 'driver', driver.id) }]
}
