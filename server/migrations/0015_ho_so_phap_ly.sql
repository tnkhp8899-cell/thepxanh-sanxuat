-- Đợt HỒ SƠ PHÁP LÝ & AN TOÀN. Chỉ CREATE / ALTER ADD. Không trùng mục:
--   module Hồ sơ pháp lý chỉ giữ PCCC, giấy tờ công ty, môi trường (sx_ho_so + nhóm cấu hình được);
--   kiểm định thiết bị → sx_may; nối đất → sx_xuong; HĐLĐ/BHXH/khám SK/huấn luyện an toàn → sx_nhan_vien; điện kWh → sx_chi_phi_thang;
--   cấp phát BHLĐ + sổ tai nạn → Nhân sự (sx_bhld, sx_tai_nan). File đính kèm dùng chung mọi module: sx_tep (file trên VPS qua /api/media).
CREATE TABLE IF NOT EXISTS sx_ho_so_nhom (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ten TEXT NOT NULL, loai TEXT NOT NULL,   -- pccc | giay-to | moi-truong
  thu_tu INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sx_ho_so (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nhom_id TEXT NOT NULL, ten TEXT NOT NULL,
  so_hieu TEXT, co_quan TEXT, ngay_cap TEXT, ngay_het_han TEXT, nhac_truoc INTEGER,   -- NULL = 30 ngày
  nhan_vien_id TEXT, so_luong REAL, vi_tri TEXT, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_ho_so_han ON sx_ho_so(tenant_id, ngay_het_han);
CREATE TABLE IF NOT EXISTS sx_tep (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, bang TEXT NOT NULL, ban_ghi_id TEXT NOT NULL,
  ten TEXT NOT NULL, media_id TEXT NOT NULL, mime TEXT, kich_thuoc INTEGER, nguoi_tai TEXT,
  at INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_tep_bg ON sx_tep(tenant_id, bang, ban_ghi_id);
CREATE TABLE IF NOT EXISTS sx_bhld (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nhan_vien_id TEXT NOT NULL, ngay TEXT NOT NULL,
  vat_tu TEXT NOT NULL, so_luong REAL NOT NULL DEFAULT 1, han_thay TEXT, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sx_tai_nan (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nhan_vien_id TEXT NOT NULL, ngay TEXT NOT NULL,
  noi_xay_ra TEXT, mo_ta TEXT NOT NULL, muc_do TEXT NOT NULL DEFAULT 'nhe',   -- nhe | nang | chet
  so_ngay_nghi REAL, xu_ly TEXT, chi_phi INTEGER,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
ALTER TABLE sx_may ADD COLUMN kiem_dinh_so TEXT;      -- thiết bị yêu cầu nghiêm ngặt về an toàn (cầu trục, bình khí nén…)
ALTER TABLE sx_may ADD COLUMN kiem_dinh_ngay TEXT;
ALTER TABLE sx_may ADD COLUMN kiem_dinh_han TEXT;
ALTER TABLE sx_xuong ADD COLUMN noi_dat_ngay TEXT;    -- đo điện trở nối đất / chống sét
ALTER TABLE sx_xuong ADD COLUMN noi_dat_ohm REAL;
ALTER TABLE sx_xuong ADD COLUMN noi_dat_han TEXT;
ALTER TABLE sx_nhan_vien ADD COLUMN so_bhxh TEXT;
ALTER TABLE sx_nhan_vien ADD COLUMN bhxh_tu TEXT;     -- tháng/ngày bắt đầu đóng (báo tăng)
ALTER TABLE sx_nhan_vien ADD COLUMN ngay_nghi TEXT;   -- ngày nghỉ việc (báo giảm)
ALTER TABLE sx_nhan_vien ADD COLUMN hd_loai TEXT;     -- thu-viec | xac-dinh | khong-xac-dinh | thoi-vu
ALTER TABLE sx_nhan_vien ADD COLUMN hd_so TEXT;
ALTER TABLE sx_nhan_vien ADD COLUMN hd_tu TEXT;
ALTER TABLE sx_nhan_vien ADD COLUMN hd_den TEXT;
ALTER TABLE sx_nhan_vien ADD COLUMN kham_sk_ngay TEXT;
ALTER TABLE sx_nhan_vien ADD COLUMN kham_sk_han TEXT;
ALTER TABLE sx_nhan_vien ADD COLUMN at_nhom TEXT;     -- nhóm huấn luyện ATVSLĐ 1–6
ALTER TABLE sx_nhan_vien ADD COLUMN at_han TEXT;      -- hạn thẻ / chứng nhận an toàn
ALTER TABLE sx_chi_phi_thang ADD COLUMN dien_kwh REAL; -- số kWh tháng (chỉ số cuối − đầu)
ALTER TABLE sx_chi_phi_thang ADD COLUMN dien_chi_so_dau REAL;
ALTER TABLE sx_chi_phi_thang ADD COLUMN dien_chi_so_cuoi REAL;
-- Quyền: vai trò mẫu Giám đốc xem/ghi Hồ sơ pháp lý. Kế toán / Quản đốc: chủ bật trong Phân quyền (giữ nguyên quyền kế toán theo yêu cầu).
UPDATE sx_vai_tro SET quyen = json_set(quyen, '$.m."ho-so"', 'xtso') WHERE mau=1 AND ma='giam-doc' AND json_extract(quyen, '$.m."ho-so"') IS NULL;
