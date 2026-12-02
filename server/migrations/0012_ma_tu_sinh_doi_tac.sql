-- Bộ đếm mã tự sinh (NV0001, KH0001, DH2612-0001…) theo công ty; tăng nguyên tử bằng UPSERT … RETURNING.
CREATE TABLE IF NOT EXISTS sx_ma_dem (
  tenant_id TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (tenant_id, k)
);
-- Khách / nhà cung cấp dùng CHUNG cả công ty, gắn nhiều hạng mục (tự gắn khi có đơn/phiếu, hoặc gắn tay).
CREATE TABLE IF NOT EXISTS sx_doi_tac_hm (
  tenant_id TEXT NOT NULL, loai TEXT NOT NULL,          -- khach | ncc
  doi_tac_id TEXT NOT NULL, nganh_id TEXT NOT NULL,
  nguon TEXT NOT NULL DEFAULT 'tu-dong',                -- tu-dong | tay
  at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, loai, doi_tac_id, nganh_id)
);
CREATE INDEX IF NOT EXISTS sx_dthm_ng ON sx_doi_tac_hm(tenant_id, loai, nganh_id);
-- Gắn sẵn từ chứng từ đã có.
INSERT OR IGNORE INTO sx_doi_tac_hm(tenant_id, loai, doi_tac_id, nganh_id) SELECT DISTINCT tenant_id, 'khach', khach_id, nganh_id FROM sx_don_hang WHERE deleted=0 AND khach_id IS NOT NULL AND nganh_id IS NOT NULL;
INSERT OR IGNORE INTO sx_doi_tac_hm(tenant_id, loai, doi_tac_id, nganh_id) SELECT DISTINCT tenant_id, 'khach', khach_id, nganh_id FROM sx_kho_tp_phieu WHERE deleted=0 AND khach_id IS NOT NULL AND nganh_id IS NOT NULL;
INSERT OR IGNORE INTO sx_doi_tac_hm(tenant_id, loai, doi_tac_id, nganh_id) SELECT DISTINCT tenant_id, 'khach', khach_id, nganh_id FROM sx_gc_so WHERE deleted=0 AND khach_id IS NOT NULL AND nganh_id IS NOT NULL;
INSERT OR IGNORE INTO sx_doi_tac_hm(tenant_id, loai, doi_tac_id, nganh_id) SELECT DISTINCT tenant_id, 'khach', khach_id, nganh_id FROM sx_thu_chi WHERE deleted=0 AND khach_id IS NOT NULL AND nganh_id IS NOT NULL;
INSERT OR IGNORE INTO sx_doi_tac_hm(tenant_id, loai, doi_tac_id, nganh_id) SELECT DISTINCT tenant_id, 'ncc', ncc_id, nganh_id FROM sx_kho_day_phieu WHERE deleted=0 AND ncc_id IS NOT NULL AND nganh_id IS NOT NULL;
INSERT OR IGNORE INTO sx_doi_tac_hm(tenant_id, loai, doi_tac_id, nganh_id) SELECT DISTINCT tenant_id, 'ncc', ncc_id, nganh_id FROM sx_kho_tp_phieu WHERE deleted=0 AND ncc_id IS NOT NULL AND nganh_id IS NOT NULL;
INSERT OR IGNORE INTO sx_doi_tac_hm(tenant_id, loai, doi_tac_id, nganh_id) SELECT DISTINCT tenant_id, 'ncc', ncc_id, nganh_id FROM sx_thu_chi WHERE deleted=0 AND ncc_id IS NOT NULL AND nganh_id IS NOT NULL;
