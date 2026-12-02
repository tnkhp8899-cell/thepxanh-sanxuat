-- Đợt GIÁM SÁT: duyệt nhiều cấp dùng sx_duyet (0006). Thêm dữ liệu chứng từ chờ tạo (đề nghị chi) + hạng mục để lọc theo phạm vi.
ALTER TABLE sx_duyet ADD COLUMN du_lieu TEXT;      -- JSON phiếu sẽ ghi khi duyệt đủ cấp (vd đề nghị chi tiền)
ALTER TABLE sx_duyet ADD COLUMN nganh_id TEXT;
CREATE INDEX IF NOT EXISTS ix_sx_duyet_dt ON sx_duyet(tenant_id, bang, doi_tuong_id);
CREATE INDEX IF NOT EXISTS ix_sx_nhat_ky_user ON sx_nhat_ky(tenant_id, user_id, at);
