-- Khớp file Excel nghiệp vụ QT_SANXUAT_GIACONG_BANHANG_TX (9/12/2026): danh mục khách/NCC đủ cột, cấn trừ công nợ, xuất hao hụt,
-- phế liệu & hàng lỗi, kiểm kê kho, phân bổ chi phí trả trước, khoản vay. Chỉ thêm bảng/cột; dữ liệu cũ không đổi.
ALTER TABLE sx_khach ADD COLUMN nhom_khach TEXT;
ALTER TABLE sx_khach ADD COLUMN han_tt_ngay INTEGER;       -- trống = Tham số hanTtKhach
ALTER TABLE sx_khach ADD COLUMN no_dau_ky INTEGER;         -- nợ đầu kỳ khi bắt đầu dùng phần mềm (đ)
ALTER TABLE sx_khach ADD COLUMN han_muc_no INTEGER;        -- hạn mức nợ (đ)
ALTER TABLE sx_khach ADD COLUMN ncc_lien_ket TEXT;         -- khách cũng là NCC (id NCC) → cấn trừ
ALTER TABLE sx_ncc ADD COLUMN han_tt_ngay INTEGER;         -- trống = Tham số hanTtNcc
ALTER TABLE sx_ncc ADD COLUMN no_dau_ky INTEGER;           -- trả trước ghi số âm
ALTER TABLE sx_thu_chi ADD COLUMN vay_id TEXT;             -- phiếu thu tiền vay / chi trả gốc / trả lãi của khoản vay nào
CREATE TABLE IF NOT EXISTS sx_can_tru (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nganh_id TEXT NOT NULL DEFAULT 'ro-da',
  so TEXT, ngay TEXT NOT NULL, loai TEXT NOT NULL, khach_id TEXT, ncc_id TEXT, so_tien INTEGER NOT NULL,
  nguoi_duyet TEXT, ghi_chu TEXT, nguoi_lap TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_can_tru ON sx_can_tru(tenant_id, ngay);
CREATE TABLE IF NOT EXISTS sx_hao_hut (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nganh_id TEXT NOT NULL DEFAULT 'ro-da',
  so TEXT, ngay TEXT NOT NULL, loai_hang TEXT NOT NULL,         -- day | tp
  ma_day_id TEXT, san_pham_id TEXT, so_luong REAL NOT NULL,     -- dây: kg, TP: cái; thừa ghi âm
  ly_do TEXT, nguoi_duyet TEXT, ghi_chu TEXT,
  kg REAL, don_gia INTEGER, gia_tri INTEGER, phieu_id TEXT,     -- tự tính khi ghi; phieu_id = phiếu kho đã sinh
  nguoi_lap TEXT, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_hao_hut ON sx_hao_hut(tenant_id, ngay);
CREATE TABLE IF NOT EXISTS sx_phe_lieu (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nganh_id TEXT NOT NULL DEFAULT 'ro-da',
  ngay TEXT NOT NULL, loai TEXT NOT NULL, loai_ma TEXT, san_pham_id TEXT, so_luong REAL, kg REAL NOT NULL,
  nguyen_nhan TEXT, cach_xu_ly TEXT, gia_ban INTEGER, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_phe_lieu ON sx_phe_lieu(tenant_id, ngay);
CREATE TABLE IF NOT EXISTS sx_kiem_ke (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nganh_id TEXT NOT NULL DEFAULT 'ro-da',
  so TEXT, ngay TEXT NOT NULL, ma_day_id TEXT NOT NULL, so_sach_kg REAL, can_kg REAL NOT NULL, gia_bq INTEGER,
  nguoi_kiem TEXT, nguoi_duyet TEXT, ghi_chu TEXT, hao_hut_id TEXT,   -- đã lập phiếu điều chỉnh (xuất hao hụt / thừa) chưa
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_kiem_ke ON sx_kiem_ke(tenant_id, ngay);
CREATE TABLE IF NOT EXISTS sx_phan_bo_cp (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nganh_id TEXT NOT NULL DEFAULT 'ro-da',
  ten TEXT NOT NULL, thang_bat_dau TEXT NOT NULL, so_tien INTEGER NOT NULL, thu_hoi INTEGER, so_thang INTEGER NOT NULL,
  thu_chi_id TEXT, nhom TEXT NOT NULL DEFAULT 'sx-khac', ghi_chu TEXT,   -- nhom: nhóm lãi lỗ; thu_chi_id: phiếu chi gốc (không tính trùng vào tháng chi)
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sx_vay (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL,
  ma TEXT NOT NULL, ben_cho_vay TEXT NOT NULL, ngay_giai_ngan TEXT, so_tien INTEGER NOT NULL, lai_suat REAL, ky_han INTEGER,
  cach_tra TEXT, ngay_tra INTEGER, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_sx_vay ON sx_vay(tenant_id, ma) WHERE deleted=0;
