-- Đợt 3: phân quyền chi tiết, đổi mật khẩu lần đầu, khoá sổ tháng, ứng tiền → phiếu chi, nhập khẩu theo lô.
-- Vai trò (ma trận quyền JSON, xem shared/quyen.js). Vai trò mẫu tạo theo từng công ty khi dùng lần đầu (server/quyen.js › taoMau).
CREATE TABLE IF NOT EXISTS sx_vai_tro (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT NOT NULL,
  co_so TEXT NOT NULL DEFAULT 'accountant',      -- kiểu đăng nhập: manager | accountant | dispatcher | driver (app /nv)
  mau INTEGER NOT NULL DEFAULT 0, quyen TEXT NOT NULL DEFAULT '{"m":{},"d":[]}',
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ma)
);
ALTER TABLE users ADD COLUMN vai_tro_id TEXT;
ALTER TABLE users ADD COLUMN doi_mk INTEGER NOT NULL DEFAULT 0;   -- 1 = phải đổi mật khẩu ở lần đăng nhập tới

-- Khoá sổ tháng: chứng từ (thu chi, kho, sản lượng, gia công) có ngày trong tháng đã khoá thì không thêm/sửa/xoá được.
CREATE TABLE IF NOT EXISTS sx_khoa_so (
  tenant_id TEXT NOT NULL, thang TEXT NOT NULL, khoa INTEGER NOT NULL DEFAULT 1, nguoi TEXT, at INTEGER NOT NULL, ghi_chu TEXT,
  PRIMARY KEY (tenant_id, thang)
);
ALTER TABLE sx_ung_tien ADD COLUMN phieu_chi_id TEXT;
ALTER TABLE sx_ung_tien ADD COLUMN nguoi_tao TEXT;
ALTER TABLE sx_ky_luong ADD COLUMN quy_id TEXT;
ALTER TABLE sx_ky_luong ADD COLUMN ngay_chi TEXT;

-- Nhập khẩu theo lô: đơn nhập (ngoại tệ × tỷ giá) + chi phí nhập → giá vốn từng mặt hàng (phân bổ theo giá trị hoặc số lượng).
CREATE TABLE IF NOT EXISTS sx_nk_lo (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, so TEXT NOT NULL, ngay TEXT NOT NULL, ncc_id TEXT,
  tien_te TEXT NOT NULL DEFAULT 'USD', ty_gia REAL NOT NULL DEFAULT 1, phan_bo TEXT NOT NULL DEFAULT 'gia-tri',
  trang_thai TEXT NOT NULL DEFAULT 'dat',        -- dat | ve-kho | huy
  ngay_ve TEXT, ghi_chu TEXT, nguoi_lap TEXT, nganh_id TEXT NOT NULL DEFAULT 'nhap-khau',
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, so)
);
CREATE TABLE IF NOT EXISTS sx_nk_dong (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, lo_id TEXT NOT NULL, san_pham_id TEXT NOT NULL,
  so_luong REAL NOT NULL, don_gia_nt REAL NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_nk_dong ON sx_nk_dong(tenant_id, lo_id);
CREATE TABLE IF NOT EXISTS sx_nk_chi_phi (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, lo_id TEXT NOT NULL,
  loai TEXT NOT NULL,                            -- van-chuyen | thue-nk | hai-quan | bao-hiem | luu-kho | khac (VAT nhập khẩu được khấu trừ → không vào giá vốn)
  so_tien INTEGER NOT NULL, ncc_id TEXT, ghi_chu TEXT, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_nk_cp ON sx_nk_chi_phi(tenant_id, lo_id);
-- Phiếu kho thành phẩm: đơn giá vốn khi nhập (SX: giá vốn ĐM / SL; nhập khẩu: giá vốn lô) → giá vốn hàng bán trong KQKD.
ALTER TABLE sx_kho_tp_phieu ADD COLUMN gia_von INTEGER;
ALTER TABLE sx_kho_tp_phieu ADD COLUMN nk_lo_id TEXT;
-- Lương theo TỪNG NGƯỜI: đơn giá sản lượng riêng (ghi đè bảng đơn giá chung), có/không đóng BHXH riêng từng người.
ALTER TABLE sx_nhan_vien ADD COLUMN don_gia_sl INTEGER;
ALTER TABLE sx_nhan_vien ADD COLUMN don_vi_sl TEXT;            -- kg | cai (mặc định kg)
ALTER TABLE sx_nhan_vien ADD COLUMN dong_bhxh INTEGER;         -- NULL = theo cấu hình chung; 1 = có; 0 = không
-- MẢNG / ĐƠN VỊ KINH DOANH (business unit = gói ngành shared/nganh: ro-da, nhap-khau, sale; NULL = chung toàn công ty).
-- Rọ đá làm chung với đối tác, Nhập khẩu riêng → lãi lỗ tách từng mảng, phân quyền theo mảng. Dữ liệu cũ gán mặc định Rọ đá.
ALTER TABLE users ADD COLUMN mang TEXT;                 -- JSON ["ro-da"] = chỉ thấy mảng đó; NULL = theo vai trò
ALTER TABLE sx_vai_tro ADD COLUMN mang TEXT;            -- phạm vi mặc định của vai trò (NULL = mọi mảng)
ALTER TABLE sx_quy ADD COLUMN nganh_id TEXT;            -- quỹ của mảng (NULL = quỹ chung)
UPDATE sx_quy SET nganh_id='ro-da' WHERE nganh_id IS NULL;
-- Nhân viên: mảng theo mã gói ngành; nhiều mảng có tỷ lệ chia công/lương: {"ro-da":60,"nhap-khau":40} (mảng [..] = chia đều)
UPDATE sx_nhan_vien SET mang=replace(mang,'"san-xuat"','"ro-da"') WHERE mang LIKE '%san-xuat%';
UPDATE sx_nhan_vien SET mang='["ro-da"]' WHERE mang IS NULL OR mang='' OR mang='[]';
UPDATE sx_dau_tu SET mang='ro-da' WHERE mang IS NULL OR mang='' OR mang='san-xuat';
UPDATE sx_thu_chi SET nganh_id='ro-da' WHERE nganh_id IS NULL;   -- trước đợt 3 chưa có khái niệm chi phí chung
