// Mô hình dữ liệu sẵn sàng đa doanh nghiệp (multi-tenant): mọi bản ghi đều có tenantId.
export type ID = string
export interface Base { id: ID; tenantId: ID; updatedAt: number; synced?: boolean }

export interface CompanyProfile { legalName: string; shortName: string; taxCode: string; address: string; phone: string; email: string; bankAccount: string; bankName: string; director: string; chiefAccountant: string; cashier: string; logo?: string; branches: string[] }
export interface Params { fuelPrice: number; minMarginPct: number; repairPerKm: number; mgmtMonthly: number; blockOverdueDays: number; fuelTolerancePct: number; notifyEmail: string; zaloOA: string; notifyInApp: boolean; notifyEmailOn: boolean; notifyZaloOn: boolean; parallelStart?: string; score?: ScoreCfg; ops?: OpsParams }
/** Tham số vận hành (sheet THAM_SO / DATA của file Excel cũ) – mỗi doanh nghiệp một bộ, sửa ở Cài đặt › Tham số vận hành. Tỷ suất LN mục tiêu dùng chung `minMarginPct`. */
export interface OpsParams { emptyFactor?: number; costNormLPerKm?: number; stdPayloadKg?: number; vatPct?: number; fuelBandPct?: number; lowMarginPct?: number; minTripsRank?: number; defaultCreditDays?: number; debtCutoff?: string; vipMonthly?: number; potentialMonthly?: number; stopDays?: number; fuelTolLPerKm?: number; tyreDeprPerKm?: number; tyreRotatePct?: number; docWarnDays?: number; maintWarnKm?: number; quoteSigner?: string }
export interface Tenant { id: ID; name: string; plan: 'free' | 'basic' | 'pro' | 'enterprise'; createdAt: string; profile?: CompanyProfile; params?: Params; perms?: Partial<Record<Role, string[]>> }
export type Role = 'owner' | 'manager' | 'accountant' | 'dispatcher' | 'driver'
export interface User extends Base { phone?: string; email: string; password: string; name: string; role: Role; driverId?: ID; branch?: string; active?: boolean }

export type VehicleStatus = 'running' | 'stopped' | 'warning' | 'offline'
export interface Vehicle extends Base {
  plate: string; model: string; capacityTons: number; status: VehicleStatus; driverId?: ID
  registrationDue: string; insuranceDue: string; nextServiceKm: number; odometerKm: number
  fuelNormL100: number; lat: number; lng: number; routeLabel: string; speed: number
  tankL?: number; kind?: 'tractor' | 'truck'; trailerId?: ID; branch?: string; purchasePrice?: number; purchaseDate?: string; deprMonths?: number; loanMonthlyInterest?: number
  /** Giấy đăng ký bản sao có ngân hàng xác nhận (xe đang thế chấp) – lái xe cầm theo xe. */
  bankDoc?: { bank: string; certNo: string; issued: string; expires: string; holderDriverId?: ID; original: string }
  /** Thời điểm nhập odo tay gần nhất (odo ước tính = odometerKm + km GPS các ngày sau mốc này). */ odoAt?: number
  /** Lịch bảo dưỡng / lốp theo km (chủ xe đặt cho từng xe). */ maintPlan?: MaintItem[]
  /** Định mức dầu chạy rỗng (L/100km) và ODO đầu ghi trong sổ DATA (số gốc của file, có thể khác ODO hiện tại). */ fuelEmptyL100?: number; odoBase?: number
}
export interface MaintItem { id: string; label: string; everyKm: number; lastKm: number; everyMonths?: number; lastDate?: string; kind?: 'oil' | 'tyre' | 'filter' | 'major' | 'other' }

export interface Driver extends Base {
  name: string; phone: string; licenseClass: string; licenseDue: string; vehicleId?: ID; avatarColor: string
  branch?: string; bankBin?: string; bankAccount?: string; bankHolder?: string; allowance?: number; insSalary?: number; startDate?: string; idNumber?: string; baseSalary?: number
  /** Xe được giao (nhiều xe); vehicleId là xe chính. */ vehicleIds?: ID[]
  /** Tài sản/tiền giao cho lái xe: thẻ nhiên liệu, đồ nghề, điện thoại, tiền tạm ứng… */ issued?: Issued[]
}
export interface Issued { id: string; kind: 'the-nhien-lieu' | 'do-nghe' | 'dien-thoai' | 'tam-ung' | 'dong-phuc' | 'khac'; name: string; qty: number; value: number; date: string; serial?: string; returned?: string; note?: string }

export type TripStatus = 'pending' | 'running' | 'delivered' | 'cancelled'
export interface Trip extends Base {
  /** Giấy vận tải (NĐ 158/2024/NĐ-CP Điều 8): số giấy, hợp đồng vận chuyển, xác nhận khối lượng đã xếp của chủ hàng/người xếp hàng. Lưu tối thiểu 3 năm. */
  gvtNo?: string; contractNo?: string; contractDate?: string
  loadConfirm?: { name: string; kg: number; /** cũ: base64 */ signature?: string; signatureId?: string; at: number; lat?: number; lng?: number }
  /** Chữ ký người nhận hàng (ảnh trên kho R2) + họ tên, SĐT, thời điểm ký. `signature` (base64) chỉ còn cho chuyến cũ. */
  signatureId?: string; signedBy?: { name: string; phone?: string; at: number }
  /** Mã bí mật để khách mở biên nhận giao hàng không cần đăng nhập. */ shareToken?: string
  code: string; from: string; to: string; customer: string; vehicleId: ID; driverId: ID
  date: string; departAt: string; etaAt: string; status: TripStatus; weightTons: number
  revenue: number; distanceKm: number; checklist: boolean[]; photos: string[]; signature?: string
  acceptedAt?: number; completedAt?: number; lastUpdate?: string
  // Lệnh điều xe (mở rộng)
  /** Giá dầu tính giá vốn định mức của chuyến (đ/lít) và NV kinh doanh phụ trách. */ fuelPx?: number; salesRep?: string
  /** Sổ Excel cũ: cước lệnh, cước khoán (driverPay = tổng), giá vốn điều chỉnh (thay giá vốn định mức của chuyến), trạng thái đối soát. */ orderPay?: number; fixedPay?: number; costAdj?: number; checkState?: string
  orderNo?: string; customerId?: ID; routeId?: ID; cargoTypeId?: ID; trailerId?: ID; weighKg?: number; unitPrice?: number
  driverPay?: number; loadingFee?: number; advance?: number; fuelQuotaL?: number; note?: string; branch?: string; otherIncome?: number
  /** Điểm giao hàng (lái xe dẫn đường, gọi người nhận) + điểm dừng thêm theo thứ tự; podPhotoIds = ảnh giao hàng lưu kho ảnh. */
  deliveryAddress?: string; podPhotoIds?: string[]; receiverName?: string; receiverPhone?: string; stops?: string[]; arrivedAt?: number
  /** Toạ độ điểm giao (hàng rào địa lý): xe vào bán kính geoRadiusM (mặc định 300 m) → tự báo "Đã đến". */
  destLat?: number; destLng?: number; geoRadiusM?: number; arrivedBy?: 'driver' | 'geofence'
  /** Link theo dõi cho khách (máy chủ cấp, có hạn). */ trackToken?: string; trackExp?: number
}

export type CostType = 'fuel' | 'toll' | 'repair' | 'parts' | 'roadfee' | 'other'
export interface Cost extends Base {
  vehicleId: ID; driverId?: ID; tripId?: ID; date: string; type: CostType
  liters?: number; unitPrice?: number; amount: number; note?: string; receipts: string[]; ocrText?: string
  supplierId?: ID; odoBefore?: number; odoAfter?: number; advanceId?: ID; paidBy?: 'company' | 'driver'
  /** Chống gian lận dầu: toạ độ nơi đổ (GPS điện thoại/cây xăng) và vị trí xe theo hộp đen cùng thời điểm. */
  time?: string; fillLat?: number; fillLng?: number; gpsLat?: number; gpsLng?: number; fuelCheckOk?: boolean
}

export interface Incident extends Base { vehicleId: ID; driverId: ID; date: string; time: string; kind: string; description: string
  /** Ảnh cũ (base64, chỉ đọc). Ảnh mới lưu kho ảnh R2 qua photoIds. */ photo?: string; photoIds?: string[]; tripId?: ID; lat?: number; lng?: number
  status: 'open' | 'handling' | 'resolved'; handledBy?: string; handledAt?: number; resolveNote?: string; resolvedBy?: string; resolvedAt?: number }

export interface MaintenanceRecord extends Base { vehicleId: ID; date: string; kind: string; cost: number; odometerKm: number; note?: string; supplierId?: ID; trailerId?: ID }

// ---------- Danh mục ----------
export interface Customer extends Base { /** Nhóm KH (TM/SX), sản phẩm, NV phụ trách, miền, ghi chú. */ group?: string; product?: string; salesRep?: string; region?: string; note?: string; /** Toạ độ điểm giao mặc định (hàng rào địa lý). */ lat?: number; lng?: number; /** Hợp đồng vận chuyển mặc định (in lên giấy vận tải). */ contractNo?: string; contractDate?: string; code: string; name: string; taxCode: string; address: string; contact: string; phone: string; email?: string; creditDays: number; openingDebt: number; branch?: string
  /** Hạn mức công nợ (đ) – vượt thì cảnh báo. */ creditLimit?: number
  contacts?: { name: string; phone: string; role?: string }[]; extraDebts?: { id: string; date: string; amount: number; note: string }[]; places?: { kind: 'nhan' | 'giao'; label: string; address: string }[] }
export interface RouteRate extends Base { code: string; from: string; to: string; km: number; unitPrice: number; payloadTons: number; customerId?: ID; cargoTypeId?: ID; etcFee: number; driverPay: number; loadingFee: number; stationIds: ID[] }
export interface Trailer extends Base { plate: string; kind: string; axles: number; payloadTons: number; registrationDue: string; insuranceDue: string; tractorId?: ID; odometerKm: number; purchasePrice: number; purchaseDate: string; branch?: string }
export interface CargoType extends Base { code: string; name: string; unit: string; note?: string }
export interface Tyre extends Base { serial: string; brand: string; size: string; cost: number; installDate: string; installOdo: number; normKm: number; ownerType: 'vehicle' | 'trailer'; ownerId: ID; position: string; status: 'mounted' | 'stock' | 'scrapped'; supplierId?: ID }
export interface EtcStation extends Base { code: string; name: string; road: string; fee4: number; fee5: number }
export interface EtcTxn extends Base { vehicleId: ID; stationId?: ID; stationName: string; date: string; time: string; amount: number; tripId?: ID; source: 'auto' | 'import' | 'driver'; batchId?: string; /** Sổ ETC theo tháng: số lượt, tiền chưa thuế, thuế GTGT. */ qty?: number; net?: number; vat?: number }
export interface Supplier extends Base { code: string; name: string; kind: 'garage' | 'fuel' | 'tyre' | 'parts' | 'other'; taxCode: string; phone: string; address: string }
export interface Fund extends Base { code: string; kind: 'cash' | 'bank'; name: string; bank?: string; accountNo?: string; openingBalance: number; openingDate: string }

// ---------- Tài chính ----------
export interface Voucher extends Base { kind: 'thu' | 'chi'; code: string; date: string; fundId: ID; amount: number; category: string; partyType: 'customer' | 'driver' | 'supplier' | 'other'; partyId?: ID; partyName: string; reason: string; advanceId?: ID; transferId?: string; bankRef?: string; offset?: boolean }
/**
 * Tạm ứng lái xe — dùng chung mô hình với app chấm công (xem SHARED-SCHEMA.md).
 * kind 'chi-phi' (ứng chi phí chuyến/sửa chữa, KHÔNG trừ lương): cho → da_ung → cho_qt (nộp ảnh hoá đơn + thực chi) → da_qt (thừa: lái xe hoàn lại / vượt: công ty bù)
 * kind 'ung-luong' (trừ vào lương tháng deductMonth): cho → duyet (sinh khoản trừ lương) ; tu_choi / huy
 */
/** chi-phi: tạm ứng chi phí chuyến (quyết toán) · ung-luong: ứng tiền (trừ lương) · hoan-chi: mua đồ / hoàn chi (có ảnh hoá đơn) · luong: đề nghị thanh toán lương */
export type AdvanceKind = 'chi-phi' | 'ung-luong' | 'hoan-chi' | 'luong'
export type AdvanceStatus = 'cho' | 'da_ung' | 'cho_qt' | 'da_qt' | 'duyet' | 'da_chi' | 'tu_choi' | 'huy'
export interface Advance extends Base {
  code: string; kind: AdvanceKind; driverId: ID; date: string; amount: number; purpose: string
  target: 'vehicle' | 'trip' | 'repair' | 'other'; vehicleId?: ID; tripId?: ID
  status: AdvanceStatus; decidedAt?: number; decidedBy?: string; decideNote?: string; paidDate?: string; voucherId?: ID
  settleDue?: string; spent?: number; receiptPhotoIds?: string[]; settleNote?: string; submittedAt?: number
  settledDate?: string; settleVoucherId?: ID; deductMonth?: string; payMethod?: 'vietqr' | 'cash'; bankId?: ID; createdAt?: number; paidAt?: number; paidBy?: string
}
export interface FuelPrice extends Base { date: string; price: number; note?: string }
export interface Allocation extends Base { vehicleId: ID; month: string; depreciation: number; interest: number; regIns: number; other: number }
export interface Plan extends Base { month: string; revenue: number; tons: number; trips: number; profit: number }
export interface Quote extends Base { code: string; date: string; validTo: string; customerId: ID; lines: { routeId: ID; unitPrice: number; note?: string }[]; note: string; status: 'draft' | 'sent' | 'accepted' }
export interface CashCount extends Base { code: string; date: string; fundId: ID; denoms: { value: number; qty: number }[]; book: number; note: string; members: string[] }
export interface Task extends Base { driverId?: ID; title: string; detail: string; level: 'urgent' | 'high' | 'todo' | 'data'; due?: string; status: 'open' | 'done' | 'snoozed'; snoozeTo?: string; source: 'manual' | 'auto'; autoKey?: string; to?: string }
/** Số liệu tổng hợp theo ngày năm trước (nhập từ Excel cũ) – dùng so sánh cùng kỳ. */
export interface HistDay extends Base { date: string; trips: number; tons: number; km: number; revenue: number; otherIncome: number; driverPay: number; loading: number; fuel: number; etc: number; repairTyre: number; regIns: number; depreciation: number; mgmt: number; interest: number }

// ---------- Tài sản giao lái xe ----------
export type AssetGroup = 'hang' | 'dung-cu' | 'phu-tung'
export type Condition = 'tot' | 'tra' | 'hong' | 'thieu' | 'mat'
export interface AssetItem extends Base { vehicleId: ID; name: string; group: AssetGroup; qty: number; unitValue: number; serial?: string; status: 'active' | 'returned' | 'lost'; createdAt: string }
export interface HandoverLine { itemId: ID; qty: number; condition: Condition; photoIds: string[]; note?: string; lossValue?: number }
export interface Handover extends Base { code: string; date: string; time: string; kind: 'giao' | 'kiem-tra' | 'doi-lai' | 'thu-hoi'; vehicleId: ID; driverId: ID; fromDriverId?: ID; lines: HandoverLine[]; note: string; createdBy: string; confirmedAt?: number; signature?: string; driverNote?: string }

// ---------- Kiểm tra xe trước chuyến & lệnh sửa chữa ----------
export interface InspItem { key: string; ok: boolean; note?: string; photoId?: string; woId?: ID }
export interface Inspection extends Base { code: string; vehicleId: ID; trailerId?: ID; driverId: ID; date: string; time: string; odo: number; items: InspItem[]; passed: boolean }
export interface WOPart { name: string; qty: number; price: number }
export interface WorkOrder extends Base { code: string; vehicleId: ID; date: string; title: string; kind: string; source: 'inspection' | 'manual'; inspectionId?: ID; itemKey?: string; parts: WOPart[]; labor: number; supplierId?: ID; status: 'moi' | 'dang-sua' | 'xong' | 'huy'; priority: 'khan' | 'cao' | 'thuong'; doneDate?: string; odo?: number; note?: string; createdBy: string; maintenanceId?: ID }

export interface DB {
  version: number; seedDate: string
  tenants: Tenant[]; users: User[]; vehicles: Vehicle[]; drivers: Driver[]
  trips: Trip[]; costs: Cost[]; incidents: Incident[]; maintenance: MaintenanceRecord[]
  customers: Customer[]; routes: RouteRate[]; trailers: Trailer[]; cargoTypes: CargoType[]; tyres: Tyre[]; etcStations: EtcStation[]; etcTxns: EtcTxn[]
  suppliers: Supplier[]; funds: Fund[]; vouchers: Voucher[]; advances: Advance[]; fuelPrices: FuelPrice[]; allocations: Allocation[]; plans: Plan[]
  quotes: Quote[]; cashCounts: CashCount[]; tasks: Task[]; hist: HistDay[]; assets: AssetItem[]; handovers: Handover[]
  attendance: Attendance[]; payItems: PayItem[]; payPaid: PayPaid[]; leaves: Leave[]; notices: Notice[]
  inspections: Inspection[]; workOrders: WorkOrder[]
  driveLogs: DriveLog[]; vehicleDocs: VehicleDoc[]; driverScores: DriverScore[]
  bankAccounts: BankAccount[]; payslips: Payslip[]; audit: AuditEntry[]; chats: ChatMsg[]; staff: Staff[]
  opsSeeded: ID[]
}

// ---------- Nhân sự lái xe (cùng mô hình app chấm công) ----------
export type PunchFlag = 'ok' | 'late' | 'early' | 'far' | 'no-gps' | 'no-photo'
export interface Attendance extends Base { driverId: ID; date: string; checkIn?: string; checkOut?: string; inLat?: number; inLng?: number; outLat?: number; outLng?: number; inPhoto?: string; outPhoto?: string; inFlags: PunchFlag[]; outFlags: PunchFlag[]; inPlace?: string; outPlace?: string; note?: string }
export type PayItemType = 'thuong' | 'phat' | 'tam_ung' | 'phu_cap' | 'tang_ca'
export interface PayItem extends Base { driverId: ID; month: string; date: string; type: PayItemType; amount: number; note: string; ref?: string; createdBy: string }
export interface PayPaid extends Base { driverId: ID; month: string; amount: number; method: 'vietqr' | 'cash' | 'bank'; paidAt: string; paidBy: string }
export interface Leave extends Base { driverId: ID; type: 'phep' | 'om' | 'rieng'; from: string; to: string; half?: 'sang' | 'chieu'; days: number; reason: string; status: 'cho' | 'duyet' | 'tu_choi' | 'huy'; decidedBy?: string; decideNote?: string; createdAt: string }
export type NoticeLevel = 'khan' | 'cao' | 'thuong'
export interface Notice extends Base { userId?: ID; role?: Role; driverId?: ID; level: NoticeLevel; title: string; body: string; to?: string; at: number; read?: boolean; photoId?: string }

// ---------- Giờ lái xe (thời gian lái liên tục / ngày / tuần) ----------
/** Một đoạn lái: bắt đầu khi nhận chuyến / bấm "Lái tiếp", kết thúc khi giao xong / bấm "Tạm nghỉ". Thời gian là mili-giây. */
export interface DriveLog extends Base { driverId: ID; vehicleId?: ID; tripId?: ID; start: number; end?: number; source: 'trip' | 'manual' | 'gps' }

// ---------- Điểm lái an toàn ----------
export type ScoreKey = 'fuel' | 'hours' | 'inspect' | 'ontime' | 'incident' | 'fuelfill' | 'speed'
export interface ScoreCfg { weights: Partial<Record<ScoreKey, number>>; tiers: { min: number; amount: number }[]; minTrips?: number }
export interface DriverScore extends Base { driverId: ID; month: string; score: number; parts: { k: ScoreKey; w: number; v: number | null; note: string }[]; bonus: number; lockedBy: string; lockedAt: number }

// ---------- Giấy tờ xe (ảnh, lái xe xem được khi mất mạng) ----------
export type VehicleDocKind = 'dang-ky' | 'bao-hiem' | 'dang-kiem' | 'phu-hieu' | 'bao-hiem-hang' | 'phi-duong-bo' | 'khac'
export interface VehicleDoc extends Base { vehicleId: ID; kind: VehicleDocKind; no?: string; issued?: string; expires?: string; photoIds: string[]; note?: string }

// ---------- PMQL-3: tài khoản ngân hàng, phiếu lương gửi lái xe, nhật ký thao tác ----------
/** Tài khoản nhận lương: lái xe tự khai, chủ/kế toán xác minh. Số TK luôn hiện dạng che (•••1234) trừ khi tạo mã chuyển khoản. */
export interface BankAccount extends Base { driverId: ID; bin: string; account: string; holder: string; primary?: boolean; status: 'cho' | 'xac-minh' | 'tu-choi'; addedBy: string; addedAt: number; verifiedBy?: string; verifiedAt?: number; note?: string }
export type PayslipStatus = 'gui' | 'xac-nhan' | 'khieu-nai' | 'khoa' | 'da-tra'
export interface PayslipLine { label: string; amount: number; sign: 1 | -1 }
export interface PayslipKpi { label: string; value: string; note?: string; tone?: 'ok' | 'warn' | 'bad' }
/** Phiếu lương đã gửi (bản chụp tại thời điểm gửi): lái xe Xác nhận hoặc Khiếu nại; chủ Duyệt & khoá rồi chuyển khoản VietQR. */
export interface Payslip extends Base { driverId: ID; month: string; lines: PayslipLine[]; kpi: PayslipKpi[]; gross: number; deduct: number; net: number; status: PayslipStatus; version: number; sentAt: number; sentBy: string; confirmedAt?: number; complaint?: string; complainedAt?: number; reply?: string; repliedAt?: number; lockedAt?: number; lockedBy?: string; paidAt?: number }
/** Nhật ký thao tác – chỉ máy chủ ghi. */
export interface AuditEntry extends Base { at: number; userId: ID; userName: string; role: Role; coll: string; recId: ID; action: string; summary: string; driverId?: ID }

/** Chat lái xe / nhân viên ↔ chủ: mỗi lái xe một luồng (driverId). from='driver' do lái xe gửi; 'staff' do chủ / quản lý / điều xe gửi. */
export interface ChatMsg extends Base { driverId: ID; from: 'driver' | 'staff'; byName: string; byUserId?: ID; text: string; photoIds?: string[]; at: number; readAt?: number }

// ---------- Nhân viên (ngoài lái xe đã có ở bảng drivers) ----------
export type StaffRole = 'phu-xe' | 'ke-toan' | 'dieu-van' | 'kinh-doanh' | 'thu-quy' | 'quan-ly' | 'kho' | 'khac'
export interface Staff extends Base { name: string; role: StaffRole; phone: string; idNumber?: string; licenseClass?: string; licenseDue?: string; bankBin?: string; bankAccount?: string; bankHolder?: string; baseSalary?: number; startDate?: string; note?: string; active?: boolean }
