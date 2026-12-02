// Dữ liệu ban đầu khi cài mới: KHÔNG có dữ liệu mẫu. Người dùng đầu tiên đăng ký công ty trên máy này.
import type { DB, Params } from './types'
import { todayISO } from './format'

export const DB_VERSION = 6
export const DEFAULT_PARAMS = (): Params => ({ fuelPrice: 0, minMarginPct: 8, repairPerKm: 0, mgmtMonthly: 0, blockOverdueDays: 60, fuelTolerancePct: 8, notifyEmail: '', zaloOA: '', notifyInApp: true, notifyEmailOn: false, notifyZaloOn: false })
export function emptyDB(): DB {
  return {
    version: DB_VERSION, seedDate: todayISO(), tenants: [], users: [], opsSeeded: [],
    vehicles: [], drivers: [], trips: [], costs: [], incidents: [], maintenance: [], customers: [], routes: [], trailers: [], cargoTypes: [], tyres: [], etcStations: [], etcTxns: [],
    suppliers: [], funds: [], vouchers: [], advances: [], fuelPrices: [], allocations: [], plans: [], quotes: [], cashCounts: [], tasks: [], hist: [], assets: [], handovers: [],
    attendance: [], payItems: [], payPaid: [], leaves: [], notices: [], inspections: [], workOrders: [], driveLogs: [], vehicleDocs: [], driverScores: [], bankAccounts: [], payslips: [], audit: [], chats: [], staff: [],
  }
}
