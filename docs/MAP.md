# Bản đồ mã nguồn — lõi Quản lý sản xuất (dự án: xem project.config.json)

Đọc sau `docs/TIEN-DO.md`. Không đọc `node_modules/ dist/ ban-build-*/ docs/screens/ server-node/data/` (đã chặn trong `.cursorignore`/`.aiignore`). Mỗi module có `README.md` 3–5 dòng — đọc README trước, chỉ mở code khi cần.

## Cây thư mục
```
project.config.json # MỌI thông tin riêng dự án: tên, slug, base path, cổng, khoá lưu trữ, muối mật khẩu, triển khai, ngành bật
brand/              # logo gốc + make_icons.py (sinh public/*.png)
src/project.ts      # PROJECT (từ config, qua vite define) + sk() khoá localStorage
src/areas/          # mục lớn: index.ts (AREAS: tang chung|mang, nganh), san-xuat.ts, nhan-su.ts, tai-chinh.ts
src/apps/owner/     # OwnerApp.tsx (bảng PAGES: /owner/<k> → modules/<k>), SideNav.tsx (menu accordion)
src/core/           # auth, store, api, perm, sx-api (gắn ?nganh=)
src/modules/<ten>/  # trang: index.tsx (+README). _shared/crud.tsx = bộ CRUD dữ liệu thật
shared/sx-logic.js  # công thức nghiệp vụ dùng chung máy chủ + giao diện (+ .d.ts)
shared/nganh/       # GÓI NGÀNH: ro-da.js, nhap-khau.js (khung), index.js (NGANH, MAC_DINH)
server/api.js       # đăng nhập, phiên, người dùng; chuyển /sx → server/sx.js
server/sx.js        # API /api/sx/* (bảng T danh sách trắng + nghiệp vụ riêng)
server/nhan-su.js   # bảng tầng chung nhân sự (T_NS), cau-hinh, luong-tam-tinh, nhat-ky, app nhân viên /sx/toi/*
server/kho.js · thu-chi.js · db.js · audit.js  # kho dây + báo SL (công thức Excel) · thu chi/công nợ · tiện ích SQL · nhật ký
server/migrations/  # 0001 nền · 0002 SX · 0003 seed admin · 0004 đầu vào/thu chi · 0005 nhân sự · 0006 nhật ký+duyệt · 0007 danh mục Excel (sinh bởi scripts/excel-danh-muc.py)
docs/PHAN-TICH-EXCEL.md # phân tích Excel xưởng (file gốc docs/excel-goc/ không lên git)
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
GIÁ VỐN (Excel QT04–QT09): kg TP = SL × kg/SP · dây tiêu hao = kg TP × (1+hao hụt), dây cùng LOẠI MẠ với SP · + ĐM CP đ/kg theo NHÓM SP
          cuối tháng: lương+điện thực tế − ĐM → dòng chênh lệch trong lãi lỗ tháng
NHÂN SỰ: giao việc ─► app /nv (vào ca GPS, báo SL theo việc → cùng baoSanLuong) ─► chấm công + sản lượng theo người ─► lương tạm tính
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
| Đầu ra | `don-hang/` | `/sx/don-hang`, `/sx/don-hang-dong` |
| Tài chính | `thu-chi/` | `/sx/quy`, `POST /sx/thu-chi`, `/sx/so-quy?tu&den` |
| Tài chính | `bao-cao/` (khung) | `/sx/chenh-lech`, `/sx/chi-phi-thang` |
| Chung · nhân sự | `nhan-vien/` `giao-viec/` `cham-cong/` `cai-dat-ns/` | `/sx/nhan-vien`, `/sx/giao-viec`, `/sx/cham-cong`, `/sx/ca`, `/sx/xuong`, `/sx/don-gia-sl`, `/sx/cau-hinh`, `/sx/luong-tam-tinh` |
| Chung · đối tác | `khach-hang/` `danh-muc-hang/` `tham-so/` | `/sx/khach`, `/sx/cong-no?loai=khach`, `/sx/san-pham?nganh=tat-ca`, `/sx/dinh-muc-cp`, `/sx/cau-hinh` (tham-so, hoa-don) |
| App nhân viên | `app-nv/` (route `/nv`) | `/sx/toi/hom-nay`, `toi/cham-cong`, `toi/giao-viec`, `toi/san-luong`, `toi/luong`, `toi/ung`, `toi/lenh` |
| Khác | `in-phieu/` (`/in/sx/<loai>/<id>`), `cai-dat/`, `tong-quan/` (khung) | |

## Lõi sản xuất & gói ngành
- Lõi không gắn chữ "rọ đá". Bảng nghiệp vụ có `nganh_id` (mặc định `ro-da`); máy khách gửi `?nganh=` (lấy từ `area.nganh`), máy chủ kiểm có trong `shared/nganh` (sai → 400) rồi lọc/gắn theo ngành.
- `sx_ma_day` = bảng **vật tư chung** (mã + `thuoc_tinh` JSON + giá BQ); `sx_quy_cach.thuoc_tinh` = thuộc tính động.
- Gói ngành (`shared/nganh/<id>.js`): `ten`, `vatTu.thuocTinh`, `quyCach`, `vaiTroTieuHao`, `gopTonTheo`, `kiemTraSanPham(out)`, `kiemTraVatTu(out)`; mở rộng: mẫu in, nhãn, quy tắc mã.
- **Thêm ngành / mục lớn mới:** (1) tạo `shared/nganh/<id>.js` theo khung ro-da, đăng ký ở `index.js`; (2) thêm phần tử `AREAS` trong `src/areas/index.ts` với `nganh: '<id>'` + file `src/areas/<id>.ts` liệt kê ô con (dùng lại các module lõi); (3) `enabled: true` khi muốn hiện. Không đổi tên bảng.

## Mục lớn & menu
Menu accordion: Tổng quan · TẦNG MẢNG (Sản Xuất Rọ Đá; Nhập khẩu, Sale `enabled: false`) · TOÀN CÔNG TY (Nhân sự; Đối tác & tài chính). Trạng thái mở lưu `sk('nav-open')`. Cài đặt hệ thống ở menu tài khoản.
Chuẩn bị đợt giám sát: `sx_nhat_ky` (chỉ ghi thêm, `nhatKy()` trong audit.js gọi sau mỗi ghi), `sx_duyet` + cột `duyet` (chưa có luồng). Thêm luồng duyệt: chặn ghi khi vượt ngưỡng → tạo `sx_duyet`, duyệt xong mới ghi sổ.

## Nơi sửa khi…
- **Trang mới dữ liệu thật:** dùng `CrudTab`/`FormSheet`/`useSx` trong `_shared/crud.tsx`; thêm ô ở `src/areas/san-xuat.ts`, route ở `OwnerApp.tsx`, README 3–5 dòng.
- **API/bảng mới:** khoá trong `T` (`server/sx.js`) + migration `server/migrations/000N_*.sql` (áp 1 lần, bảng `_migrations`). Nghiệp vụ riêng: nhánh `if (m === … && name === …)` trước phần chung.
- **Công thức:** `shared/sx-logic.js` (+ kiểm thử `scripts/test-logic.mjs`). **Quyền:** `src/core/perm.ts` + nhóm vai trò đầu `server/sx.js`.
- **Thông tin dự án / thương hiệu:** chỉ `project.config.json` + `brand/` (`python3 brand/make_icons.py`).
- **Dự án mới:** `docs/CLONE-DU-AN.md`.

## Bảo mật đăng nhập
Máy khách PBKDF2-SHA256 100k vòng (muối `muoiMatKhau` + SĐT — **không đổi** khi đã có người dùng) → máy chủ PBKDF2 thêm 100k vòng (`pbkdf2$vòng$muối$băm`). Hash cũ 5k vòng vẫn đăng nhập được và **tự nâng lên 100k** khi đăng nhập đúng. Sai 6 lần/15 phút → 429. Vai trò công nhân (`driver`) chỉ dùng `/api/sx/toi/*` (dữ liệu của chính mình, tìm hồ sơ theo `user_id` hoặc SĐT); mọi nhánh khác 403.

## Cổng & lệnh
Dev: API `cong.apiDev` (3820), Vite `cong.vite` (5190). VPS: API `cong.apiVps` (3821).
`npm run api:local` · `npm run dev` · **`npm run check`** (tsc + test-logic + api-smoke nếu có `SMOKE_PASSWORD` & API chạy + build + assert-clean) · deploy: push Gitea → `ssh vps vk-deploy thepxanh [--dry-run]` (dự phòng `bash scripts/deploy-vps.sh`).
