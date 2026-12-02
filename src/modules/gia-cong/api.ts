// Sổ dây gia công theo khách. API /api/sx/gc-so, /api/sx/so-gc. Bảng sx_gc_so.
import { sx } from '../../core/sx-api'
export const soGc = (khach: string) => sx.getPath<{ items: unknown[] }>('so-gc?khach=' + encodeURIComponent(khach))
export const ghiNhanTra = (body: unknown) => sx.create('gc-so', body)
