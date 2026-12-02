import type { ComponentProps } from 'react'
import { MapView } from '../../ui/LazyMaps'
import { useLiveGps, withLive } from './live'
/** Bản đồ xe có vị trí trực tiếp (GPS điện thoại lái xe), tự cập nhật 20 giây/lần. */
export function LiveMap(p: ComponentProps<typeof MapView>) {
  const live = useLiveGps()
  return <MapView {...p} vehicles={withLive(p.vehicles, live)} />
}
