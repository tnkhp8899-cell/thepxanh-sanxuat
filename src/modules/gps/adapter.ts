// THIẾT KẾ (chưa bật): bộ chuyển đổi GPS hộp đen. Anh chọn nhà cung cấp rồi mới viết phần cụ thể.
// Mọi nguồn (điện thoại lái xe, Vietmap, Bình Anh, Adsun, …) đều đổ về cùng một dạng điểm → bảng gps_pings (src = mã nguồn).
// Bản đồ, nhắc quá tốc độ, giờ lái liên tục chỉ đọc gps_pings nên không phải sửa khi đổi/ thêm nhà cung cấp.

/** Một điểm vị trí đã chuẩn hoá. */
export interface GpsPoint {
  plate: string          // biển số như nhà cung cấp gửi, ví dụ "15C-188.88" → khớp xe theo biển số đã chuẩn hoá (bỏ dấu . - khoảng trắng)
  at: number             // thời điểm (ms, UTC)
  lat: number; lng: number
  speed: number          // km/h
  heading?: number       // độ
  ignition?: boolean     // khoá điện bật/tắt
  odometerKm?: number
  driverLicense?: string // số GPLX quẹt thẻ (NĐ 10/2020: hộp đen ghi lái xe) → khớp lái xe
}

/** Hợp đồng cho mỗi nhà cung cấp. Có hai kiểu: kéo (gọi API của họ theo lịch) hoặc đẩy (họ gọi webhook của mình). */
export interface GpsProvider {
  id: 'vietmap' | 'binhanh' | 'adsun' | string
  name: string
  /** Thông tin anh nhập trong Cài đặt › GPS hộp đen (lưu làm bí mật trên máy chủ, không hiện lại). */
  credentialFields: { key: string; label: string; secret?: boolean }[]
  /** Kiểu kéo: máy chủ gọi mỗi 1–2 phút (Cron) lấy điểm mới từ mốc `since`. */
  pull?(cred: Record<string, string>, since: number): Promise<GpsPoint[]>
  /** Kiểu đẩy: chuyển gói dữ liệu webhook của họ thành điểm chuẩn. Kiểm chữ ký/khoá bí mật trước khi nhận. */
  parseWebhook?(req: { headers: Record<string, string>; body: unknown }, cred: Record<string, string>): Promise<GpsPoint[]>
}
