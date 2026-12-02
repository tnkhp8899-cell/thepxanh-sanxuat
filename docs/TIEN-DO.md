# Tiến độ – Thép Xanh Quản lý sản xuất

Cập nhật mỗi bước làm việc. **Không ghi mật khẩu, token, khóa hay nội dung `.env`.**

## Link

- App live: https://vkwebapp.com/thepxanh/
- Repo (private): https://github.com/tnkhp8899-cell/thepxanh-sanxuat — nhánh `master`

## Giai đoạn hiện tại

Khung app quản lý sản xuất rọ đá trên VPS. Bước menu 2 mục lớn + logo Thép Xanh **đã deploy** (2/12/2026 23:36, giờ Việt Nam / Asia/Saigon). Việc tiếp theo: app nhân viên, chấm công, lương, nối API thật (chưa bắt đầu trong bước này).

## Đã xong

- Khung từ app xe (đổi thương hiệu, bỏ module xe khỏi menu), module sản xuất rọ đá, API `/thepxanh/api/sx/*`, tài khoản quản trị seed dạng hash.
- Dọn mã xe thừa, chuẩn hóa `src/modules/<ten>/`, tắt nút «Xem bản demo» trên bản build (`VITE_DEMO=0`).
- Menu chính chỉ **Tổng quan** và **Sản Xuất Rọ Đá** (hub lưới ô lớn, vào từng phần có tab/menu con; tốt trên điện thoại). Cài đặt/CMS ở menu tài khoản góc phải. URL cũ (`/owner/don-hang`, `/owner/lenh-sx`…) vẫn chạy.
- Cấu trúc **mục lớn** (khu vực): `src/areas/index.ts`. Nhập khẩu và Sale bán hàng đã khai báo, `enabled: false` (chưa hiện menu). Cách thêm: `docs/MAP.md`.
- Logo Thép Xanh (từ `brand-src/thepxanh-mark-full.png`) ở sidebar, trang đăng nhập, favicon, icon PWA 192/512/maskable/apple-touch, manifest. Sinh lại: `python3 brand-src/make_icons.py`.
- `tsc` + `npm run build` + 16 bước `api-smoke` đạt. Ảnh: `docs/screens/02-tong-quan.png`, `docs/screens/11-san-xuat-hub.png` (thêm bản điện thoại `12-san-xuat-hub-dien-thoai.png`).
- Tài liệu cổng: máy dev **3820**, VPS **3821**.
- Deploy 2/12/2026 23:36 (Asia/Saigon): `https://vkwebapp.com/thepxanh/` trả **HTTP 200**; icon/favicon/manifest/API health 200. Dịch vụ `thepxanh-sx` active. Commit `1313c44` đã push lên `origin/master`. Không đụng dữ liệu.

## Đang làm

- Không có hạng mục dở (bước menu + logo đã xong). Sẵn sàng nhận việc tiếp theo (app nhân viên / chấm công / lương).

## Việc tiếp theo

Anh Phong đã giao, làm **sau khi deploy bước menu + logo xong**:

- Tự động hóa và kiểm soát quy trình SX rọ đá; giao công đoạn/lệnh cho người làm.
- App nhân viên riêng: đăng nhập SĐT, việc được giao hôm nay, báo sản lượng/kg cân, vào ca/tan ca, xem công/lương tạm tính, gửi yêu cầu ứng tiền (quản lý duyệt).
- Chấm công, quản lý lương, ứng tiền — tái dùng từ `/workspace/fleetpro` (**chỉ đọc**): chấm công (GPS/ca), lương, ứng tiền, app người dùng/nhân viên, phân quyền; bỏ cái không dùng.
- Tất cả nằm trong mục lớn Sản Xuất Rọ Đá (nhân sự/lương có thể là mục con).
- Lương có thể theo công + theo sản lượng; cuối tháng khớp quy tắc chênh lệch lương.
- Nối trang lệnh SX / kho dây / sản lượng vào API thật. Giữ khuôn module và MAP.md.
- Test, build, deploy, chụp ảnh app nhân viên.

Việc còn treo từ trước: phân tích 2 file Excel quy trình (chưa có file trên máy); mẫu in/hóa đơn; logo đã thay.

## Quyết định của anh Phong

- Đường dẫn demo/live: `vkwebapp.com/thepxanh`.
- Menu chỉ 2 mục lớn: Tổng quan, Sản Xuất Rọ Đá; sau này thêm ngang hàng **Nhập khẩu** và **Sale bán hàng** (chưa hiện).
- Mọi thứ liên quan rọ đá nằm trong Sản Xuất Rọ Đá để kiểm soát.
- Cài đặt/quản trị ở menu tài khoản, không phải mục lớn trên sidebar.
- Thay logo xe bằng logo Thép Xanh từ `brand-src/`.
- Máy chủ VPS, API cổng **3821**; deploy bằng script, không đụng dữ liệu.
- Tài khoản CMS `admin` đã seed (mật khẩu không ghi ở đây).
- Cập nhật `docs/TIEN-DO.md` và `git commit` sau mỗi bước; đã có remote, **sau mỗi commit thì push**. Chưa tự cấu hình remote khác.
- Không sửa `/workspace/fleetpro`.

## Cách làm tiếp (máy mới / clone)

```bash
git clone https://github.com/tnkhp8899-cell/thepxanh-sanxuat.git
cd thepxanh-sanxuat
npm install
```

Đọc lần lượt: `AGENTS.md` → `docs/TIEN-DO.md` → `docs/MAP.md`.

```bash
npm run api:local          # API 127.0.0.1:3820, tiền tố /thepxanh
npm run dev                # http://localhost:5173/thepxanh/
npm run typecheck
npm run build              # VITE_DEMO=0 → dist/
SMOKE_PASSWORD='…' node scripts/api-smoke.mjs   # 16 bước; mật khẩu không commit
```

Sau build, sao `dist/` sang `ban-build-thepxanh/` (thư mục `dist/` có thể mất khi máy được thay).

**Deploy** (khi anh Phong yêu cầu, không đụng dữ liệu):

```bash
bash scripts/deploy-vps.sh              # mặc định dist/
# hoặc: bash scripts/deploy-vps.sh ban-build-thepxanh/
```

Cần SSH host `vps` trên máy chạy lệnh (cấu hình ngoài repo). Script trong repo (`scripts/deploy-vps.sh` + `scripts/vps-migrate.mjs`) **không chứa** khóa/mật khẩu. Bản vận hành trên box vẫn là `/workspace/vps-deploy-thepxanh/deploy.sh` (cùng việc).

Trước mỗi `git push`: kiểm không có `.env`, `*.sqlite`, mật khẩu thô, khóa riêng. Push:

```bash
git -c credential.helper='!gh auth git-credential' push
```
