// Trang tổng quan (KPI, lệnh mở, tồn dây). Không có bảng riêng — đọc từ các API khác.
import { sx } from '../../core/sx-api'
import type { Lenh } from '../_shared/sample'
export const listLenh = () => sx.list<Lenh>('lenh')
export const tonDay = () => sx.getPath<{ items: unknown[] }>('ton-day')
