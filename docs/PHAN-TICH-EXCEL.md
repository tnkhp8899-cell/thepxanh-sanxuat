# Phân tích Excel xưởng APEC (chú Linh, v7 28/11/2026)

File gốc: `docs/excel-goc/` (KHÔNG lên git). Nạp danh mục: `python3 scripts/excel-danh-muc.py` → `server/migrations/0007_excel_danh_muc.sql`.
Tài liệu không chép số liệu kinh doanh/khách/NCC; chỉ danh mục cấu hình + công thức.

## 1. Hai file
- **QT_SX** (28 sheet, sổ quản trị đang chạy): THAM_SO, DM_SAN_PHAM, QUY_CACH_DM_SAN_PHAM (rọ), QUY_CACH_LUOI_GAI (B40/lưới hàn/gai), DM_DAY,
  DM_KHACH, DM_NCC, DM_THU_CHI · nghiệp vụ NHAP_DAY, SAN_XUAT, MUA_TP, GIA_CONG, BAN_HANG, THU_CHI, CAN_TRU, XUAT_HAO_HUT, PHAN_BO_CP, KE_HOACH
  · báo cáo KHO, CONG_NO, LAI_LO, BC_THU_CHI, BC_KQKD, PT_KQKD, CSKH, PT_NCC, BAO_CAO.
- **Đặc tả** (18 sheet): quy trình, 423 trường, 30 quy tắc QT01–QT30, ví dụ tính VD01–…, 113 cảnh báo, phân quyền, 12 câu hỏi mở.

## 2. Danh mục (đã nạp được)
| Danh mục | Số dòng | Ghi chú |
|---|---|---|
| Mã dây DV_xx_DP/NN/BN, DV_Phi6/8, DV_B40_*, DV_GAI_* | 27 | kg/m theo cỡ; quản lý giá theo **loại mạ** |
| Quy cách rọ/thảm QC01… (dài×rộng×cao, ô, vách, khung) | 39 | mét dây lưới/viền, kg buộc, mét khung, % điều chỉnh |
| Quy cách B40 / **lưới hàn (46)** / gai | 109 | kg/m² · kg/cuộn · m/cuộn (công thức QT06) |
| Định mức dây theo vai trò (lưới/viền/buộc/khung) | 187 | = kg lý thuyết × (1 + % điều chỉnh) — khớp X của Excel |
| Định mức CP SX đ/kg TP | 4 | Rọ/thảm 2.200 (lương + điện gộp); B40/lưới hàn/gai 300 + 100 + tem/dầu 50 |
| Mã sản phẩm TP_xxxx, phế liệu | 138 | nhóm, loại mạ, ĐVT, kg/SP áp dụng, % hao hụt (rọ 2%, nhóm lưới 1%) — **không lấy giá bán/tồn** |
| Máy / tổ | 4 | Máy Rọ 01, 02, Máy B40, Tổ hoàn thiện |
Loại mạ: ĐP mạ điện phân · NN nhúng nóng · BN bọc nhựa (hệ số kg 1,06) · Thép đen (khung). Giá dự phòng 18.657 / 19.866 / 22.470 / 15.700 đ/kg.

## 3. Công thức chính (đã đưa vào app)
- **Kg TP** = SL × kg/SP (kg nhập tay ghi đè > quy cách × hệ số loại mạ; SP bán theo kg = 1). Không cộng hao hụt.
- **Dây tiêu hao** = kg TP × (1 + % hao hụt SP), trừ dây **cùng loại mạ với SP** (quy cách khai dây ĐP, SP NN/BN dùng dây NN/BN cùng cỡ).
- **Giá dây BQ di động** theo loại mạ; tồn ≤ 100 kg hoặc âm → giá mua gần nhất; chưa nhập → giá dự phòng.
- **Giá vốn ĐM** = dây BQ × (1 + hao hụt) + ĐM CP SX của nhóm. Gia công: kg trả × ĐM CP SX (không tính dây khách).
- **Cuối tháng**: chênh lệch = lương + điện thực tế (thu chi nhóm "CP SX – lương & điện") − Σ kg SX × ĐM → **một dòng riêng trong lãi lỗ tháng**, không phân bổ vào tồn kho. Tương tự "CP SX khác − ĐM tem + dầu".
- Lãi lỗ (LAI_LO): DT bán + DT gia công − giá vốn → lãi gộp − chênh lệch lương điện − CP khác − phân bổ trả trước − bán hàng − quản lý − khấu hao − tài chính − khác − hao hụt kiểm kê + thu nhập khác → LNTT; TNDN 20% lũy kế lãi bù lỗ.
- Khấu hao/trả trước: mỗi tháng = (số tiền − giá trị thu hồi) ÷ số tháng (QT20) → dùng cho Quản lý đầu tư.
- Công nợ: hạn = ngày CT + hạn riêng/mặc định (khách 5, NCC 30 ngày); trả dần FIFO; tuổi nợ 1-10/11-30/31-60/61-90/>90.

## 4. Đối chiếu app → đã sửa (03/12)
1. Mã loại mạ sai (ĐP từng ghi "đen") → đổi theo Excel; dữ liệu cũ MK→ĐP, MK-NN→NN, PVC→BN (migration 0007).
2. Kg TP trước đây = tổng dây có hao hụt → nay = SL × kg/SP.
3. ĐM CP SX một dòng chung → nay **theo nhóm SP** + cột tem/dầu; gia công cũng tính ĐM CP.
4. SP mạ NN/BN trừ đúng dây NN/BN; tổng tiêu hao co giãn theo kg/SP × (1 + hao hụt) như Excel.
5. Thêm Tham số chung (THAM_SO), loại mạ (giá dự phòng, hệ số), hoá đơn điện tử (điền sau) trong Cài đặt.
Còn khác: app giữ tồn **theo từng mã dây** (báo cáo gộp theo loại mạ) — Excel gộp loại mạ; PMSX cũ cũng lệch đúng điểm này (câu hỏi mở 3).

## 5. Trả lời câu hỏi mở từ Excel
- **Đơn giá sản lượng cho thợ**: Excel KHÔNG có lương theo người — chỉ ĐM lương + điện 2.200 đ/kg (rọ) / 300 + 100 đ/kg (nhóm lưới) cho giá vốn; lương thật nhập 1 lần cuối tháng qua thu chi. → App giữ đơn giá SL (kg/cái) trong Cài đặt, để trống cho anh điền.
- **Công đoạn trừ kho**: Excel không chia công đoạn; trừ dây **một lần khi ghi thành phẩm** (SAN_XUAT theo ca/máy/SP). → Mặc định: báo tổng (không chọn công đoạn) hoặc công đoạn cuối có "trừ kho".
- **BHXH**: không có trong Excel → để tắt, bật được trong Cài đặt.
- **Giờ ca**: Excel chỉ có Ca 1/2/3 (không giờ) → app mặc định 07:00–17:00, sửa được.
- **Quy cách lưới hàn**: có sẵn 46 quy cách (1,5–… li, ô 25–200) nhưng chưa có mã SP — tạo mã khi bán (LH-<đk>-<ô>-<mạ>).
- **Sale của đơn**: Excel lấy theo khách lúc xem; đặc tả đề xuất cố định lúc bán → app đã cố định.
- Chưa có đáp án: kho dây theo mã hay loại mạ; dây khách gia công tách theo khách; hoá đơn điện tử/cân/ngân hàng; mẫu phiếu in; khoá sổ ai mở.

## 6. Ý tưởng lấy thêm (đợt sau)
SAN_XUAT có số thợ, giờ làm, giờ dừng máy + lý do (Hết dây/Hỏng máy/Mất điện/Chờ lệnh) → năng suất kg/giờ, **OEE**; 113 cảnh báo nhập liệu (âm dây, lệch kg > 2%, ngày tương lai) → đợt giám sát; KE_HOACH/PT_KQKD (so kế hoạch, phân tích lệch do sản lượng/giá bán/giá vốn) → Tổng quan KQKD; CSKH 30/60/90 ngày; PT_NCC so giá NCC.
