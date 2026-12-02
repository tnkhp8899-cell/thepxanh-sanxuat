# Quy ước làm việc trên app Thép Xanh – Quản lý sản xuất

1. **Đọc lần lượt** `docs/TIEN-DO.md` (tiến độ, quyết định, deploy) rồi `docs/MAP.md` (cấu trúc mã) trước khi sửa hay thêm chức năng. Không đọc, không grep trong `node_modules/`, `dist/`, `ban-build-thepxanh/`, `server-node/data/`.
2. **Không sửa** `/workspace/fleetpro`. Không tạo D1/R2/Worker của app xe. Deploy lên VPS **chỉ khi anh Phong yêu cầu**, bằng `bash scripts/deploy-vps.sh` (hoặc `/workspace/vps-deploy-thepxanh/deploy.sh` trên box) — không đụng dữ liệu. Không chứa mật khẩu/khóa trong script hay commit.
3. **Lệnh:** `npm run api:local` rồi `npm run dev`. Kiểm tra: `npm run typecheck`, `npm run build` (luôn `VITE_DEMO=0`, API cùng gốc `/thepxanh/api`), `SMOKE_PASSWORD='…' node scripts/api-smoke.mjs` (16 bước phải đạt). Sau build, cập nhật `ban-build-thepxanh/` (thư mục `dist/` có thể mất khi máy được thay).
4. **Sau mỗi bước:** cập nhật `docs/TIEN-DO.md`, `git commit`, rồi push `git -c credential.helper='!gh auth git-credential' push` (nhánh `master`, remote `origin`). Trước push: kiểm không có `.env`, `*.sqlite`, mật khẩu thô, khóa riêng. Repo: https://github.com/tnkhp8899-cell/thepxanh-sanxuat
5. **Thêm module (ô con):** chép `src/modules/_khuon/` → `src/modules/<ten>/`, thêm vào `src/areas/<khu-vực>.ts` (không thêm mục lớn trên menu), gắn route trong `OwnerApp.tsx`, khai báo bảng trong `server/sx.js` + migration. **Thêm mục lớn:** `src/areas/index.ts` — xem MAP.md.
6. **Năm quy tắc nghiệp vụ (tóm tắt):**
   - Sale của đơn **cố định lúc lập** (lấy sale đang phụ trách khách); đổi sale khách không đổi đơn cũ; chỉ giám đốc/kế toán sửa sale đơn, có nhật ký.
   - Kho dây theo **từng mã dây** (đường kính + loại mạ), giá bình quân di động theo mã; báo cáo gộp theo loại mạ. Báo sản lượng **tự tách** dây lưới/viền/buộc/khung theo định mức — trưởng ca không chọn dây.
   - Dây gia công **sổ riêng từng khách** (nhận / đã dùng / còn lại), cảnh báo thiếu/vượt; **không** tính vào giá trị kho công ty.
   - Lưới hàn: mã `LH-<đk>-<ô>-<mạ>` (vd `LH-4.0-100x100-ĐP`), nhóm “Lưới hàn”, ĐVT kg, bắt buộc gắn quy cách; chỉ tạo mã quy cách thực bán.
   - Giá vốn hằng ngày theo định mức; **lương + điện nhập cuối tháng** rồi tính chênh lệch, phân bổ theo kg thành phẩm.
7. **Bảo mật:** không bí mật / mật khẩu thô ở frontend, README, báo cáo. Mật khẩu chỉ lưu hash (PBKDF2 hai lớp). Chỉ biến `VITE_*` được ra trình duyệt. tenant_id lấy từ phiên, prepared statement, danh sách trắng cột, giới hạn đăng nhập sai, CORS chỉ vkwebapp.com. Header: HSTS, CSP, X-Frame-Options, nosniff; chặn `.env`/`.git`/`*.map`. Trang cho khách (in phiếu, nếu công khai) không ghi tên công nghệ. Không tự đặt tên, SĐT, giá trị hợp đồng, thông tin pháp lý công ty ngoài cái đã có.
8. Giao diện đang **dữ liệu mẫu** thì phải ghi rõ trên trang. Nối API thật thì gọi `api.ts` của module, không nhân đôi quy tắc đã có trong `shared/sx-logic.js`.
