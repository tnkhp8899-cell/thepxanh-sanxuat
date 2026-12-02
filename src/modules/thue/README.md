# Thuế & hoá đơn (`/owner/hoa-don`)
- Tab: Hoá đơn bán ra · Hoá đơn mua vào · VAT tạm tính · Xuất kế toán. Trang tổng mục lớn `/owner/thue` (4 thẻ).
- Nhập: tay, XML hoá đơn điện tử (TT78, đọc thẳng – không OCR), QR từ ảnh (BarcodeDetector → jsQR, tải khi cần).
- Gắn phiếu sẵn có, không tạo phiếu mới. File gốc PDF/ảnh qua `TepDinhKem bang="hoa-don"`.
- Máy chủ `server/thue.js`, logic `shared/hoa-don.js`. Không nộp thuế.
