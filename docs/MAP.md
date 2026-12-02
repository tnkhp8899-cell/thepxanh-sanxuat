# Bản đồ mã nguồn – Thép Xanh Quản lý sản xuất

Đọc file này trước khi sửa. Không đọc `node_modules/`, `dist/`, `ban-build-thepxanh/`.

## Cây thư mục (chỉ phần cần nhớ)
```
src/areas/          # mục lớn (khu vực): index.ts cấu hình, <ten>.ts ô con, Hub.tsx
src/core/           # lõi: auth, store, sync, api, perm, sx-api
src/modules/<ten>/  # mỗi module: index.tsx (trang), api.ts, types.ts
src/modules/_shared/# bits, sample (dữ liệu mẫu), calc, types dùng chung
src/modules/_khuon/ # khuôn chép khi thêm module (ô con trong một khu vực)
src/apps/owner/     # khung layout, menu (đọc từ areas), SettingsPage
src/pages/          # Login, Register, AuthShell
src/ui/             # kit, Hub, DataTable, Card, SyncPill, Notifications
shared/sx-logic.js  # quy tắc nghiệp vụ (máy chủ + giao diện cùng dùng)
server/api.js       # đăng nhập, phiên, người dùng, đồng bộ
server/sx.js        # API /api/sx/* (bảng T, prepared statement)
server/migrations/  # 0001 nền, 0002 sản xuất, 0003 seed admin (hash)
server-node/        # chạy Worker trên VPS (SQLite)
scripts/            # api-local, api-smoke, seed-admin, assert-clean, screens
docs/screens/       # ảnh màn hình
```

## Module (trang FE · API · bảng DB)
| Module | FE | API | Bảng |
|---|---|---|---|
| Tổng quan | `tong-quan/` | đọc `lenh`, `ton-day` | — |
| Hub Sản Xuất Rọ Đá | `areas/Hub.tsx` + `areas/san-xuat.ts` | — | — |
| Đơn hàng & khách | `don-hang/` | `/sx/don-hang`, `/sx/khach` | `sx_don_hang`, `sx_khach` |
| Lệnh SX + sản lượng | `lenh-sx/` | `/sx/lenh`, `POST /sx/san-luong` | `sx_lenh`, `sx_san_luong` |
| Kế hoạch | `ke-hoach/` | `/sx/lenh` | (đợt 1 lấy từ lệnh) |
| Quy cách & định mức | `cong-doan/` | `/sx/cong-doan`, `quy-cach`, `dinh-muc` | `sx_cong_doan`, `sx_quy_cach`, `sx_dinh_muc` |
| Kho dây | `kho-day/` | `/sx/ma-day`, `POST /sx/kho-day`, `/sx/ton-day` | `sx_ma_day`, `sx_kho_day_phieu` |
| Dây gia công | `gia-cong/` | `/sx/gc-so`, `/sx/so-gc` | `sx_gc_so` |
| Thành phẩm | `thanh-pham/` | `/sx/kho-tp`, `/sx/xuat-hoa-don` | `sx_kho_tp_phieu` |
| Máy móc | `may-moc/` | `/sx/may` | `sx_may` |
| Nhân công & ca | `nhan-cong/` | (đợt 1: giao diện mẫu) | — |
| QC | `chat-luong/` | `/sx/qc` | `sx_qc` |
| Giá vốn & báo cáo | `bao-cao/` | `/sx/chenh-lech`, `/sx/chi-phi-thang` | `sx_chi_phi_thang`, `sx_dinh_muc_cp` |
| Cài đặt (CMS) | `cai-dat/` | `/api/users`, `/api/me` | `users`, `tenants`, `sessions` |
| In phiếu | `in-phieu/` | — | lấy phiếu đã có |
| Công nhân | `cong-nhan/` | `POST /sx/san-luong` | — |

Đường API đầy đủ: `/thepxanh/api/sx/<tên>`. Khách gọi qua `src/core/sx-api.ts`. Giao diện bản khung vẫn dùng dữ liệu mẫu (`_shared/sample.ts`); nối máy chủ = gọi `api.ts` của module.

## Luồng dữ liệu chính
1. Đăng nhập (CMS): SĐT hoặc tên đăng nhập + mật khẩu → máy khách PBKDF2 100k vòng → `POST /api/login` → máy chủ băm thêm 5k vòng, cấp phiên Bearer. Sai 6 lần/15 phút/tài khoản (30/IP) → 429.
2. Lập đơn: máy chủ lấy `sale_id` đang phụ trách khách, ghi cố định vào đơn (bỏ sale gửi từ trình duyệt).
3. Báo sản lượng ca: trưởng ca nhập SL + kg cân → `POST /sx/san-luong` → `shared/sx-logic.js` tách tiêu hao theo định mức → phiếu xuất kho dây (giá BQ) hoặc trừ sổ gia công nếu là lệnh gia công.
4. Phiếu nhập dây: `POST /sx/kho-day` → cập nhật tồn + giá bình quân di động của **đúng mã dây**.
5. Cuối tháng: nhập lương + điện thực tế → `GET /sx/chenh-lech?thang=YYYY-MM` phân bổ theo kg thành phẩm.

## Menu / mục lớn (khu vực)
Menu hiện tại chỉ **Tổng quan** và **Sản Xuất Rọ Đá**. Mọi module rọ đá nằm trong mục đó (hub lưới ô lớn, vào rồi có tab/menu con; điện thoại 2 cột). Cài đặt/CMS ở menu tài khoản góc phải, không phải mục lớn. URL cũ (`/owner/don-hang`, `/owner/lenh-sx`…) vẫn chạy; có nút quay lại hub.

Cấu hình một file: `src/areas/index.ts`. Danh sách ô con từng khu vực: `src/areas/<ten>.ts`. Giao diện lưới: `src/areas/Hub.tsx` (dùng chung).

**Thêm mục lớn** (vd. Nhập khẩu, Sale bán hàng — đã khai báo, `enabled: false`, chưa hiện menu):
1. Tạo `src/areas/<ten>.ts` (mảng ô con, có thể để trống lúc đầu).
2. Thêm phần tử vào `AREAS` trong `src/areas/index.ts` (`to`, `label`, `icon`, `modules`, `perm`).
3. Khi muốn hiện trên menu: `enabled: true`. (Không bật sớm thì không hiện, cũng không cần ô «Sắp có».)
4. Thêm `<Route>` trang con (và hub nếu cần) trong `OwnerApp.tsx`. Trang con theo khuôn `src/modules/_khuon/`.

## Nơi sửa khi…
- **Thêm trang (ô con trong một khu vực):** chép `src/modules/_khuon/` → `src/modules/<ten>/`, sửa `index.tsx` / `api.ts` / `types.ts`. Thêm dòng vào `src/areas/<khu-vực>.ts`, gắn `lazy()` + `<Route>` trong `OwnerApp.tsx`. Dùng `Hub` + `DataTable` + `SampleBanner`. Không thêm mục mới lên menu chính.
- **Thêm API:** thêm khoá vào `T` trong `server/sx.js` (tên bảng, cột trắng, quyền ghi). Nếu bảng mới: thêm file `server/migrations/000N_….sql` (chưa chạy Cloudflare). Không viết SQL nối chuỗi từ tên do máy khách gửi.
- **Thêm quy tắc tính:** viết / sửa trong `shared/sx-logic.js` (+ `.d.ts`), dùng lại ở máy chủ và giao diện. Không nhân đôi công thức.
- **Đổi quyền / vai trò:** `src/core/perm.ts` (và quyền ghi `w:` trong `server/sx.js`).
- **Đổi thương hiệu:** chỉ `src/config.ts`.

## Việc đợt 2 — lấy lại từ `/workspace/fleetpro` khi cần
Không giữ mã xe trong repo này. Khi làm: chấm công / lương / phiếu lương → `fleetpro/src/modules/hr/`. Lệnh sửa chữa máy / phụ tùng → `fleetpro/src/modules/inspect/` + `maintenance/`. Không chép nguyên module xe; chỉ lấy phần đã tách và đổi `driverId` → công nhân, `vehicleId` → máy.

## Cổng máy chủ
- Máy dev: `npm run api:local` → `127.0.0.1:3820` (Vite proxy `/thepxanh/api`).
- VPS (`vkwebapp.com/thepxanh`): API `127.0.0.1:3821` (cổng 3820 trên máy chủ đã dùng việc khác). Deploy tĩnh + API: `bash /workspace/vps-deploy-thepxanh/deploy.sh` (mặc định `dist/`, không đụng dữ liệu).

## Lệnh
`npm run dev` (cần `npm run api:local`) · `npm run typecheck` · `npm run build` (tắt demo, base `/thepxanh/`) · `SMOKE_PASSWORD='…' node scripts/api-smoke.mjs` (16 bước).
