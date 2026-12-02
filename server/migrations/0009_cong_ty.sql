-- ĐA CÔNG TY (anh Phong là giám đốc đầu tư nhiều công ty). Công ty = tenant: mọi bảng đã có tenant_id nên dữ liệu,
-- hạng mục, nhân viên, quỹ, kho, sổ sách tự tách theo công ty. Chỉ THÊM bảng/cột; dữ liệu cũ giữ ở công ty mặc định "Thép Xanh".
-- nhom_id: các công ty cùng một chủ đầu tư (= id công ty gốc). an = 1: ẩn khỏi danh sách (không xoá dữ liệu).
ALTER TABLE tenants ADD COLUMN nhom_id TEXT;
ALTER TABLE tenants ADD COLUMN mst TEXT;
ALTER TABLE tenants ADD COLUMN dia_chi TEXT;
ALTER TABLE tenants ADD COLUMN thu_tu INTEGER NOT NULL DEFAULT 0;
ALTER TABLE tenants ADD COLUMN an INTEGER NOT NULL DEFAULT 0;
UPDATE tenants SET nhom_id = id WHERE nhom_id IS NULL;
UPDATE tenants SET name = 'Thép Xanh' WHERE id = 'dn-thepxanh' AND (name IS NULL OR trim(name) = '');
-- Người dùng làm ở công ty khác công ty gốc của mình (vd kế toán chung, chủ đầu tư). Quyền + hạng mục riêng từng công ty.
CREATE TABLE IF NOT EXISTS cong_ty_thanh_vien (
  user_id TEXT NOT NULL, tenant_id TEXT NOT NULL,
  role TEXT NOT NULL,                 -- owner | manager | accountant | dispatcher
  vai_tro_id TEXT, mang TEXT,         -- vai trò (sx_vai_tro của công ty đó) + phạm vi hạng mục (JSON)
  active INTEGER NOT NULL DEFAULT 1, nguoi_them TEXT, updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, tenant_id)
);
CREATE INDEX IF NOT EXISTS ix_ct_tv_tenant ON cong_ty_thanh_vien(tenant_id);
-- Bỏ góp vốn / chia lãi / vai trò Đối tác (anh Phong 3/12): xoá vai trò mẫu "doi-tac" nếu chưa gán cho ai;
-- đã gán → đổi thành vai trò thường "Xem báo cáo Rọ đá" (giữ nguyên quyền xem, không nâng quyền ai; quyền "xem chia lãi" tự bị bỏ khi đọc).
DELETE FROM sx_vai_tro WHERE ma = 'doi-tac' AND mau = 1 AND id NOT IN (SELECT vai_tro_id FROM users WHERE vai_tro_id IS NOT NULL);
UPDATE sx_vai_tro SET ma = 'xem-bao-cao-ro-da', ten = 'Xem báo cáo Rọ đá', mau = 0 WHERE ma = 'doi-tac';
