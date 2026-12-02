import type { DB, Params } from './types'
import { todayISO } from './format'

export const DB_VERSION = 7
export const DEFAULT_PARAMS = (): Params => ({ notifyEmail: '', notifyInApp: true, notifyEmailOn: false })
export function emptyDB(): DB {
  return { version: DB_VERSION, seedDate: todayISO(), tenants: [], users: [], notices: [] }
}
