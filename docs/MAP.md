# Bản đồ mã nguồn — lõi Quản lý sản xuất (dự án: xem project.config.json)

Đọc sau `docs/TIEN-DO.md`. Không đọc `node_modules/ dist/ ban-build-*/ docs/screens/ server-node/data/` (đã chặn trong `.cursorignore`/`.aiignore`). Mỗi module có `README.md` 3–5 dòng — đọc README trước, chỉ mở code khi cần.

## Cây thư mục
```
project.config.json # MỌI thông tin riêng dự án: tên, slug, base path, cổng, khoá lưu trữ, muối mật khẩu, triển khai, ngành bật
brand/              # logo gốc + make_icons.py (sinh public/*.png)
src/project.ts      # PROJECT (từ config, qua vite define) + sk() khoá localStorage
src/areas/          # mục lớn: index.ts (AREAS, nganh), san-xuat.ts (ô con theo luồng), Hub.tsx
src/core/           # auth, store, api, perm, sx-api (gắn ?nganh=)
src/modules/<ten>/  # trang: index.tsx (+README). _shared/crud.tsx = bộ CRUD dữ liệu thật
shared/sx-logic.js  # công thức nghiệp vụ dùng chung máy chủ + giao diện (+ .d.ts)
shared/nganh/       # GÓI NGÀNH: ro-da.js, index.js (NGANH, MAC_DINH)
server/api.js       # đăng nhập, phiên, người dùng; chuyển /sx → server/sx.js
server/sx.js        # API /api/sx/* (bảng T danh sách trắng + nghiệp vụ riêng)
server/migrations/  # 0001 nền · 0002 SX · 0003 seed admin (hash, riêng dự án) · 0004 đầu vào/thu chi/nganh_id
server/migrations-nhap/ # bản nháp CHƯA áp (0005 nhân sự — đợt 2)
server-node/        # chạy api.js trên VPS bằng SQLite
scripts/            # api-local, api-smoke, test-logic, check-smoke, seed-admin, deploy-vps.sh, vps-migrate, tao-du-an-moi, screens
```

## Luồng đầu vào → đầu ra (đã nối)
```
NCC ──phiếu nhập dây (ncc_id, đơn giá)──► KHO DÂY (tồn + giá BQ theo mã) ──► công nợ NCC (+)
                                              │ báo sản lượng ở công đoạn tru_kho: tự xuất dây theo định mức (BOM)
Khách GC ──nhận dây──► SỔ GIA CÔNG ◄──────────┤ (lệnh gia công trừ sổ khách, không trừ kho)
ĐƠN HÀNG (khách, sale cố định, dòng giá) ──► LỆNH SX ──► BÁO SẢN LƯỢNG ──► KHO THÀNH PHẨM (phiếu NTP tự sinh)
                                                                  │ lệnh tự chuyển "đang SX"
KHO TP ──phiếu xuất theo đơn (lấy khách + đơn giá)──► công nợ KHÁCH (+) ──► CSV hoá đơn
THU CHI: phiếu thu "thu-khach" ─► công nợ khách (−) · phiếu chi "chi-ncc" ─► công nợ NCC (−) · sổ quỹ nhiều quỹ
GIÁ VỐN: định mức hằng ngày (dây BQ + lương/điện đ/kg) → cuối tháng nhập thực tế → chênh lệch phân bổ theo kg
```
Công nợ **không lưu**, tính từ sổ (`congNoDong` trong sx.js). Đợt sau: lương chốt → phiếu chi lương; ứng tiền → phiếu chi ứng; chi phí → KQKD.

## Module (FE · API chính)
| Nhóm | Module | API |
|---|---|---|
| Đầu vào | `ncc/` | `/sx/ncc`, `/sx/cong-no?loai=ncc` |
| Đầu vào | `kho-day/` | `/sx/ma-day`, `POST /sx/kho-day`, `/sx/ton-day[?gop=loai-ma]` |
| Đầu vào | `gia-cong/` | `/sx/gc-so`, `/sx/so-gc?khach=` |
| Sản xuất | `cong-doan/` | `/sx/quy-cach`, `/sx/dinh-muc`, `/sx/cong-doan` (tru_kho), `/sx/san-pham` |
| Sản xuất | `lenh-sx/` | `/sx/lenh`, `POST /sx/san-luong`, `/sx/tien-do` |
| Sản xuất | `chat-luong/` `may-moc/` | `/sx/qc`, `/sx/may` |
| Đầu ra | `thanh-pham/` | `/sx/kho-tp`, `/sx/ton-tp`, `/sx/xuat-hoa-don` |
| Đầu ra | `don-hang/` | `/sx/don-hang`, `/sx/don-hang-dong`, `/sx/khach`, `/sx/cong-no?loai=khach` |
| Tài chính | `thu-chi/` | `/sx/quy`, `POST /sx/thu-chi`, `/sx/so-quy?tu&den` |
| Tài chính | `bao-cao/` (khung) | `/sx/chenh-lech`, `/sx/chi-phi-thang` |
| Nhân sự | `nhan-cong/` `cong-nhan/` (khung) | đợt 2 |
| Khác | `in-phieu/` (`/in/sx/<loai>/<id>`), `cai-dat/`, `tong-quan/` (khung) | |

## Lõi sản xuất & gói ngành
- Lõi không gắn chữ "rọ đá". Bảng nghiệp vụ có `nganh_id` (mặc định `ro-da`); máy khách gửi `?nganh=` (lấy từ `area.nganh`), máy chủ kiểm có trong `shared/nganh` (sai → 400) rồi lọc/gắn theo ngành.
- `sx_ma_day` = bảng **vật tư chung** (mã + `thuoc_tinh` JSON + giá BQ); `sx_quy_cach.thuoc_tinh` = thuộc tính động.
- Gói ngành (`shared/nganh/<id>.js`): `ten`, `vatTu.thuocTinh`, `quyCach`, `vaiTroTieuHao`, `gopTonTheo`, `kiemTraSanPham(out)`, `kiemTraVatTu(out)`; mở rộng: mẫu in, nhãn, quy tắc mã.
- **Thêm ngành / mục lớn mới:** (1) tạo `shared/nganh/<id>.js` theo khung ro-da, đăng ký ở `index.js`; (2) thêm phần tử `AREAS` trong `src/areas/index.ts` với `nganh: '<id>'` + file `src/areas/<id>.ts` liệt kê ô con (dùng lại các module lõi); (3) `enabled: true` khi muốn hiện. Không đổi tên bảng.

## Mục lớn & menu
Menu: Tổng quan + mục lớn sản xuất (tên từ `project.config.json › khuSanXuat`). Nhập khẩu, Sale bán hàng đã khai báo `enabled: false`. Cài đặt ở menu tài khoản. Ô con sắp theo luồng: 1. Đầu vào · 2. Sản xuất · 3. Đầu ra · 4. Tài chính · 5. Nhân sự & nguồn lực.

## Nơi sửa khi…
- **Trang mới dữ liệu thật:** dùng `CrudTab`/`FormSheet`/`useSx` trong `_shared/crud.tsx`; thêm ô ở `src/areas/san-xuat.ts`, route ở `OwnerApp.tsx`, README 3–5 dòng.
- **API/bảng mới:** khoá trong `T` (`server/sx.js`) + migration `server/migrations/000N_*.sql` (áp 1 lần, bảng `_migrations`). Nghiệp vụ riêng: nhánh `if (m === … && name === …)` trước phần chung.
- **Công thức:** `shared/sx-logic.js` (+ kiểm thử `scripts/test-logic.mjs`). **Quyền:** `src/core/perm.ts` + nhóm vai trò đầu `server/sx.js`.
- **Thông tin dự án / thương hiệu:** chỉ `project.config.json` + `brand/` (`python3 brand/make_icons.py`).
- **Dự án mới:** `docs/CLONE-DU-AN.md`.

## Bảo mật đăng nhập
Máy khách PBKDF2-SHA256 100k vòng (muối `muoiMatKhau` + SĐT — **không đổi** khi đã có người dùng) → máy chủ PBKDF2 thêm 100k vòng (`pbkdf2$vòng$muối$băm`). Hash cũ 5k vòng vẫn đăng nhập được và **tự nâng lên 100k** khi đăng nhập đúng. Sai 6 lần/15 phút → 429. Vai trò công nhân (`driver`) bị chặn khỏi `/api/sx/*` quản trị (403).

## Cổng & lệnh
Dev: API `cong.apiDev` (3820), Vite `cong.vite` (5190). VPS: API `cong.apiVps` (3821).
`npm run api:local` · `npm run dev` · **`npm run check`** (tsc + test-logic + api-smoke nếu có `SMOKE_PASSWORD` & API chạy + build + assert-clean) · `bash scripts/deploy-vps.sh`.
