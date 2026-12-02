-- Đợt cuối: báo giá/hợp đồng → đơn, xe & chuyến giao hàng (chi phí tính vào đơn), thanh lý tài sản, ngân sách/chỉ tiêu tháng.
-- Chỉ thêm bảng/cột/chỉ mục; dữ liệu cũ không đổi.
ALTER TABLE sx_don_hang ADD COLUMN han_bao_gia TEXT;        -- báo giá có hiệu lực đến
ALTER TABLE sx_don_hang ADD COLUMN so_bao_gia TEXT;         -- số BG cũ khi chốt thành đơn
ALTER TABLE sx_don_hang ADD COLUMN so_hop_dong TEXT;
ALTER TABLE sx_don_hang ADD COLUMN dieu_khoan TEXT;         -- giao hàng, thanh toán, bảo hành (in trên báo giá / hợp đồng)
ALTER TABLE sx_don_hang ADD COLUMN ngay_chot TEXT;
CREATE TABLE IF NOT EXISTS sx_xe (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL,
  bien_so TEXT NOT NULL, ten TEXT, loai TEXT NOT NULL DEFAULT 'nha',   -- nha | thue
  tai_trong_kg REAL, dinh_muc_l REAL,                                  -- lít / 100 km
  trang_thai TEXT NOT NULL DEFAULT 'dung', ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_sx_xe ON sx_xe(tenant_id, bien_so) WHERE deleted=0;
CREATE TABLE IF NOT EXISTS sx_chuyen_giao (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nganh_id TEXT NOT NULL DEFAULT 'ro-da',
  so TEXT NOT NULL, ngay TEXT NOT NULL, xe_id TEXT, tai_xe TEXT,
  don_id TEXT, phieu_id TEXT, khach_id TEXT, diem_den TEXT,
  km REAL, kg REAL,
  cuoc INTEGER, nhien_lieu INTEGER, phi_khac INTEGER,                  -- đ: thuê xe/cước, xăng dầu, cầu đường/bốc xếp
  ghi_chu TEXT, nguoi_lap TEXT, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_chuyen_giao ON sx_chuyen_giao(tenant_id, ngay);
CREATE INDEX IF NOT EXISTS ix_sx_chuyen_giao_don ON sx_chuyen_giao(tenant_id, don_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_sx_chuyen_giao_so ON sx_chuyen_giao(tenant_id, so);
ALTER TABLE sx_dau_tu ADD COLUMN ngay_thanh_ly TEXT;
ALTER TABLE sx_dau_tu ADD COLUMN gia_thanh_ly INTEGER;
CREATE TABLE IF NOT EXISTS sx_chi_tieu (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL,
  thang TEXT NOT NULL, mang TEXT NOT NULL DEFAULT 'cong_ty', chi_so TEXT NOT NULL,
  gia_tri INTEGER NOT NULL, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_sx_chi_tieu ON sx_chi_tieu(tenant_id, thang, mang, chi_so) WHERE deleted=0;
-- Quyền: mục Ngân sách & chỉ tiêu chỉ thêm cho vai trò mẫu Giám đốc. Kế toán giữ nguyên.
UPDATE sx_vai_tro SET quyen = json_set(quyen, '$.m."chi-tieu"', 'xtso') WHERE mau=1 AND ma='giam-doc' AND json_extract(quyen, '$.m."chi-tieu"') IS NULL;
