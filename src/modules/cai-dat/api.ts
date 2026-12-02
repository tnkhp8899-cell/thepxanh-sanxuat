// Cài đặt / CMS. API /api/users, /api/me — không thuộc /api/sx.
import { call } from '../../core/api'
export const listUsers = () => call<{ users: unknown[] }>('GET', '/users')
