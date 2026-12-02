-- Đợt 1 luồng liền mạch: NCC → phiếu nhập dây (giá, công nợ NCC) → kho dây → lệnh SX/công đoạn → thành phẩm (tự nhập kho)
-- → phiếu xuất giao khách (tự tạo công nợ khách) → phiếu thu (trừ công nợ). Sổ quỹ thu/chi gắn khách/NCC/đơn/nhân viên.
-- Học từ app xe (/workspace/fleetpro, chỉ đọc): sổ quỹ nhiều quỹ, phiếu thu/chi có hạng mục + đối tượng.

CREATE TABLE IF NOT EXISTS sx_ncc (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT NOT NULL,
  mst TEXT, dia_chi TEXT, dien_thoai TEXT, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ma)
);
ALTER TABLE sx_kho_day_phieu ADD COLUMN ncc_id TEXT;          -- phiếu nhập dây của NCC nào → công nợ phải trả

-- Phiếu xuất thành phẩm mang đơn giá (lấy từ dòng đơn hàng nếu không nhập) → thành tiền = công nợ phải thu khách.
ALTER TABLE sx_kho_tp_phieu ADD COLUMN don_gia INTEGER;
ALTER TABLE sx_kho_tp_phieu ADD COLUMN san_luong_id TEXT;     -- phiếu nhập TP tự sinh từ báo sản lượng

-- Công đoạn "trừ kho": chỉ báo sản lượng ở công đoạn này (hoặc báo tổng không ghi công đoạn) mới tách tiêu hao dây
-- và tự nhập kho thành phẩm — tránh trừ trùng khi nhiều công đoạn cùng báo một lệnh.
ALTER TABLE sx_cong_doan ADD COLUMN tru_kho INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS sx_quy (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT NOT NULL,
  so_du_dau INTEGER NOT NULL DEFAULT 0, ngay_dau TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ma)
);
CREATE TABLE IF NOT EXISTS sx_thu_chi (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, so TEXT NOT NULL, ngay TEXT NOT NULL,
  loai TEXT NOT NULL,                 -- thu | chi
  quy_id TEXT NOT NULL, so_tien INTEGER NOT NULL,
  hang_muc TEXT NOT NULL,             -- thu-khach | thu-khac | chi-ncc | chi-vat-tu | chi-luong | chi-ung | chi-dien | chi-khac
  khach_id TEXT, ncc_id TEXT, nhan_vien_id TEXT, don_id TEXT, thang TEXT,   -- thang: kỳ chi phí (lương/điện) YYYY-MM
  noi_dung TEXT, nguoi_lap TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, so)
);
CREATE INDEX IF NOT EXISTS sx_tc_ngay ON sx_thu_chi(tenant_id, ngay);
CREATE INDEX IF NOT EXISTS sx_tc_khach ON sx_thu_chi(tenant_id, khach_id);
CREATE INDEX IF NOT EXISTS sx_tc_ncc ON sx_thu_chi(tenant_id, ncc_id);

-- ===== Lõi sản xuất dùng chung + gói ngành =====
-- Mỗi ngành/xưởng = 1 gói cấu hình (shared/nganh/<id>.js). Dữ liệu sản xuất tách theo nganh_id; khách, NCC, quỹ dùng chung công ty.
-- sx_ma_day là bảng VẬT TƯ chung (mã + thuộc tính + giá BQ); duong_kinh_mm/loai_ma là thuộc tính của gói rọ đá, ngành khác dùng thuoc_tinh (JSON).
ALTER TABLE sx_ma_day ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_ma_day ADD COLUMN thuoc_tinh TEXT;
ALTER TABLE sx_ma_day ADD COLUMN dvt TEXT NOT NULL DEFAULT 'kg';
ALTER TABLE sx_quy_cach ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_quy_cach ADD COLUMN thuoc_tinh TEXT;
ALTER TABLE sx_san_pham ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_dinh_muc ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_cong_doan ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_don_hang ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_lenh ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_san_luong ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_kho_day_phieu ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_kho_tp_phieu ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_gc_so ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_may ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_qc ADD COLUMN nganh_id TEXT NOT NULL DEFAULT 'ro-da';
ALTER TABLE sx_thu_chi ADD COLUMN nganh_id TEXT;               -- NULL = chi phí chung công ty
