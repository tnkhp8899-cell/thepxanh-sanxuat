-- Gán công nhân theo lệnh / sản phẩm / công đoạn / MÁY + giờ làm → giá thành thật từng lệnh, sản phẩm, hạng mục. Chỉ thêm cột.
ALTER TABLE sx_san_luong ADD COLUMN may_id TEXT;
ALTER TABLE sx_san_luong ADD COLUMN gio_lam REAL;           -- giờ làm của lần báo (để chia lương công / lương cố định theo việc thật)
CREATE INDEX IF NOT EXISTS sx_sl_lenh ON sx_san_luong(tenant_id, lenh_id);
ALTER TABLE sx_may ADD COLUMN chi_phi_gio INTEGER;          -- chi phí máy đ/giờ chạy (khấu hao + bảo trì), để trống = không tính
