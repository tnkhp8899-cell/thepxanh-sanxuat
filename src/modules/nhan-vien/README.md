# nhan-vien
Hồ sơ nhân viên (tầng chung): bộ phận, hạng mục phụ trách, kiểu lương (sx/cố định/sale); tạo tài khoản app /nv theo SĐT.
API: /api/sx/* (server/sx.js, server/nhan-su.js). Giao diện dùng _shared/crud.tsx.
Nút "Ảnh & lịch sử" (ChiTiet.tsx): lịch sử thay đổi đầy đủ (`GET /sx/lich-su-nv?id=`, từ nhật ký chỉ-ghi, ẩn cột lương nếu không có quyền), ảnh NV chụp (`/sx/anh`, xoá có ghi nhật ký), báo cáo tháng đã gửi (tải PDF). Không đọc chữ trên ảnh.
