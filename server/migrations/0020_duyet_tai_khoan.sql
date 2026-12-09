-- 0020: quản trị tài khoản (anh Phong 9/12/2026): công ty tự đăng ký phải được admin duyệt mới đăng nhập được.
-- duyet: 'da-duyet' (mặc định, mọi tài khoản cũ + tài khoản do công ty tạo) | 'cho' (tự đăng ký, chờ admin duyệt).
-- created_at: ngày tạo tài khoản (bản ghi cũ lấy theo updated_at).
ALTER TABLE users ADD COLUMN duyet TEXT NOT NULL DEFAULT 'da-duyet';
ALTER TABLE users ADD COLUMN created_at INTEGER;
UPDATE users SET created_at = updated_at WHERE created_at IS NULL;
