# So sánh với phần mềm sản xuất thế giới

Đối chiếu app với SAP PP (Production Planning), Odoo MRP, Katana và các hệ MES (quản lý vận hành xưởng).
Mục tiêu: biết mình đang ở đâu, thiếu gì và việc nào nên làm trước. Viết cho người quản lý, không cần biết kỹ thuật.
Cập nhật: 03/12/2026 (đợt "giống app xe").

Ký hiệu: ✅ có rồi · 🟡 có một phần · ❌ chưa có

## 1. Bảng so sánh theo mảng

| Mảng | SAP PP / Odoo / Katana / MES làm gì | App mình hiện có | Mức |
|---|---|---|---|
| **Giá vốn theo BOM** | Định mức vật tư + công + chi phí chung → giá thành từng mã, so với thực tế | Định mức BOM theo quy cách; báo sản lượng tự trừ dây theo định mức và ghi giá vốn định mức; chênh lệch cuối tháng (định mức ↔ thực tế); giá vốn lô nhập khẩu; giá mua hàng về bán lại | ✅ |
| **Lãi gộp** | Lãi gộp theo mặt hàng, nhóm, đơn vị kinh doanh | Lãi gộp theo mặt hàng / nhóm hàng / hạng mục / nguồn hàng (mới); lãi lỗ tháng theo hạng mục; hợp nhất nhiều công ty | ✅ |
| **Lập lịch sản xuất** | Lập lịch theo năng lực máy và người (kéo thả, cảnh báo quá tải), MRP tính nhu cầu vật tư tự động | Lệnh sản xuất có hạn hoàn thành, giao việc theo ngày cho từng người, tiến độ lệnh. Trang Kế hoạch vẫn là khung mẫu | 🟡 |
| **MRP (nhu cầu vật tư)** | Từ đơn hàng → tính vật tư cần mua, đề xuất phiếu mua | Có tồn dây + định mức, chưa tự tính "đơn này cần bao nhiêu dây, thiếu bao nhiêu" | ❌ |
| **OEE (hiệu suất thiết bị)** | Sẵn sàng × Hiệu suất × Chất lượng, theo máy, theo ca | Có phần **Chất lượng**: tỷ lệ đạt lần đầu (mới). Chưa ghi thời gian dừng máy và tốc độ chuẩn nên chưa tính được Sẵn sàng / Hiệu suất | 🟡 |
| **Kiểm tra chất lượng (QC)** | Phiếu kiểm theo công đoạn, tỷ lệ lỗi, biểu đồ kiểm soát, xử lý hàng lỗi | Phiếu QC theo lệnh (đạt / không đạt, SL kiểm, SL lỗi), thẻ tỷ lệ lỗi tháng (mới), ảnh bằng chứng của nhân viên (mới) | 🟡 |
| **Truy xuất lô** | Từ lô thành phẩm lần ngược về lô vật tư, ca, máy, người | Lô nhập khẩu → phiếu nhập kho; báo sản lượng gắn lệnh + người + công đoạn; xuất kho gắn đơn + khách. Chưa có mã lô dây trên cuộn và tra ngược 1 bước | 🟡 |
| **Bảo trì (CMMS)** | Lịch bảo trì định kỳ theo ngày / giờ chạy, phiếu sửa chữa, phụ tùng | Danh sách máy, trạng thái, ngày bảo trì kế (quá hạn tô vàng), thẻ "Lần bảo trì kế tiếp" (mới). Chưa có phiếu sửa chữa và lịch lặp | 🟡 |
| **Kho** | Nhiều kho, vị trí, quét mã vạch / QR, kiểm kê | Kho dây (giá bình quân di động), kho thành phẩm, dây gia công của khách tách riêng, điều chỉnh kiểm kê | 🟡 |
| **Bán hàng** | Đơn bán mọi loại hàng, bảng giá, công nợ | Đơn bán gồm hàng tự SX + hàng nhập + hàng mua về (mới), danh mục chung có nhóm/ĐVT/thuộc tính tự thêm (mới), công nợ khách, xuất CSV hoá đơn | ✅ |
| **Nhân sự xưởng** | Chấm công, tính lương sản phẩm, phiếu lương | Chấm công GPS, lương công + sản lượng + hoa hồng, ứng tiền có duyệt, chốt lương → phiếu chi, báo cáo tháng gửi từng người 07:00 ngày 1 (mới), lịch sử thay đổi hồ sơ (mới) | ✅ |
| **Báo cáo** | Báo cáo kỳ, xuất PDF/Excel có logo | PDF tổng kết kỳ có logo công ty, dấu chìm, Trang x/y, ô ký (mới); PDF báo cáo tháng từng nhân viên (mới); thẻ số đầu mọi trang (mới) | ✅ |
| **Andon / Kanban / QR** | Bảng trạng thái xưởng, gọi hỗ trợ, thẻ kéo hàng, quét QR lệnh | Chưa có | ❌ |
| **Phân quyền & nhật ký** | Quyền theo vai trò, lịch sử ai sửa gì | Quyền chi tiết theo mục + thao tác, ẩn lương / giá vốn, nhật ký chỉ-ghi, khoá sổ tháng | ✅ |

## 2. Mục nhỏ đã làm luôn trong đợt này

1. Tỷ lệ đạt lần đầu (phần Chất lượng của OEE) trên trang Lệnh sản xuất.
2. Tỷ lệ lỗi khi kiểm (tháng) trên trang Chất lượng.
3. Thẻ "Lần bảo trì kế tiếp" trên trang Máy móc.
4. Lãi gộp theo mặt hàng / nhóm / hạng mục / nguồn hàng (Tài chính › Lãi lỗ › Lãi gộp).
5. Giá vốn hàng mua về bán lại (phiếu nhập có NCC + giá mua → cộng nợ NCC, tính vào giá vốn khi bán).
6. Trang Báo cáo chuyển từ số mẫu sang số thật (tổng kết kỳ, chênh lệch tháng, tổng hợp tồn dây).
7. PDF tổng kết kỳ và PDF báo cáo tháng từng nhân viên (tự gửi 07:00 ngày 1, gửi tay, lịch sử gửi, biết NV đã xem chưa).
8. Ảnh bằng chứng nhân viên chụp, gắn phiếu sản lượng; lịch sử thay đổi đầy đủ trên trang nhân viên. Không đọc chữ tự động trên ảnh.
9. Thẻ số 3–4 ô đầu mọi trang (xanh / vàng / đỏ).

## 3. Còn thiếu, xếp theo ưu tiên

| Ưu tiên | Việc | Vì sao | Công sức |
|---|---|---|---|
| 1 | **Kế hoạch sản xuất thật** (thay khung mẫu): lịch theo ngày/máy, kéo lệnh vào máy, cảnh báo trễ hạn | Đang giao việc tay; trễ hạn chỉ thấy khi đã trễ | Vừa |
| 2 | **Nhu cầu vật tư từ đơn hàng** (MRP gọn): đơn → định mức → cần bao nhiêu dây, tồn bao nhiêu, thiếu bao nhiêu | Tránh hết dây giữa chừng, mua đúng lúc | Vừa |
| 3 | **Ghi dừng máy** (lý do, phút) → OEE đủ 3 phần theo máy | Biết máy nào "ăn" thời gian | Vừa |
| 4 | **QR trên lệnh / cuộn dây** + Kanban + andon (đã có trong các đợt còn lại) | Quét để báo sản lượng, tra lô 1 chạm | Lớn |
| 5 | **Truy xuất lô ngược**: lô dây → lệnh → phiếu xuất → khách | Khi khách khiếu nại biết ngay lô nào | Vừa |
| 6 | **Phiếu sửa chữa + lịch bảo trì lặp** (theo ngày hoặc số giờ chạy) | Bảo trì đều, không phụ thuộc trí nhớ | Nhỏ–vừa |
| 7 | Biểu đồ kiểm soát lỗi theo ngày (SPC đơn giản) | Thấy lỗi tăng dần trước khi thành lô hỏng | Nhỏ |
| 8 | Bảng giá theo khách / theo số lượng | Sale báo giá nhanh, đúng | Nhỏ |

Ghi chú: đọc chữ tự động trên ảnh (OCR) **đang tắt** theo yêu cầu; ảnh chỉ lưu làm bằng chứng cho tới khi anh Phong quyết định.
