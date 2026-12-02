# Tạo dự án mới từ lõi này

Lõi không ghi cứng tên dự án: mọi thứ riêng nằm ở `project.config.json` + `brand/`.

## 1. Tạo thư mục sạch
```bash
node scripts/tao-du-an-moi.mjs --ten "Công ty ABC" --slug abc --nganh ro-da --base /abc/ --cong 3830 \
  [--ten-mien vkwebapp.com] [--khu "Sản Xuất Lưới Thép"] [--dich ../abc-sanxuat] [--khong-seed]
```
Script làm:
- Chép **chỉ file trong git** (tự loại `node_modules`, `dist`, `.env`, sqlite, dữ liệu); bỏ thêm seed admin, ảnh chụp, TIEN-DO, logo gốc của dự án cũ.
- Ghi `project.config.json` mới: slug, base path, cổng (API dev = `--cong`, VPS = +1, Vite = +100), khoá lưu trữ, **muối mật khẩu mới**, tên dịch vụ `<slug>-sx`, thư mục `/opt|/var/lib|/var/backups/<slug>-sx`.
- Ngành chưa có → tạo khung `shared/nganh/<nganh>.js` và đăng ký; đặt làm ngành mặc định.
- Sinh mẫu `deploy/<slug>-sx.service` (systemd), `deploy/nginx-<slug>.conf`, `server-node/env.example`.
- `git init`; nếu chạy trong terminal thì gọi `scripts/seed-admin.mjs` **hỏi mật khẩu quản trị** (không hiện, không ghi ra đâu ngoài hash trong migration 0003).
- Không có mật khẩu, khoá, token nào được chép.

## 2. Sau khi tạo
```bash
cd ../abc-sanxuat && npm install
cp <logo>.png brand/logo-goc.png && python3 brand/make_icons.py   # đổi logo
npm run api:local & npm run check
```
Thêm remote git riêng cho dự án mới; sửa `trienKhai` (ssh, thuMucWeb, chuWeb, urlSong) nếu khác máy chủ.

## 3. Lên VPS (lần đầu)
1. Tạo file env từ `server-node/env.example` ở `trienKhai.fileEnv` (quyền 600, ngoài git).
2. Chép `deploy/<slug>-sx.service` vào `/etc/systemd/system/`, `systemctl enable --now <slug>-sx`.
3. Thêm khối `deploy/nginx-<slug>.conf` vào server nginx, reload.
4. `npm run build && bash scripts/deploy-vps.sh`.

## Lưu ý
- Không đổi `muoiMatKhau` sau khi đã có người dùng (sẽ không đăng nhập được).
- Dữ liệu tách theo `tenant_id` (= **công ty**) và `nganh_id` (= **hạng mục kinh doanh**). Một dự án chạy nhiều công ty (Cài đặt chung › Các công ty) — không cần clone khi chỉ thêm công ty cho cùng chủ; clone khi là chủ khác / máy chủ khác.

## 4. Thêm hạng mục kinh doanh mới (không sửa lõi)
1. Chép `shared/nganh/sale.js` (buôn bán) hoặc `ro-da.js` (sản xuất) → `shared/nganh/<id>.js`; đổi `id`, `ten`, `kieu`, thuộc tính vật tư/quy cách nếu có.
2. Thêm vào `GOI` trong `shared/nganh/index.js`; `npm run check`.
3. Trên app: Cài đặt chung › Hạng mục kinh doanh → bật ở công ty cần, nhập % phân bổ chi phí chung; gán nhân viên vào hạng mục chính.

## 5. Thêm module mới (không sửa lõi)
Khai báo ở 3 registry: `shared/mo-dun.js` (quyền) · `server/mo-dun/index.js` (bảng, API, thẻ tổng quan, dòng KQKD) · `src/modules/registry.ts` (menu + trang); migration mới chỉ thêm bảng/cột. Chi tiết: `docs/MAP.md` › "Thêm module mới". Không thêm module trùng chức năng đã có.
