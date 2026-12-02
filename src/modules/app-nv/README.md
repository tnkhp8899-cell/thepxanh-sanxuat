# app-nv — App nhân viên `/nv`
Đăng nhập SĐT (vai trò công nhân). Tabs: Hôm nay (vào ca/tan ca GPS, việc được giao), Báo SL (+ nút Ảnh gắn phiếu sản lượng), Lương tạm tính, Ứng tiền, Hồ sơ (HoSo.tsx: báo cáo tháng → PDF, ảnh bằng chứng).
Ảnh: nén trên máy → `PUT /api/media/<mã ngẫu nhiên>` → `POST /sx/toi/anh` (máy chủ kiểm ảnh đã tải + phiếu là của chính NV). Không OCR.
Chỉ gọi `/api/sx/toi/*` (server/nhan-su.js, server/nv-ho-so.js) — máy chủ tự lọc theo hồ sơ nhân viên gắn user_id hoặc SĐT.
