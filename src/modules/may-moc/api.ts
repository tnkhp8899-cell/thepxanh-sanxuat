// Máy móc & bảo trì. API /api/sx/may. Bảng sx_may.
import { sx } from '../../core/sx-api'
export const listMay = () => sx.list('may')
export const createMay = (body: unknown) => sx.create('may', body)
export const patchMay = (id: string, body: unknown) => sx.patch('may', id, body)
