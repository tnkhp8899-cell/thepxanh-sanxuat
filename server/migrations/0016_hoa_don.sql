-- Đợt THUẾ & HOÁ ĐƠN. Chỉ CREATE / ALTER ADD. Hoá đơn vào (mua) / ra (bán) gắn phiếu sẵn có; nhập XML hoá đơn điện tử, QR, VAT tạm tính,
-- xuất file cho phần mềm kế toán (MISA / Fast). KHÔNG nộp thuế, KHÔNG OCR. File gốc (XML / PDF / ảnh) qua sx_tep (bang='hoa-don').
CREATE TABLE IF NOT EXISTS sx_hoa_don (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, loai TEXT NOT NULL,   -- ra | vao
  mau_so TEXT, ky_hieu TEXT, so TEXT NOT NULL, ngay TEXT NOT NULL,
  mst_ban TEXT, ten_ban TEXT, mst_mua TEXT, ten_mua TEXT,
  khach_id TEXT, ncc_id TEXT,                                          -- đối tác khớp theo MST (ra → khách, vào → NCC)
  thue_suat TEXT,                                                      -- 10% | 8% | 5% | 0% | KCT | KKKNT | nhieu (nhiều thuế suất, xem theo_suat)
  theo_suat TEXT,                                                      -- JSON [{thue_suat, tien_hang, tien_thue}] khi có
  tien_hang INTEGER NOT NULL DEFAULT 0, tien_thue INTEGER NOT NULL DEFAULT 0, tong INTEGER NOT NULL DEFAULT 0,
  tien_te TEXT, ty_gia REAL, ma_cqt TEXT, nguon TEXT NOT NULL DEFAULT 'tay',   -- tay | xml | qr
  trang_thai TEXT NOT NULL DEFAULT 'hop-le',                           -- hop-le | huy | thay-the | dieu-chinh
  nganh_id TEXT, ghi_chu TEXT, nguoi_lap TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_hoa_don_ngay ON sx_hoa_don(tenant_id, loai, ngay);
CREATE INDEX IF NOT EXISTS ix_sx_hoa_don_so ON sx_hoa_don(tenant_id, so);
CREATE TABLE IF NOT EXISTS sx_hoa_don_dong (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, hoa_don_id TEXT NOT NULL, stt INTEGER,
  ma TEXT, ten TEXT, dvt TEXT, so_luong REAL, don_gia REAL, thanh_tien INTEGER NOT NULL DEFAULT 0,
  thue_suat TEXT, tien_thue INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_hoa_don_dong ON sx_hoa_don_dong(tenant_id, hoa_don_id);
CREATE TABLE IF NOT EXISTS sx_hoa_don_phieu (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, hoa_don_id TEXT NOT NULL,
  loai_phieu TEXT NOT NULL, phieu_id TEXT NOT NULL,                    -- kho-tp | kho-day | thu-chi | nk-lo
  nguoi TEXT, at INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_hoa_don_phieu ON sx_hoa_don_phieu(tenant_id, loai_phieu, phieu_id);
CREATE INDEX IF NOT EXISTS ix_sx_hoa_don_phieu_hd ON sx_hoa_don_phieu(tenant_id, hoa_don_id);
-- Quyền: vai trò mẫu Giám đốc có mục Thuế & hoá đơn. Kế toán giữ nguyên (chủ bật trong Phân quyền khi cần).
UPDATE sx_vai_tro SET quyen = json_set(quyen, '$.m."thue"', 'xtso') WHERE mau=1 AND ma='giam-doc' AND json_extract(quyen, '$.m."thue"') IS NULL;
