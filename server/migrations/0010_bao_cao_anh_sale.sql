-- Đợt "giống app xe" + Sale mọi mặt hàng (3/12/2026). CHỈ THÊM bảng/cột, không đổi nghĩa dữ liệu cũ.

-- Báo cáo tháng gửi từng nhân viên: bản chụp số liệu (công, sản lượng, lương) lúc gửi; lịch sử gửi (tự động 07:00 ngày 1 / gửi tay).
CREATE TABLE IF NOT EXISTS sx_bao_cao_nv (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nhan_vien_id TEXT NOT NULL, thang TEXT NOT NULL,
  kieu TEXT NOT NULL DEFAULT 'tay',            -- tu-dong | tay
  nguoi_gui TEXT, gui_luc INTEGER NOT NULL, da_xem_luc INTEGER,
  du_lieu TEXT NOT NULL,                       -- JSON bản chụp
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_bao_cao_nv ON sx_bao_cao_nv(tenant_id, nhan_vien_id, thang);
CREATE INDEX IF NOT EXISTS ix_sx_bao_cao_nv_th ON sx_bao_cao_nv(tenant_id, thang, kieu);

-- Ảnh nhân viên chụp (đã nén trên máy, file lưu trên VPS qua /api/media), gắn vào phiếu (báo sản lượng, chấm công, việc, ứng tiền…).
CREATE TABLE IF NOT EXISTS sx_anh (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, media_id TEXT NOT NULL, nhan_vien_id TEXT,
  bang TEXT NOT NULL, ban_ghi_id TEXT, ghi_chu TEXT, lat REAL, lng REAL, kich_thuoc INTEGER,
  nguoi_chup TEXT, at INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_anh_nv ON sx_anh(tenant_id, nhan_vien_id, at);
CREATE INDEX IF NOT EXISTS ix_sx_anh_bg ON sx_anh(tenant_id, bang, ban_ghi_id);

-- Sale bán MỌI loại hàng: nguồn hàng (tự SX / nhập khẩu / mua về bán lại), giá vốn nhập tay (hàng mua), thuộc tính tuỳ chọn, NCC chính.
ALTER TABLE sx_san_pham ADD COLUMN nguon TEXT;
ALTER TABLE sx_san_pham ADD COLUMN gia_von INTEGER;
ALTER TABLE sx_san_pham ADD COLUMN thuoc_tinh TEXT;
ALTER TABLE sx_san_pham ADD COLUMN ncc_id TEXT;
UPDATE sx_san_pham SET nguon = CASE nganh_id WHEN 'nhap-khau' THEN 'nhap-khau' WHEN 'sale' THEN 'mua-ban' ELSE 'tu-sx' END WHERE nguon IS NULL;
-- Phiếu nhập kho thành phẩm/hàng hoá mua của NCC → công nợ phải trả
ALTER TABLE sx_kho_tp_phieu ADD COLUMN ncc_id TEXT;
CREATE INDEX IF NOT EXISTS ix_sx_kho_tp_ncc ON sx_kho_tp_phieu(tenant_id, ncc_id);

-- Nhóm hàng + đơn vị tính tự thêm (danh mục hàng chung của công ty). sx_san_pham.nhom vẫn giữ TÊN nhóm (tương thích định mức CP theo nhóm).
CREATE TABLE IF NOT EXISTS sx_nhom_hang (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ten TEXT NOT NULL, thuoc_tinh TEXT, thu_tu INTEGER NOT NULL DEFAULT 0, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ten)
);
CREATE TABLE IF NOT EXISTS sx_dvt (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, ten TEXT NOT NULL,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, ten)
);
INSERT OR IGNORE INTO sx_nhom_hang(id,tenant_id,ten,updated_at) SELECT DISTINCT tenant_id||':nh:'||nhom, tenant_id, nhom, 0 FROM sx_san_pham WHERE deleted=0 AND nhom IS NOT NULL AND nhom<>'';
INSERT OR IGNORE INTO sx_dvt(id,tenant_id,ten,updated_at) SELECT DISTINCT tenant_id||':dvt:'||dvt, tenant_id, dvt, 0 FROM sx_san_pham WHERE deleted=0 AND dvt IS NOT NULL AND dvt<>'';
INSERT OR IGNORE INTO sx_dvt(id,tenant_id,ten,updated_at) SELECT t.id||':dvt:'||d.v, t.id, d.v, 0 FROM tenants t, (SELECT 'cái' AS v UNION SELECT 'kg' UNION SELECT 'm' UNION SELECT 'cuộn' UNION SELECT 'bộ' UNION SELECT 'tấn' UNION SELECT 'thùng') d;
