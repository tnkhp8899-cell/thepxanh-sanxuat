-- TẦNG CHUNG toàn công ty (không theo mảng): nhân viên, ca, xưởng (vị trí chấm công), giao việc theo lệnh/công đoạn,
-- chấm công (GPS + giờ ca), đơn giá sản lượng, khoản lương (thưởng/phạt/phụ cấp), ứng tiền, bảng lương tháng.
-- Học từ app xe (/workspace/fleetpro, chỉ đọc): cờ chấm công (muộn/sớm/ngoài vị trí/không GPS), luồng ứng tiền
-- (gửi → duyệt → đã chi → trừ lương tháng), phiếu lương (cộng/trừ từng dòng). Không lấy: tài khoản NH/VietQR, KPI lái xe.

CREATE TABLE IF NOT EXISTS sx_nhan_vien (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT NOT NULL, sdt TEXT,
  user_id TEXT,                 -- tài khoản đăng nhập app nhân viên (users.id, vai trò công nhân)
  ngay_sinh TEXT, cccd TEXT, dia_chi TEXT, ngay_vao TEXT, chuc_vu TEXT,
  bo_phan TEXT NOT NULL DEFAULT 'san-xuat',   -- van-phong | san-xuat | nhap-khau | ban-le | … (danh sách ở project.config.json › boPhan)
  mang TEXT,                                  -- JSON mảng id mục lớn phụ trách, vd ["san-xuat","sale"]
  kieu_luong TEXT NOT NULL DEFAULT 'sx',      -- sx = công + sản lượng | co-dinh = lương cố định | sale = lương cứng + hoa hồng
  luong_co_ban INTEGER NOT NULL DEFAULT 0,    -- lương cố định / lương cứng tháng (đ)
  hoa_hong_pct REAL NOT NULL DEFAULT 0,       -- % hoa hồng trên doanh số giao hàng (sale)
  to_doi TEXT, cong_doan_id TEXT, ca_id TEXT, xuong_id TEXT,
  luong_ngay INTEGER NOT NULL DEFAULT 0,      -- đơn giá 1 công (đ) — kiểu sx
  phu_cap_thang INTEGER NOT NULL DEFAULT 0, bhxh_luong INTEGER NOT NULL DEFAULT 0,  -- mức lương đóng BHXH (trừ 10,5%)
  active INTEGER NOT NULL DEFAULT 1, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ma)
);
CREATE INDEX IF NOT EXISTS sx_nv_user ON sx_nhan_vien(tenant_id, user_id);

CREATE TABLE IF NOT EXISTS sx_ca (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT NOT NULL,
  gio_vao TEXT NOT NULL, gio_ra TEXT NOT NULL, gio_cong REAL NOT NULL DEFAULT 8,   -- số giờ đủ 1 công
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ma)
);
CREATE TABLE IF NOT EXISTS sx_xuong (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ten TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL,
  ban_kinh_m INTEGER NOT NULL DEFAULT 300,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);

-- Giao việc: một việc (có thể gắn lệnh + công đoạn) cho một người trong một ngày.
CREATE TABLE IF NOT EXISTS sx_giao_viec (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ngay TEXT NOT NULL, tieu_de TEXT, lenh_id TEXT, cong_doan_id TEXT,
  mang TEXT, han TEXT,                         -- việc chung (không lệnh) cũng giao được
  nhan_vien_id TEXT NOT NULL, ca_id TEXT, sl_giao REAL NOT NULL DEFAULT 0, trang_thai TEXT NOT NULL DEFAULT 'giao',  -- giao | dang-lam | xong | huy
  ghi_chu TEXT, nguoi_giao TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sx_gv_nv ON sx_giao_viec(tenant_id, nhan_vien_id, ngay);

CREATE TABLE IF NOT EXISTS sx_cham_cong (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nhan_vien_id TEXT NOT NULL, ngay TEXT NOT NULL, ca_id TEXT,
  vao TEXT, ra TEXT, vao_lat REAL, vao_lng REAL, ra_lat REAL, ra_lng REAL, vao_m INTEGER, ra_m INTEGER,
  co_vao TEXT, co_ra TEXT,                 -- cờ: ok, muon, som, xa, khong-gps (phân tách dấu phẩy)
  cong REAL,                               -- số công (tự tính khi tan ca; quản lý sửa được)
  sua_boi TEXT, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, nhan_vien_id, ngay)
);

-- Đơn giá sản lượng: theo công đoạn và/hoặc quy cách, tính theo kg hoặc cái. Dòng cụ thể hơn được ưu tiên.
CREATE TABLE IF NOT EXISTS sx_don_gia_sl (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, cong_doan_id TEXT, quy_cach_id TEXT,
  don_vi TEXT NOT NULL DEFAULT 'kg', don_gia INTEGER NOT NULL, tu_ngay TEXT NOT NULL, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sx_khoan_luong (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nhan_vien_id TEXT NOT NULL, thang TEXT NOT NULL,
  loai TEXT NOT NULL, so_tien INTEGER NOT NULL, ghi_chu TEXT, nguoi_lap TEXT,   -- thuong | phat | phu-cap
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sx_ung_tien (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nhan_vien_id TEXT NOT NULL, ngay TEXT NOT NULL,
  so_tien INTEGER NOT NULL, ly_do TEXT,
  trang_thai TEXT NOT NULL DEFAULT 'cho',   -- cho | duyet | tu-choi | da-chi | huy
  thang_tru TEXT,                           -- tháng trừ vào lương (YYYY-MM)
  nguoi_duyet TEXT, duyet_at INTEGER, ghi_chu_duyet TEXT, chi_at INTEGER,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sx_ung_nv ON sx_ung_tien(tenant_id, nhan_vien_id);

-- Bảng lương đã chốt theo tháng (bản chụp từng người). Chốt xong ghi tổng lương vào sx_chi_phi_thang.luong
-- để quy tắc chênh lệch cuối tháng dùng số thật.
CREATE TABLE IF NOT EXISTS sx_bang_luong (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, thang TEXT NOT NULL, nhan_vien_id TEXT NOT NULL,
  cong REAL NOT NULL DEFAULT 0, tien_cong INTEGER NOT NULL DEFAULT 0, tien_sl INTEGER NOT NULL DEFAULT 0,
  phu_cap INTEGER NOT NULL DEFAULT 0, thuong INTEGER NOT NULL DEFAULT 0, phat INTEGER NOT NULL DEFAULT 0,
  ung INTEGER NOT NULL DEFAULT 0, bhxh INTEGER NOT NULL DEFAULT 0, thuc_linh INTEGER NOT NULL DEFAULT 0,
  kieu_luong TEXT, luong_co_ban INTEGER NOT NULL DEFAULT 0, hoa_hong INTEGER NOT NULL DEFAULT 0, doanh_so INTEGER NOT NULL DEFAULT 0,
  chi_tiet TEXT, nguoi_chot TEXT, phieu_chi_id TEXT, da_chi INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, thang, nhan_vien_id)
);

-- Sản lượng gắn người làm + việc được giao; công đoạn có trừ kho (chỉ công đoạn này tách tiêu hao dây, tránh trừ trùng).
ALTER TABLE sx_san_luong ADD COLUMN nhan_vien_id TEXT;
ALTER TABLE sx_san_luong ADD COLUMN giao_viec_id TEXT;
CREATE INDEX IF NOT EXISTS sx_sl_nv ON sx_san_luong(tenant_id, nhan_vien_id, ngay);

-- Cấu hình chung dạng khoá → giá trị JSON (ca mặc định, BHXH bật/tắt, ngày công chuẩn, đơn vị đơn giá…). Sửa trong Cài đặt nhân sự.
CREATE TABLE IF NOT EXISTS sx_cau_hinh (
  tenant_id TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (tenant_id, k)
);
-- Chốt lương theo tháng (khoá sửa chấm công/sản lượng tháng đó).
CREATE TABLE IF NOT EXISTS sx_ky_luong (
  tenant_id TEXT NOT NULL, thang TEXT NOT NULL, trang_thai TEXT NOT NULL DEFAULT 'mo', tong INTEGER NOT NULL DEFAULT 0,
  nguoi_chot TEXT, chot_at INTEGER, updated_at INTEGER NOT NULL, PRIMARY KEY (tenant_id, thang)
);
-- Quản lý đầu tư (Tổng quan): hạng mục đầu tư theo mảng; doanh thu/chi phí tháng ghi tay hoặc lấy từ sổ.
CREATE TABLE IF NOT EXISTS sx_dau_tu (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT NOT NULL,
  loai TEXT NOT NULL DEFAULT 'may',          -- may | nha-xuong | xe | lo-hang | khac
  mang TEXT, von INTEGER NOT NULL DEFAULT 0, ngay_bat_dau TEXT NOT NULL, so_thang_khau_hao INTEGER NOT NULL DEFAULT 60,
  gia_tri_thu_hoi INTEGER NOT NULL DEFAULT 0, may_id TEXT, trang_thai TEXT NOT NULL DEFAULT 'dang-chay', ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ma)
);
CREATE TABLE IF NOT EXISTS sx_dau_tu_thang (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, dau_tu_id TEXT NOT NULL, thang TEXT NOT NULL,
  doanh_thu INTEGER NOT NULL DEFAULT 0, chi_phi INTEGER NOT NULL DEFAULT 0, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, dau_tu_id, thang)
);
-- Thu chi gắn hạng mục đầu tư (chi phí/doanh thu riêng của máy, xe, lô hàng…).
ALTER TABLE sx_thu_chi ADD COLUMN dau_tu_id TEXT;
