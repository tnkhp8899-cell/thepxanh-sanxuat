// Mọi bản ghi nghiệp vụ trên máy chủ có tenant_id lấy từ phiên. Phía máy khách chỉ giữ hồ sơ công ty, người dùng và thông báo (dữ liệu sản xuất gọi API /api/sx/* hoặc nằm cục bộ bản khung).
export type ID = string
export interface Base { id: ID; tenantId: ID; updatedAt: number; synced?: boolean }

export interface CompanyProfile {
  legalName: string; shortName: string; taxCode: string; address: string; phone: string; email: string
  bankAccount: string; bankName: string; director: string; chiefAccountant: string; cashier: string
  logo?: string; branches: string[]
}
/** Tham số thông báo / chạy song song. Định mức lương–điện nằm ở bảng sx_dinh_muc_cp. */
export interface Params { notifyEmail: string; notifyInApp: boolean; notifyEmailOn: boolean; parallelStart?: string }

export interface Tenant { id: ID; name: string; plan: 'free' | 'basic' | 'pro' | 'enterprise'; createdAt: string; profile?: CompanyProfile; params?: Params; perms?: Partial<Record<Role, string[]>> }
/** Mã vai trò giữ như khung gốc (máy chủ dùng lại được); nhãn tiếng Việt ở perm.ts. */
export type Role = 'owner' | 'manager' | 'accountant' | 'dispatcher' | 'driver'
export interface User extends Base { phone?: string; email: string; password: string; name: string; role: Role; driverId?: ID; branch?: string; active?: boolean; mustChange?: boolean; vaiTroId?: string }

export type NoticeLevel = 'khan' | 'cao' | 'thuong'
export interface Notice extends Base { userId?: ID; role?: Role; driverId?: ID; level: NoticeLevel; title: string; body: string; to?: string; at: number; read?: boolean; photoId?: string }

export interface DB {
  version: number
  seedDate: string
  tenants: Tenant[]
  users: User[]
  notices: Notice[]
}
