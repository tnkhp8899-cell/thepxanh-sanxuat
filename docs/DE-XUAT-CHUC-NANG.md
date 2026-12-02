# Đề xuất chức năng – Thép Xanh Quản lý sản xuất (rọ đá, lưới thép, lưới hàn)

Bản để anh Phong duyệt (02/12/2026). **Đ1** = giai đoạn 1, **Đ2** = giai đoạn 2. **[tái dùng]** = lấy từ app quản lý xe (đã chép sang).
Quy trình/định mức chi tiết sẽ khớp lại theo file Excel (xem `PHAN-TICH-EXCEL.md`).

## Nền tảng (đã có trong khung)
- [tái dùng] Đăng nhập SĐT hoặc tên đăng nhập + mật khẩu (băm PBKDF2 2 lớp, máy chủ kiểm tra), giới hạn sai 6 lần/15 phút/tài khoản, 30 lần/IP; phiên 60 ngày.
- [tái dùng] Trang quản trị (CMS): thông tin công ty, người dùng & phân quyền theo vai trò (Chủ/Quản trị, Quản lý, Kế toán/Thủ kho, Quản đốc/Tổ trưởng, Công nhân), ma trận quyền chỉnh được.
- [tái dùng] Giao diện, menu thu gọn, chế độ tối / người cao tuổi, PWA cài lên điện thoại, chạy khi mất mạng, thông báo.
- [tái dùng] Sao lưu dữ liệu hằng đêm (máy chủ), nhập/xuất Excel.

## 1. Tổng quan
- Đ1: KPI lệnh đang SX, giá trị kho dây, tỷ lệ đạt QC, máy dừng; danh sách việc cần xử lý (dây dưới mức, dây gia công sắp hết/thiếu, QC không đạt).
- Đ2: biểu đồ sản lượng theo ngày / tổ / máy.

## 2. Đơn hàng & khách – sale CỐ ĐỊNH lúc bán
- Đ1: khách hàng có “sale đang phụ trách”; lập đơn tự điền sale đó và **lưu cố định vào đơn** (máy chủ tự lấy, không nhận từ trình duyệt).
- Đ1: đổi sale phụ trách khách → đơn cũ giữ sale cũ; có nhật ký đổi.
- Đ1: **chỉ giám đốc / kế toán** sửa được sale của đơn, bắt buộc ghi nhật ký (ai, lúc nào, cũ → mới, lý do).
- Đ1: đơn bán / đơn gia công; dòng hàng theo mã sản phẩm (kể cả lưới hàn tính kg).
- Đ2: báo cáo doanh số theo sale (theo sale ghi trên đơn), công nợ khách [tái dùng Công nợ của app xe].

## 3. Lệnh sản xuất & báo sản lượng ca
- Đ1: tạo / duyệt / tạm dừng / hoàn thành lệnh từ đơn hàng; lệnh gia công gắn khách gia công.
- Đ1: **trưởng ca chỉ nhập số lượng đạt + kg cân tay**; hệ thống **tự tách tiêu hao** theo định mức quy cách (dây lưới, dây viền, dây buộc, thép khung) → tự tạo phiếu xuất kho dây (hoặc trừ sổ gia công nếu là lệnh gia công). Trưởng ca không chọn dây.
- Đ1: tiến độ theo công đoạn.
- Đ2: màn hình công nhân (lệnh được giao trong ca, báo sản lượng trên điện thoại).

## 4. Kế hoạch sản xuất
- Đ1: kế hoạch tuần theo lệnh (chia ngày).
- Đ2: xếp lịch theo năng lực máy / ca, cảnh báo trễ hạn.

## 5. Quy cách, công đoạn & định mức (cấu hình được)
- Đ1: danh sách công đoạn cấu hình được (thứ tự, nhóm sản phẩm, máy mặc định, năng suất chuẩn).
- Đ1: quy cách: kích thước, mắt lưới / ô lưới, đường kính dây lưới / viền / buộc, loại mạ.
- Đ1: định mức kg/đơn vị theo vai trò dây + % hao hụt; định mức lương, điện (đ/kg) theo tháng.
- Đ1: **lưới hàn**: mã `LH-<đường kính>-<ô>-<loại mạ>` (vd `LH-4.0-100x100-ĐP`), nhóm “Lưới hàn”, ĐVT kg, bắt buộc gắn mã định mức cùng quy cách; **chỉ tạo mã cho quy cách thực bán** (chờ danh sách anh gửi, không sinh hàng loạt).
- Đ1: nạp công đoạn / quy cách / định mức từ Excel (xem trước → xác nhận).

## 6. Kho dây & NVL – theo TỪNG MÃ DÂY
- Đ1: mã dây = đường kính + loại mạ (vd D2.7-MK, D2.7-PVC); tồn + **giá bình quân di động riêng từng mã**.
- Đ1: phiếu nhập mua (kg cân tay, đơn giá), xuất khác, điều chỉnh kiểm kê; phiếu xuất sản xuất tự sinh từ báo sản lượng.
- Đ1: sổ chi tiết từng mã (tồn sau, giá BQ sau mỗi phiếu); báo cáo **cộng gộp theo loại mạ**; cảnh báo dưới mức tối thiểu.
- Đ1: **in phiếu nhập kho**.
- Đ2: tính lại BQ khi ghi lùi ngày; kiểm kê định kỳ; kết nối cân điện tử (nếu cân có cổng).

## 7. Dây gia công – sổ RIÊNG từng khách
- Đ1: sổ theo khách × mã dây: nhận, đã dùng (tự trừ từ báo sản lượng lệnh gia công), đã trả, còn lại.
- Đ1: cảnh báo **thiếu** (dùng quá lượng nhận), **vượt định mức**, sắp hết.
- Đ1: **không tính vào giá trị kho công ty**.
- Đ1: **in phiếu trả hàng gia công**.

## 8. Thành phẩm & giao hàng
- Đ1: nhập kho thành phẩm từ sản xuất; tồn theo mã hàng (cái / kg).
- Đ1: **in phiếu xuất kho kiêm biên bản giao hàng** (kg cân tay, xe, người nhận).
- Đ1: **xuất file (CSV/Excel) để đẩy sang phần mềm hoá đơn** — cột chốt theo phần mềm hoá đơn anh đang dùng.
- Đ2: kết nối hoá đơn điện tử trực tiếp.

## 9. Máy móc & bảo trì
- Đ1: danh sách máy, trạng thái, lịch bảo trì kế tiếp.
- Đ2: lệnh sửa chữa, phụ tùng, nhắc bảo trì [tái dùng Kiểm tra & sửa chữa, nhắc hạn của app xe].

## 10. Nhân công & ca làm
- Đ1: tổ, ca, trưởng ca, sản lượng ca.
- Đ2: chấm công, lương theo sản lượng, tạm ứng, phiếu lương VietQR [tái dùng chấm công/lương của app xe].

## 11. Chất lượng (QC)
- Đ1: phiếu kiểm theo lệnh (chỉ tiêu theo quy cách: mắt lưới, đường kính dây, lớp mạ/PVC, kích thước), đạt / không đạt, số lỗi.
- Đ2: ảnh lỗi, xử lý hàng lỗi, thống kê lỗi theo công đoạn.

## 12. Giá vốn & báo cáo
- Đ1: giá vốn **hằng ngày theo định mức** = dây (kg × giá BQ mã dây) + lương & điện định mức (đ/kg).
- Đ1: **lương + điện nhập CUỐI THÁNG** → tính chênh lệch (thực tế − định mức), phân bổ theo kg thành phẩm như Excel; chốt tháng (chỉ giám đốc mở lại).
- Đ1: tổng hợp nhập – xuất – tồn dây theo mã và theo loại mạ.
- Đ2: lãi gộp theo đơn / khách / sale; xuất Excel mọi báo cáo [tái dùng xuất Excel].
