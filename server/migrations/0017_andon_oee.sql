-- Đợt KANBAN / QR / ANDON / OEE. Chỉ CREATE / ALTER ADD. Kanban = lệnh sẵn có (sx_lenh.trang_thai), QR = tem in từ lệnh / phiếu nhập dây (không bảng mới).
-- Andon: báo dừng máy / thiếu vật tư / chất lượng / an toàn từ xưởng (app NV hoặc quản đốc) → chuông + thẻ đỏ; thời gian dừng → OEE.
CREATE TABLE IF NOT EXISTS sx_andon (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, nganh_id TEXT,
  may_id TEXT, cong_doan_id TEXT, lenh_id TEXT,
  loai TEXT NOT NULL,                 -- dung-may | thieu-vat-tu | chat-luong | an-toan | khac
  ly_do TEXT,                         -- lý do dừng (hỏng cơ, điện, chờ dây, đổi khuôn, …) – thống kê Pareto
  dung_may INTEGER NOT NULL DEFAULT 1, -- 1 = máy dừng (tính vào thời gian dừng OEE)
  bat_dau INTEGER NOT NULL, ket_thuc INTEGER, nguoi_bao TEXT, nguoi_xu_ly TEXT, xu_ly TEXT, ghi_chu TEXT,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sx_andon_mo ON sx_andon(tenant_id, ket_thuc);
CREATE INDEX IF NOT EXISTS ix_sx_andon_may ON sx_andon(tenant_id, may_id, bat_dau);
ALTER TABLE sx_qc ADD COLUMN loai_loi TEXT;   -- loại lỗi QC (Pareto lỗi)
CREATE INDEX IF NOT EXISTS ix_sx_san_luong_may ON sx_san_luong(tenant_id, may_id, ngay);
