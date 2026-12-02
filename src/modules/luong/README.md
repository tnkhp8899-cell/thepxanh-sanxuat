# luong
Lương tháng: tạm tính (API luong-tam-tinh), thưởng/phạt (khoan-luong), chốt/mở kỳ (ky-luong) → bảng lương + phiếu chi lương.
Dữ liệu thật; quyền + hạng mục do máy chủ lọc (server/quyen.js, server/pham-vi.js).
Tab **Báo cáo tháng NV** (BaoCaoNv.tsx): gửi tay (`POST /sx/bao-cao-nv {thang, nhan_vien_ids?}`), lịch sử gửi + NV đã xem chưa, tải PDF (`_shared/bao-cao-nv.ts`). Tự gửi 07:00 ngày 1: `cronBaoCaoThang` (server/nv-ho-so.js) chạy trong server-node.
