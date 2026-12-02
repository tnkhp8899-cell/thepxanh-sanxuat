-- Chuẩn bị cho đợt GIÁM SÁT (làm sau đợt 2–3): nhật ký thao tác không xoá được + luồng duyệt nhiều cấp.
-- Nhật ký: chỉ GHI THÊM. Trigger chặn UPDATE/DELETE ngay ở tầng cơ sở dữ liệu.
CREATE TABLE IF NOT EXISTS sx_nhat_ky (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, at INTEGER NOT NULL, user_id TEXT, vai_tro TEXT,
  bang TEXT NOT NULL, doi_tuong_id TEXT, hanh_dong TEXT NOT NULL,   -- tao | sua | xoa | duyet | tu-choi | chot ...
  truoc TEXT, sau TEXT, ip TEXT                                     -- JSON (chỉ các cột thay đổi)
);
CREATE INDEX IF NOT EXISTS ix_sx_nhat_ky ON sx_nhat_ky(tenant_id, at);
CREATE INDEX IF NOT EXISTS ix_sx_nhat_ky_dt ON sx_nhat_ky(tenant_id, bang, doi_tuong_id);
CREATE TRIGGER IF NOT EXISTS sx_nhat_ky_khong_sua BEFORE UPDATE ON sx_nhat_ky BEGIN SELECT RAISE(ABORT, 'Nhat ky chi ghi them'); END;
CREATE TRIGGER IF NOT EXISTS sx_nhat_ky_khong_xoa BEFORE DELETE ON sx_nhat_ky BEGIN SELECT RAISE(ABORT, 'Nhat ky chi ghi them'); END;

-- Yêu cầu duyệt dùng chung: chi tiền, ứng lương, giảm giá, xuất kho vượt định mức. cap = cấp hiện tại / cap_can = số cấp cần.
CREATE TABLE IF NOT EXISTS sx_duyet (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, loai TEXT NOT NULL,      -- chi-tien | ung-luong | giam-gia | xuat-vuot
  bang TEXT NOT NULL, doi_tuong_id TEXT NOT NULL, so_tien INTEGER, ly_do TEXT,
  cap INTEGER NOT NULL DEFAULT 0, cap_can INTEGER NOT NULL DEFAULT 1,
  trang_thai TEXT NOT NULL DEFAULT 'cho',                                -- cho | duyet | tu-choi | huy
  nguoi_tao TEXT, lich_su TEXT,                                          -- JSON [{cap, user_id, ket_qua, at, ghi_chu}]
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_duyet ON sx_duyet(tenant_id, trang_thai, loai);
-- Trạng thái duyệt trên chứng từ (NULL = không cần duyệt; 'cho' | 'duyet' | 'tu-choi').
ALTER TABLE sx_thu_chi ADD COLUMN duyet TEXT;
ALTER TABLE sx_don_hang ADD COLUMN duyet TEXT;
ALTER TABLE sx_kho_day_phieu ADD COLUMN duyet TEXT;
