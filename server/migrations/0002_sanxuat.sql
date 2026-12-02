-- Thép Xanh – Quản lý sản xuất (rọ đá, lưới thép, lưới hàn) — lược đồ đợt 1. CHƯA chạy lên Cloudflare.
-- Theo quy tắc anh Phong chốt 02/12/2026. Chi tiết quy trình/định mức sẽ khớp lại sau khi phân tích file Excel (docs/PHAN-TICH-EXCEL.md).
-- Mọi bảng: tenant_id lấy từ phiên ở máy chủ; updated_at (ms); deleted = xoá mềm. Khối lượng kg (REAL), tiền VND (INTEGER).

-- ===== Danh mục =====
-- Mã dây = đường kính + loại mạ (vd D2.7-MK, D2.7-PVC). Kho + giá bình quân di động theo TỪNG mã.
CREATE TABLE IF NOT EXISTS sx_ma_day (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT,
  duong_kinh_mm REAL NOT NULL, loai_ma TEXT NOT NULL,      -- MK | MK-NN | ĐP | PVC … (danh mục loại mạ)
  nhom TEXT NOT NULL DEFAULT 'day',                         -- day | thep-khung | khac
  ton_toi_thieu_kg REAL NOT NULL DEFAULT 0,
  ton_kg REAL NOT NULL DEFAULT 0, gia_bq INTEGER NOT NULL DEFAULT 0,   -- số dư hiện tại (cập nhật theo phiếu)
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ma)
);
-- Quy cách sản phẩm: rọ đá / thảm đá / lưới thép / lưới hàn.
CREATE TABLE IF NOT EXISTS sx_quy_cach (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT NOT NULL,
  nhom TEXT NOT NULL DEFAULT 'ro-da',                       -- ro-da | tham-da | luoi-thep | luoi-han
  dai_m REAL, rong_m REAL, cao_m REAL, mat_luoi TEXT,       -- vd '8x10' (cm) hoặc ô lưới hàn '100x100' (mm)
  d_luoi_mm REAL, d_vien_mm REAL, d_buoc_mm REAL, loai_ma TEXT,
  ghi_chu TEXT, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ma)
);
-- Sản phẩm bán (mã hàng). Lưới hàn: ma = LH-<đk>-<ô>-<loại mạ>, nhom 'Lưới hàn', dvt kg, gắn quy_cach_id (định mức).
-- Chỉ tạo mã cho quy cách thực bán (không sinh hàng loạt).
CREATE TABLE IF NOT EXISTS sx_san_pham (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT NOT NULL,
  nhom TEXT NOT NULL, dvt TEXT NOT NULL DEFAULT 'cái', kg_dv REAL, quy_cach_id TEXT,
  gia_ban INTEGER, active INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ma)
);
-- Định mức theo quy cách, tách sẵn theo vai trò dây → trưởng ca không chọn dây.
CREATE TABLE IF NOT EXISTS sx_dinh_muc (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, quy_cach_id TEXT NOT NULL,
  vai_tro TEXT NOT NULL,                                    -- luoi | vien | buoc | khung | khac
  ma_day_id TEXT NOT NULL, kg_dv REAL NOT NULL, hao_hut_pct REAL NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sx_dinh_muc_qc ON sx_dinh_muc(tenant_id, quy_cach_id);
-- Định mức chi phí chung để tính giá vốn hằng ngày (lương, điện: đ/kg thành phẩm), theo tháng hiệu lực.
CREATE TABLE IF NOT EXISTS sx_dinh_muc_cp (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, tu_thang TEXT NOT NULL,   -- YYYY-MM
  nhom_sp TEXT, luong_dkg INTEGER NOT NULL DEFAULT 0, dien_dkg INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
-- Công đoạn cấu hình được (nạp từ Excel).
CREATE TABLE IF NOT EXISTS sx_cong_doan (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT NOT NULL, thu_tu INTEGER NOT NULL DEFAULT 0,
  nhom_sp TEXT, may_mac_dinh TEXT, don_vi TEXT, nang_suat_gio REAL, active INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ma)
);

-- ===== Bán hàng: sale ghi CỐ ĐỊNH lúc lập đơn =====
CREATE TABLE IF NOT EXISTS sx_khach (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT NOT NULL,
  mst TEXT, dia_chi TEXT, dien_thoai TEXT, sale_id TEXT,     -- sale đang phụ trách (đổi được, KHÔNG ảnh hưởng đơn cũ)
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ma)
);
CREATE TABLE IF NOT EXISTS sx_khach_sale_ls (                -- lịch sử đổi sale phụ trách
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, khach_id TEXT NOT NULL, sale_cu TEXT, sale_moi TEXT, nguoi_doi TEXT, at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sx_don_hang (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, so TEXT NOT NULL, ngay TEXT NOT NULL, khach_id TEXT NOT NULL,
  sale_id TEXT,                                              -- chép từ khách lúc lập đơn; chỉ giám đốc/kế toán sửa
  loai TEXT NOT NULL DEFAULT 'ban',                          -- ban | gia-cong
  trang_thai TEXT NOT NULL DEFAULT 'moi', ghi_chu TEXT, nguoi_lap TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, so)
);
CREATE TABLE IF NOT EXISTS sx_don_hang_dong (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, don_id TEXT NOT NULL, san_pham_id TEXT NOT NULL,
  so_luong REAL NOT NULL, dvt TEXT, don_gia INTEGER, kg REAL,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sx_sua_sale_ls (                  -- nhật ký sửa sale của đơn (ai, lúc nào, cũ → mới)
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, don_id TEXT NOT NULL, sale_cu TEXT, sale_moi TEXT, nguoi_sua TEXT, ly_do TEXT, at INTEGER NOT NULL
);

-- ===== Sản xuất =====
CREATE TABLE IF NOT EXISTS sx_lenh (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, so TEXT NOT NULL, don_id TEXT, san_pham_id TEXT, quy_cach_id TEXT,
  so_luong REAL NOT NULL, dvt TEXT, ngay_bat_dau TEXT, han_hoan_thanh TEXT,
  gia_cong INTEGER NOT NULL DEFAULT 0, khach_gc_id TEXT,      -- lệnh gia công: tiêu hao trừ vào sổ dây của khách
  trang_thai TEXT NOT NULL DEFAULT 'moi',                    -- moi | da-duyet | dang-sx | tam-dung | hoan-thanh | huy
  uu_tien TEXT NOT NULL DEFAULT 'thuong', ghi_chu TEXT, nguoi_lap TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, so)
);
-- Báo sản lượng theo ca (trưởng ca nhập SL + kg cân tay). Tiêu hao tự sinh theo định mức → sx_kho_day_phieu (xuất) hoặc sx_gc_so (dùng).
CREATE TABLE IF NOT EXISTS sx_san_luong (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, lenh_id TEXT NOT NULL, ngay TEXT NOT NULL, ca TEXT,
  cong_doan_id TEXT, sl_dat REAL NOT NULL DEFAULT 0, sl_loi REAL NOT NULL DEFAULT 0, kg_can REAL,
  truong_ca TEXT, gia_von_dm INTEGER, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sx_san_luong_lenh ON sx_san_luong(tenant_id, lenh_id);

-- ===== Kho dây công ty (theo mã dây, BQ di động) =====
CREATE TABLE IF NOT EXISTS sx_kho_day_phieu (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, so TEXT NOT NULL, ngay TEXT NOT NULL,
  loai TEXT NOT NULL,                                        -- nhap | xuat | dieu-chinh
  ma_day_id TEXT NOT NULL, kg REAL NOT NULL, don_gia INTEGER, tri_gia INTEGER,
  gia_bq_sau INTEGER, ton_sau REAL,                          -- chụp lại sau phiếu (đối chiếu)
  nguon TEXT,                                                -- tay | san-luong:<id> | kiem-ke
  doi_tac TEXT, ghi_chu TEXT, nguoi_lap TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sx_kdp_ma ON sx_kho_day_phieu(tenant_id, ma_day_id, ngay);

-- ===== Dây gia công: sổ RIÊNG từng khách, theo mã dây; KHÔNG tính vào giá trị kho công ty =====
CREATE TABLE IF NOT EXISTS sx_gc_so (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, khach_id TEXT NOT NULL, ma_day_id TEXT NOT NULL,
  ngay TEXT NOT NULL, loai TEXT NOT NULL,                    -- nhan | dung | tra
  kg REAL NOT NULL, lenh_id TEXT, so_phieu TEXT, ghi_chu TEXT, nguoi_lap TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sx_gc_khach ON sx_gc_so(tenant_id, khach_id, ma_day_id);

-- ===== Thành phẩm & giao hàng =====
CREATE TABLE IF NOT EXISTS sx_kho_tp_phieu (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, so TEXT NOT NULL, ngay TEXT NOT NULL,
  loai TEXT NOT NULL,                                        -- nhap (từ SX) | xuat (giao hàng, kiêm biên bản giao hàng) | tra-gc (trả hàng gia công)
  san_pham_id TEXT NOT NULL, so_luong REAL NOT NULL, kg_can REAL, don_id TEXT, lenh_id TEXT, khach_id TEXT,
  xe TEXT, nguoi_nhan TEXT, ghi_chu TEXT, da_xuat_hd INTEGER NOT NULL DEFAULT 0, nguoi_lap TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);

-- ===== Chi phí thực tế cuối tháng & chênh lệch giá vốn =====
CREATE TABLE IF NOT EXISTS sx_chi_phi_thang (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, thang TEXT NOT NULL,   -- YYYY-MM
  luong INTEGER NOT NULL DEFAULT 0, dien INTEGER NOT NULL DEFAULT 0, khac INTEGER NOT NULL DEFAULT 0,
  da_chot INTEGER NOT NULL DEFAULT 0, nguoi_nhap TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, thang)
);

-- ===== Máy móc, QC (đợt 1 ở mức danh sách) =====
CREATE TABLE IF NOT EXISTS sx_may (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT NOT NULL, cong_doan_id TEXT,
  trang_thai TEXT NOT NULL DEFAULT 'chay', bao_tri_ke TEXT, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ma)
);
CREATE TABLE IF NOT EXISTS sx_qc (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, lenh_id TEXT, ngay TEXT NOT NULL, chi_tieu TEXT, ket_qua TEXT NOT NULL,  -- dat | khong-dat
  sl_kiem REAL, sl_loi REAL, nguoi_kiem TEXT, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
