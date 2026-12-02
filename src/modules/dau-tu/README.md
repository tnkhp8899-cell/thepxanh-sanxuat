# dau-tu
Quản lý đầu tư: khoản đầu tư gắn hạng mục, số liệu tháng, hiệu quả (khấu hao, ROI, hoàn vốn, màu). API /sx/dau-tu*, /sx/dau-tu-tong-hop.
Dữ liệu thật; quyền + hạng mục do máy chủ lọc (server/quyen.js, server/pham-vi.js).
Sổ tài sản & khấu hao (TaiSan.tsx): `GET /sx/tai-san?thang`, thanh lý `POST /sx/dau-tu/<id>/thanh-ly {ngay, gia}` / `{huy:true}`; khấu hao đến hết tháng thanh lý, lãi/lỗ thanh lý vào Thu nhập khác KQKD. Tiền bán: phiếu thu "Thu bán / thanh lý tài sản".
