# Thép Xanh – Quản lý sản xuất (khung đầu tiên)

App quản lý sản xuất rọ đá / lưới thép / lưới hàn. Dựng từ khung app quản lý xe (giữ giao diện, đăng nhập, phân quyền, trang quản trị),
bỏ các module xe khỏi menu, thay bằng module sản xuất. Stack: React 19 + TypeScript + Vite 8 + Tailwind 4 (PWA); máy chủ: mã Worker
`server/api.js` + `server/sx.js`, chạy được trên Cloudflare Worker + D1 hoặc trên VPS bằng `server-node/` (SQLite).

> Mọi số liệu trên giao diện hiện là **DỮ LIỆU MẪU** (có băng ghi rõ trên từng trang). Đăng nhập + API sản xuất ở máy chủ là thật.

## Dành cho người code tiếp (repo công khai)
**Cài đặt & chạy local** (Node ≥ 24):
```bash
git clone https://github.com/tnkhp8899-cell/thepxanh-sanxuat.git && cd thepxanh-sanxuat
npm ci
npm run api:local     # API 127.0.0.1:3820, tự áp server/migrations/*.sql vào server-node/data/db.sqlite (ngoài git)
npm run dev           # http://127.0.0.1:5190/thepxanh/ (proxy /thepxanh/api → API cục bộ)
SEED_PASSWORD='<mật khẩu của bạn>' node scripts/seed-admin.mjs   # tạo tài khoản admin trên máy mình (chỉ lưu băm)
SMOKE_PASSWORD='<như trên>' npm run check                        # tsc + kiểm thử logic + smoke API + build + assert-clean
```
**Cấu trúc thư mục**
- `src/areas/` menu: `index.ts` (mục lớn), `excel.ts` (7 nhóm theo file Excel nghiệp vụ: Điều hướng & tham số · Danh mục · Nhập liệu hằng ngày · Kinh doanh & SX · Kho · Công nợ · Báo cáo & phân tích).
- `src/modules/<ten>/` trang (mỗi thư mục có README). `src/modules/_shared/` CRUD, bảng, `excel.tsx` (ô trống «—», tiền làm tròn nghìn + đ, dải nhóm màu).
- `shared/` công thức thuần dùng chung máy chủ + giao diện (`so-excel.js` = công thức theo từng sheet Excel, có kiểm thử).
- `server/` API `/api/sx/*` (`sx.js` bảng + định tuyến; `so-excel.js`, `bao-cao-excel.js` phần nối file Excel), `server/migrations/` (chỉ thêm, đánh số liên tiếp), `server-node/` chạy trên VPS bằng SQLite.
- `scripts/` kiểm thử (`test-logic.mjs`, `api-smoke*.mjs`), ảnh E2E (`screens-ui-v2.mjs`). `docs/` tiến độ, bản đồ mã, đặc tả Excel, ảnh màn hình.

**Quy tắc**
- KHÔNG commit `.env`, `*.sqlite`, `server-node/data/`, mật khẩu, token, khoá; KHÔNG commit file Excel gốc hay dữ liệu thật (tên khách, NCC, SĐT, MST, giá, công nợ, thu chi, khoản vay) — dữ liệu thật chỉ nhập vào máy chủ qua giao diện/script chạy riêng. Kiểm thử chỉ dùng số mẫu ghi rõ «MẪU KIỂM THỬ».
- Trước push: `gitleaks protect --staged` + `npm run check`. Làm trên nhánh riêng, merge vào `master` kiểu fast-forward, không force-push, không viết lại lịch sử. Quy ước đầy đủ: `AGENTS.md`.
- Công thức theo file Excel nghiệp vụ là chuẩn: không tự bịa định mức, giá, tỷ lệ; ô thiếu dữ liệu hiện «—», không hiện 0.

## Module (menu)
Từ 09/12/2026 menu theo **7 nhóm của file Excel nghiệp vụ v2** (xem `src/areas/excel.ts`), sau đó là các mục chung: Giám sát, Nhân sự, Thuế & hoá đơn, Sale, Nhập khẩu, Hồ sơ pháp lý, Cài đặt chung. Đoạn dưới là mô tả cũ.

Menu chính hai mục lớn: **Tổng quan** và **Sản Xuất Rọ Đá** (hub lưới ô; mọi việc rọ đá nằm trong mục này). Cài đặt/quản trị ở menu tài khoản. Sau này thêm mục lớn ngang hàng (đã khai báo, chưa hiện): Nhập khẩu, Sale bán hàng — cách thêm: `docs/MAP.md`.

Trong Sản Xuất Rọ Đá: Đơn hàng & khách · Lệnh sản xuất · Kế hoạch · Quy cách & định mức · Kho dây & NVL ·
Dây gia công · Thành phẩm · Máy móc & bảo trì · Nhân công & ca · Chất lượng (QC) · Giá vốn & báo cáo.
Mẫu in: phiếu xuất kho kiêm biên bản giao hàng, phiếu nhập kho, phiếu trả hàng gia công (`/in/<loại>/<số>`).
Danh sách chức năng đề xuất + ưu tiên: `docs/DE-XUAT-CHUC-NANG.md`.

## Cấu trúc
- `src/areas/` – mục lớn (khu vực) trên menu: `index.ts` + `src/areas/<ten>.ts`. `src/modules/<ten>/` – ô con: trang, khách API, kiểu. Khuôn: `src/modules/_khuon/`. Bản đồ mã: `docs/MAP.md`, quy ước: `AGENTS.md`.
- `shared/sx-logic.js` – quy tắc nghiệp vụ dùng chung máy chủ + giao diện (BQ di động, tách tiêu hao, sổ gia công, chênh lệch cuối tháng, mã lưới hàn, sale của đơn).
- `server/api.js` – đăng nhập, phiên, người dùng, đồng bộ (từ khung gốc; đăng nhập nhận SĐT **hoặc tên đăng nhập**). `server/sx.js` – API `/api/sx/*`.
- `server/migrations/` – `0001_base.sql` (bảng nền), `0002_sanxuat.sql` (bảng sản xuất), `0003_seed_admin.sql` (tài khoản quản trị, mật khẩu chỉ ở dạng băm).
- `server-node/` – chạy mã Worker trên Node (D1 → SQLite, R2 → thư mục), sao lưu 02:00.
- `scripts/` – `api-local.mjs` (áp migration + chạy API cục bộ), `api-smoke.mjs` (kiểm thử API), `seed-admin.mjs` (sinh lại băm tài khoản quản trị), `screens.mjs` (chụp màn hình), `assert-clean.mjs` (chặn build lộ bí mật / source map).
- `docs/screens/` – ảnh màn hình.

## Chạy trên máy dev
```bash
npm install
npm run api:local          # API ở 127.0.0.1:3820, tiền tố /thepxanh, dữ liệu server-node/data/ (ngoài git)
npm run dev                # http://localhost:5173/thepxanh/  (proxy /thepxanh/api → API cục bộ)
SMOKE_PASSWORD='…' node scripts/api-smoke.mjs   # 16 bước kiểm thử API
```
Tài khoản quản trị: tên đăng nhập `admin` (mật khẩu anh Phong đã cấp; không ghi ở đây). Đổi mật khẩu: Cài đặt › Người dùng,
hoặc `SEED_PASSWORD='…' node scripts/seed-admin.mjs` rồi áp lại migration 0003.

## Build bản demo vkwebapp.com/thepxanh/
```bash
npm run build              # tsc + vite build + assert-clean → dist/ (base /thepxanh/)
```
- `dist/` là bản tĩnh: base, router, PWA scope/start_url, manifest đều dưới `/thepxanh/`; noindex (meta robots + `robots.txt` Disallow + header X-Robots-Tag).
- `dist/.htaccess` (Hostinger/Apache): SPA fallback về `/thepxanh/index.html`, chặn `.env/.git/*.map/package.json…`, header HSTS, CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP.
- Bản build mặc định **tắt** nút “Xem bản demo” (`VITE_DEMO=0` trong `npm run build`). Đăng nhập bằng tài khoản quản trị trên máy chủ. Bật lại nút (chỉ khi dev): `VITE_DEMO=1 npm run dev`.
- API mặc định cùng nguồn `/thepxanh/api`. Nếu API nằm ở máy khác (VPS): `VITE_API=https://<máy-chủ>/thepxanh/api npm run build` (CORS đã cho `vkwebapp.com`).

## Chạy máy chủ trên VPS (server-node)
Yêu cầu Node ≥ 24 (dùng `node:sqlite`). Ví dụ:
```bash
cd server-node
APP_MODE=app WORKER_MODULE=/opt/thepxanh-sx/server/api.js PREFIX=/thepxanh PORT=3821 HOST=127.0.0.1 \
DATA_DIR=/var/lib/thepxanh-sx BACKUP_DIR=/var/backups/thepxanh-sx node server.mjs
```
Lần đầu: áp `server/migrations/*.sql` theo thứ tự vào `$DATA_DIR/db.sqlite` (xem `scripts/api-local.mjs`). Nginx: `location /thepxanh/api/ { proxy_pass http://127.0.0.1:3821; proxy_set_header Host $host; proxy_set_header X-Real-IP $remote_addr; proxy_set_header X-Forwarded-Proto $scheme; }`, phần tĩnh trỏ vào `dist/` với `try_files $uri $uri/ /thepxanh/index.html;` và cùng bộ header bảo mật như `.htaccess`.
Máy dev vẫn dùng cổng **3820** (`npm run api:local`). Trên VPS cổng **3821** vì 3820 đã dùng cho dịch vụ khác. Deploy: `bash /workspace/vps-deploy-thepxanh/deploy.sh`.

## Bảo mật đã áp
Không bí mật ở client (chỉ biến `VITE_API`, `VITE_DEMO`, `VITE_BASE`); không source map; tên file build trung tính; không còn script inline (CSP `script-src 'self'`);
API: tenant lấy từ phiên, prepared statement, danh sách trắng cột, giới hạn đăng nhập sai, CORS chỉ vkwebapp.com; IndexedDB/localStorage dùng khoá riêng (không đụng dữ liệu app xe cùng tên miền).
Không có id D1/R2/KV hay URL máy chủ của app xe trong thư mục này (không có wrangler config; tạo khi anh chốt tài nguyên riêng).

## Việc còn lại
- Phân tích 2 file Excel quy trình (chưa nhận được file trên máy) → khớp lược đồ, định mức, công thức giá vốn (`docs/PHAN-TICH-EXCEL.md`).
- Nối giao diện các trang sản xuất vào API `/api/sx/*` (hiện giao diện dùng dữ liệu mẫu cục bộ; API đã chạy và có kiểm thử).
- Nạp từ Excel; màn hình công nhân; mẫu in hoàn chỉnh theo mẫu công ty; định dạng file xuất hoá đơn theo phần mềm đang dùng.
- Logo Thép Xanh (từ `brand-src/thepxanh-mark-full.png`) dùng cho header, đăng nhập, favicon và icon PWA. Sinh lại: `python3 brand-src/make_icons.py`.

## Cần anh Phong quyết định
1. Máy chủ chạy ở đâu: VPS (server-node, nginx) hay Cloudflare (Worker + D1 + R2 **riêng**, cần tạo mới)?
3. Phần mềm hoá đơn đang dùng (để chốt cột file xuất); cân điện tử có cổng kết nối không (giai đoạn 2).
4. Danh sách quy cách + loại mạ thực bán (để tạo mã lưới hàn) và gửi lại 2 file Excel quy trình.
