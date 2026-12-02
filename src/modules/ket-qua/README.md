# ket-qua
Lãi lỗ tháng của công ty đang chọn: toàn công ty + từng hạng mục, chi phí chung phân bổ, khoá sổ. API /sx/kqkd, /sx/khoa-so.
Hợp nhất mọi công ty: Tổng quan (chủ) — API /cong-ty/hop-nhat.
Tab **Lãi gộp** (LaiGop.tsx, cần quyền xem giá vốn): `GET /sx/lai-gop?tu&den&theo=mat-hang|nhom|hang-muc|nguon` — doanh thu phiếu xuất − giá vốn (`giaVonDv`: SX định mức, lô nhập, giá mua bình quân, giá vốn tham khảo ở danh mục).
