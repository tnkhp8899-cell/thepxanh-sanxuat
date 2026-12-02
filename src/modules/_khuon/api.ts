// Đổi 'mau' thành tên bảng trên máy chủ (/api/sx/<ten>), khai báo thêm ở T trong server/sx.js + migration.
import { sx } from '../../core/sx-api'
import type { Mau } from './types'
export const list = () => sx.list<Mau>('mau')
export const create = (body: Partial<Mau>) => sx.create<Mau>('mau', body)
export const patch = (id: string, body: Partial<Mau>) => sx.patch<Mau>('mau', id, body)
export const remove = (id: string) => sx.remove('mau', id)
