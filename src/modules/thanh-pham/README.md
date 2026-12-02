# thanh-pham — Thành phẩm & giao hàng
Tồn (GET /sx/ton-tp), phiếu nhập/xuất (/sx/kho-tp). Xuất có don_id → lấy khách + đơn giá → công nợ khách. In: /in/xuat-kho/<id>. CSV hoá đơn: /sx/xuat-hoa-don.
Nhập tay hàng mua về bán lại: chọn NCC + giá mua (`ncc_id`, `gia_von`) → cộng nợ NCC + làm giá vốn khi bán. Chọn sản phẩm từ danh mục chung (mọi hạng mục). Cũng mở ở Sale › Nhập hàng mua & xuất giao (`/owner/sale-kho`).
Giao hàng (GiaoHang.tsx): xe `/sx/xe`, chuyến `/sx/chuyen-giao` (số CG…, lấy đơn/khách/kg từ phiếu xuất, xăng dầu tự tính = km × định mức × giá dầu Tham số), chi phí theo đơn `GET /sx/chi-phi-giao?tu&den`. Không cộng vào KQKD (tiền trả thật lập phiếu chi CP bán hàng).
