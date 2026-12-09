# Bản đồ mã nguồn — lõi Quản lý sản xuất (dự án: xem project.config.json)

Đọc sau `docs/TIEN-DO.md`. Không đọc `node_modules/ dist/ ban-build-*/ docs/screens/ server-node/data/` (đã chặn trong `.cursorignore`/`.aiignore`). Mỗi module có `README.md` 3–5 dòng — đọc README trước, chỉ mở code khi cần.

## Cây thư mục
```
project.config.json # MỌI thông tin riêng dự án: tên, slug, base path, cổng, khoá lưu trữ, muối mật khẩu, triển khai, ngành bật
brand/              # logo gốc + make_icons.py (sinh public/*.png)
src/project.ts      # PROJECT (từ config, qua vite define) + sk() khoá localStorage
src/areas/          # mục lớn: index.ts (AREAS_GOC + mục tự sinh 'hm-<id>' + module registry), san-xuat/nhan-su/tai-chinh/nhap-khau/he-thong.ts; hien.ts (ẩn/hiện theo quyền + hạng mục bật); Hub.tsx (thẻ chỉ số + nút danh sách gọn)
src/apps/owner/     # OwnerApp.tsx (bảng PAGES: /owner/<k> → modules/<k>), SideNav.tsx (menu accordion)
src/core/           # auth, store (adoptSession), api, quyen.ts (quyền + hạng mục bật), mang.ts (hạng mục đang bật), cong-ty.ts (đổi công ty), sx-api (?nganh=)
src/modules/registry.ts # MODULES_CAM: module cắm thêm (route + trang + mục lớn)
src/modules/<ten>/  # trang: index.tsx (+README). _shared/crud.tsx = bộ CRUD dữ liệu thật
shared/sx-logic.js  # công thức nghiệp vụ dùng chung máy chủ + giao diện (+ .d.ts)
shared/quyen.js · kqkd.js · thong-bao.js · mo-dun.js  # quyền + vai trò mẫu + tyLeMang · lãi lỗ/phân bổ chung/đầu tư/giá vốn lô · thông báo · MUC_THEM (quyền module cắm thêm)
shared/nganh/       # GÓI HẠNG MỤC: ro-da.js, nhap-khau.js, sale.js, index.js (GOI → NGANH, MAC_DINH, hangMucBat)
server/api.js       # đăng nhập, phiên (tenant = công ty đang chọn), người dùng; /cong-ty → cong-ty.js; /sx → sx.js
server/cong-ty.js   # đa công ty: apCongTy (kiểm cong_ty_thanh_vien), chọn/thêm/sửa/ẩn công ty, thành viên, hợp nhất
server/mo-dun/      # registry module máy chủ MO_DUN (bảng, route, thẻ chỉ số, dòng KQKD)
server/sx.js        # API /api/sx/* (bảng T danh sách trắng + nghiệp vụ riêng)
server/nhan-su.js   # bảng tầng chung nhân sự (T_NS), cau-hinh, luong-tam-tinh, nhat-ky, app nhân viên /sx/toi/*
server/kho.js · thu-chi.js · db.js · audit.js  # kho dây + báo SL (công thức Excel) · thu chi/công nợ · tiện ích SQL · nhật ký
server/quyen.js · pham-vi.js  # kiểm quyền mọi nhánh + lọc cột lương/giá vốn + trang phân quyền · lọc theo HẠNG MỤC
server/luong.js · kqkd.js (giaVonDv dùng chung) · nhap-khau.js · gia-cong.js · khoa-so.js · chi-so.js · tai-khoan.js · mat-khau.js
server/trang-so.js · tong-ket.js · lai-gop.js · nv-ho-so.js · dinh-dang.js  # thẻ 3–4 ô đầu trang · tổng kết kỳ · lãi gộp · báo cáo tháng NV (cronBaoCaoThang 07:00) + ảnh + lịch sử NV · định dạng tiền
server/migrations/  # 0001 nền · 0002 SX · 0003 seed admin · 0004 đầu vào/thu chi · 0005 nhân sự · 0006 nhật ký+duyệt · 0007 danh mục Excel · 0008 đợt 3 (vai trò, khoá sổ, nhập khẩu, hạng mục) · 0009 đa công ty · 0010 báo cáo NV, ảnh NV, Sale (nguồn hàng, giá vốn, nhóm hàng, ĐVT)
scripts/vps/        # timer sao lưu CSDL 02:00 giữ 14 bản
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
LƯƠNG: chốt tháng → `sx_bang_luong` (bản chụp) + phiếu chi lương · ứng: duyệt → chi (phiếu chi) → trừ lương tháng trừ
NHẬP KHẨU: lô (ngoại tệ × tỷ giá) + chi phí → giá vốn lô → "về kho" = phiếu nhập TP có giá vốn → giá vốn bán hàng hạng mục NK
KQKD tháng (`server/kqkd.js`): từng hạng mục đang bật + chung; chung × % → "chi phí chung phân bổ"; module cắm thêm góp dòng qua hook `kqkd`. Hợp nhất công ty: `GET /cong-ty/hop-nhat` (chủ)
Công nợ **không lưu**, tính từ sổ (`congNoDong` trong thu-chi.js, lọc theo hạng mục).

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
| Tài chính | `bao-cao/` (TongKet.tsx → PDF `core/pdf.ts`) | `/sx/tong-ket?tu&den`, `/sx/chenh-lech`, `/sx/chi-phi-thang` |
| Tài chính | `ket-qua/` (LaiGop.tsx) `dau-tu/` | `/sx/lai-gop?tu&den&theo=`, `/sx/kqkd?thang`, `/sx/khoa-so`, `/sx/dau-tu`, `/sx/dau-tu-thang`, `/sx/dau-tu-tong-hop` |
| Nhân sự | `luong/` `ung-tien/` | `/sx/luong-tam-tinh`, `/sx/khoan-luong`, `POST /sx/ky-luong/<th>/chot|mo`, `/sx/bang-luong`, `/sx/bao-cao-nv[/<id>]` (BaoCaoNv.tsx), `/sx/ung-tien[/<id>/duyet|tu-choi|chi]` |
| Nhập khẩu | `nk-lo/` | `/sx/nk-lo`, `/sx/nk-dong`, `/sx/nk-chi-phi`, `/sx/nk-gia-von?lo=`, `POST /sx/nk-lo/<id>/ve-kho` |
| Cài đặt chung | `cong-ty/` `phan-quyen/` `mang/` (Hạng mục KD) `doi-mat-khau/` | `/cong-ty[/chon|/hop-nhat|/:id/thanh-vien]`, `/sx/phan-quyen[/vai-tro|/gan]`, `/sx/quyen-cua-toi`, `/sx/cau-hinh` (k=mang: bat, phanBo), `/tai-khoan/nhap|dat-lai|doi-mat-khau` |
| Chỉ số | `ui/ChiSo.tsx` (Tổng quan + hub nhóm, có Sale) · `ui/StatRow.tsx` (đầu mọi trang Hub) | `/sx/chi-so?nhom=`, `/sx/trang-so?trang=`, `/sx/thong-bao` |
| Sale | `areas/sale.ts` (trang dùng lại: trường `page`) | đơn `/owner/sale-don`, kho `/owner/sale-kho`, danh mục `/owner/sale-danh-muc` (dữ liệu nganh=sale) |
| Chung · nhân sự | `nhan-vien/` (ChiTiet.tsx: ảnh, lịch sử `/sx/lich-su-nv`, `/sx/anh`) `giao-viec/` `cham-cong/` `cai-dat-ns/` | `/sx/nhan-vien`, `/sx/giao-viec`, `/sx/cham-cong`, `/sx/ca`, `/sx/xuong`, `/sx/don-gia-sl`, `/sx/cau-hinh`, `/sx/luong-tam-tinh` |
| Chung · khách & hàng | `khach-hang/` `danh-muc-hang/` `tham-so/` | `/sx/khach`, `/sx/cong-no?loai=khach`, `/sx/san-pham?nganh=tat-ca`, `/sx/nhom-hang`, `/sx/dvt`, `/sx/dinh-muc-cp`, `/sx/cau-hinh` (tham-so, hoa-don) |
| App nhân viên | `app-nv/` (route `/nv`) | `/sx/toi/hom-nay`, `toi/cham-cong`, `toi/giao-viec`, `toi/san-luong`, `toi/luong`, `toi/ung`, `toi/lenh`, `toi/bao-cao[?id=]`, `toi/anh` (HoSo.tsx) |
| Khác | `in-phieu/` (`/in/<loai>/<id>`), `cai-dat/` (giao diện, công ty, tài khoản, sao lưu), `tong-quan/` (thẻ chỉ số + HopNhat.tsx), `ui/CongTyChon.tsx` (chọn công ty trên header) | |

## Lõi sản xuất & gói ngành
- Lõi không gắn chữ "rọ đá". Bảng nghiệp vụ có `nganh_id` (mặc định `ro-da`); máy khách gửi `?nganh=` (lấy từ `area.nganh`), máy chủ kiểm có trong `shared/nganh` (sai → 400) rồi lọc/gắn theo ngành.
- `sx_ma_day` = bảng **vật tư chung** (mã + `thuoc_tinh` JSON + giá BQ); `sx_quy_cach.thuoc_tinh` = thuộc tính động.
- Gói ngành (`shared/nganh/<id>.js`): `ten`, `vatTu.thuocTinh`, `quyCach`, `vaiTroTieuHao`, `gopTonTheo`, `kiemTraSanPham(out)`, `kiemTraVatTu(out)`; mở rộng: mẫu in, nhãn, quy tắc mã.
- **Thêm hạng mục kinh doanh mới** (không sửa lõi): (1) chép `shared/nganh/sale.js` (thương mại) hoặc `ro-da.js` (sản xuất) thành `<id>.js`, đặt `id`, `ten`, `kieu`; (2) thêm vào `GOI` ở `shared/nganh/index.js`; (3) Cài đặt chung › Hạng mục kinh doanh: bật ở công ty cần + % phân bổ. Menu tự sinh mục `hm-<id>` khi có module gắn `nganh: '<id>'` (hoặc khai báo mục riêng ở `src/areas/index.ts`); KQKD, quyền, gán NV tự nhận. Dữ liệu cũ không đổi.
- **Thêm công ty:** Cài đặt chung › Các công ty › Thêm (tên, MST, địa chỉ; logo/ngân hàng ở Thông tin công ty sau khi mở công ty đó). Người làm nhiều công ty: khối "Người từ công ty khác".

## Mục lớn & menu
Thứ tự (anh Phong): Tổng quan · Nhân sự · Tài chính · Thuế & hoá đơn (chưa bật) · Sale (chưa bật) · Nhập khẩu · Kho chung · Hồ sơ pháp lý (chưa bật) · Sản Xuất Rọ Đá · Cài đặt chung. Accordion MỘT nhóm, nhớ `sk('nav-open')`. Trang chủ mỗi nhóm: thẻ chỉ số thật xanh/vàng/đỏ (bấm → trang chi tiết) + nút danh sách gọn.

## Quyền, công ty & hạng mục
- Ma trận `shared/quyen.js` (MUC × xem/thêm/sửa/xoá/duyệt + đặc biệt: xem-luong, xem-gia-von, sua-sale-don, khoa-so) + `MUC_THEM`. Vai trò mẫu: Giám đốc, Kế toán, Quản đốc, Thủ kho, Sale, Công nhân.
- Công ty: phiên mang `tenant_id` công ty đang chọn; `apCongTy` lấy role/vai trò/hạng mục từ `cong_ty_thanh_vien` khi khác công ty gốc — bị gỡ hoặc công ty bị ẩn → mất quyền ngay.
- Máy chủ: `napQuyen` → `kiemQuyen` (mọi nhánh) → `chanMang` + `sqlPhamVi`/`ganMang` (`pham-vi.js`) → `locDuLieu` (bỏ cột lương/giá vốn). Giao diện: `useQuyen()` + `areas/hien.ts` ẩn menu.
- Hạng mục của bảng: cột `nganh_id` (bảng ng:1, thu chi, quỹ), `sx_dau_tu.mang`, `sx_nhan_vien.mang` (bảng theo NV lọc qua `nhan_vien_id`), bảng con theo cha (`nk-dong` → lô, `don-hang-dong` → đơn). Danh mục chung (khách, NCC, mã hàng) dùng chung mọi hạng mục trong một công ty.
- Nhật ký `sx_nhat_ky` (chỉ ghi thêm), duyệt `sx_duyet` (ứng tiền đã dùng; đợt giám sát làm nhiều cấp).

## Thêm module mới (registry, không sửa lõi)
1. **Quyền:** thêm `{ id, ten, nhom }` vào `MUC_THEM` (`shared/mo-dun.js`) → tự lên ma trận Phân quyền.
2. **Máy chủ:** thêm vào `MO_DUN` (`server/mo-dun/index.js`): `bang` (như `T` trong sx.js, `muc` = id quyền), `route(ctx)`, `chiSo(ctx)` thẻ tổng quan, `kqkd(ctx)` → dòng `{ mang, loai: 'thu_khac'|'dt_ban'|'gia_von'|'chi:<nhóm>', so_tien }`. Bảng có `tenant_id` (+ `nganh_id`) → tự lọc công ty/hạng mục.
3. **Giao diện:** `src/modules/<ten>/index.tsx` + README, khai báo trong `MODULES_CAM` (`src/modules/registry.ts`) → menu + route tự nhận.
4. **CSDL:** `server/migrations/00NN_<ten>.sql` chỉ CREATE TABLE/ADD COLUMN/CREATE INDEX; thêm kiểm thử `scripts/api-smoke-*.mjs`. Trước khi thêm: xem bảng module ở trên để **không trùng**.

## Nơi sửa khi…
- **Trang mới dữ liệu thật:** dùng `CrudTab`/`FormSheet`/`useSx` trong `_shared/crud.tsx`; thêm ô ở `src/areas/san-xuat.ts`, route ở `OwnerApp.tsx`, README 3–5 dòng.
- **API/bảng mới:** khoá trong `T` (`server/sx.js`) + migration `server/migrations/000N_*.sql` (áp 1 lần, bảng `_migrations`). Nghiệp vụ riêng: nhánh `if (m === … && name === …)` trước phần chung.
- **Công thức:** `shared/sx-logic.js` (+ kiểm thử `scripts/test-logic.mjs`). **Quyền:** mục mới → `MUC` trong `shared/quyen.js` + `BANG` trong `server/quyen.js` + cách lọc hạng mục trong `server/pham-vi.js`.
- **Thông tin dự án / thương hiệu:** chỉ `project.config.json` + `brand/` (`python3 brand/make_icons.py`).
- **Dự án mới:** `docs/CLONE-DU-AN.md`.

## Bảo mật đăng nhập
Máy khách PBKDF2-SHA256 100k vòng (muối `muoiMatKhau` + SĐT — **không đổi** khi đã có người dùng) → máy chủ PBKDF2 thêm 100k vòng (`pbkdf2$vòng$muối$băm`). Hash cũ 5k vòng vẫn đăng nhập được và **tự nâng lên 100k** khi đăng nhập đúng. Sai 6 lần/15 phút → 429. Vai trò công nhân (`driver`) chỉ dùng `/api/sx/toi/*` (dữ liệu của chính mình, tìm hồ sơ theo `user_id` hoặc SĐT); mọi nhánh khác 403.

## Cổng & lệnh
Dev: API `cong.apiDev` (3820), Vite `cong.vite` (5190). VPS: API `cong.apiVps` (3821).
`npm run api:local` · `npm run dev` · **`npm run check`** (tsc + test-logic + api-smoke nếu có `SMOKE_PASSWORD` & API chạy + build + assert-clean) · deploy: push Gitea → `ssh vps vk-deploy thepxanh [--dry-run]` (dự phòng `bash scripts/deploy-vps.sh`).

### Mã tự sinh & khách/NCC theo hạng mục (3/12)
- `server/ma-so.js` — `capSo` (UPSERT nguyên tử `sx_ma_dem`), `dienMa` gọi trong POST chung `server/sx.js`; tiền tố `cfg['tham-so'].maSo` (UI Tham số › Mã tự sinh); `MA_KHOA` chỉ chủ sửa mã. Client `maTuCap()` (`_shared/crud.tsx`).
- `server/doi-tac.js` — `sx_doi_tac_hm`, `ganTheoChungTu`, `datHangMuc`, `sqlDoiTac` (phạm vi kiểu 'dt' ở `pham-vi.js`), `GET /sx/doi-tac-hm?loai=khach|ncc&tu&den&hang_muc` → `_shared/doi-tac-hm.tsx`. `GET /sx/khach|ncc?hang_muc=` kèm `hang_muc[]`. Lãi gộp `theo=khach`.

### Giám sát (3/12)
- Mục lớn `giam-sat` (`src/areas/giam-sat.ts`): trang mục = ChiSoGrid `nhom=giam-sat` → `server/giam-sat.js › chiHuy`. Trang `/owner/kiem-soat/<duyet|canh-bao|nhat-ky|cai-dat>` (`src/modules/kiem-soat/`), StatRow `trang=kiem-soat`.
- `server/duyet.js` — `taoYeuCau`, `buocDuyet`, `dsDuyet`, `kiemGiamGia`; cấu hình `cfg['tham-so'].duyet`. API `GET /sx/duyet`, `POST /sx/duyet/:id/duyet|tu-choi`. Phiếu chi từ ngưỡng: `POST /sx/thu-chi` trả 202 `cho_duyet`.
- `server/canh-bao.js` — `GET /sx/canh-bao`. Nhật ký: `GET /sx/nhat-ky?tu&den&bang&hanh_dong&user_id&q` (`server/nhan-su.js`).


### Hồ sơ pháp lý & an toàn (3/12)
- Mục lớn `ho-so` (`src/areas/ho-so.ts`), trang `src/modules/ho-so-pl/` + Nhân sự › `src/modules/an-toan/`. Máy chủ `server/ho-so.js`: bảng `ho-so-nhom`, `ho-so`, `bhld`, `tai-nan`; `GET /sx/het-han[?tat_ca=1]` (gom hạn mọi module + BHXH báo tăng/giảm), `chi-so?nhom=ho-so`, `trang-so?trang=ho-so-pl|an-toan`, chuông `het-han`.
- File đính kèm DÙNG CHUNG: `sx_tep` + `GET/POST /sx/tep?bang=&id=`, `DELETE /sx/tep/:id`; quyền theo `TEP_MUC`; `/api/media` nhận ảnh + PDF (kiểm `%PDF-`, CSP sandbox). Giao diện `_shared/tep.tsx`, `CrudTab extra={(r) => <TepDinhKem …/>}`.
- Cột gắn module sẵn có (0015): `sx_may.kiem_dinh_*`, `sx_xuong.noi_dat_*`, `sx_nhan_vien.so_bhxh/bhxh_tu/ngay_nghi/hd_*/kham_sk_*/at_*`, `sx_chi_phi_thang.dien_kwh/dien_chi_so_*`.

### Thuế & hoá đơn (3/12)
- Mục lớn `thue` (`src/areas/thue.ts`, trang tổng 4 thẻ `chi-so?nhom=thue`), trang `/owner/hoa-don/{ra,vao,vat,xuat}` = `src/modules/thue/`. Máy chủ `server/thue.js`; logic chung `shared/hoa-don.js` (đọc XML TT78, đoán QR, VAT, mẫu cột MISA/Fast) – kiểm thử trong `test-logic.mjs`, XML mẫu `scripts/mau/hoa-don-mau.xml`.
- Bảng (0016): `sx_hoa_don` (ra/vao, theo_suat JSON), `sx_hoa_don_dong`, `sx_hoa_don_phieu` (gắn `kho-tp`/`kho-day`/`thu-chi`/`nk-lo`; gắn phiếu xuất → `sx_kho_tp_phieu.da_xuat_hd`). File gốc: `sx_tep` bang `hoa-don`.
- API: `GET/POST /sx/hoa-don`, `GET/PATCH/DELETE /sx/hoa-don/:id`, `POST /sx/hoa-don/doc-xml`, `POST|DELETE /sx/hoa-don/:id/gan`, `GET /sx/vat?ky=YYYY-MM|YYYY-Qn`, `GET /sx/xuat-ke-toan?tu&den&loai&mau` (CSV). Quyền mục `thue` (giám đốc mẫu có, kế toán giữ nguyên). Cấu hình: Tham số › Hoá đơn điện tử (`thueSuat`, `kyKeKhai`, `phanMem`).
- KHÔNG trùng: `GET /sx/xuat-hoa-don` (Thành phẩm) là danh sách phiếu xuất để LẬP hoá đơn ở phần mềm HĐĐT; thuế/hoá đơn ghi nhận hoá đơn đã có. Không nộp thuế, không OCR.

### Kanban · tem QR · andon · OEE (3/12)
- Kanban = tab `/owner/lenh-sx/kanban` (`src/modules/lenh-sx/Kanban.tsx`), cột theo `sx_lenh.trang_thai` (PATCH chung, không bảng mới); `?lenh=` tô sáng.
- Tem QR: `src/modules/_shared/qr.tsx` (`linkQr`, `docTem`, `docAnhQr` BarcodeDetector→jsQR, `QrSvg`); in `/in/tem-lenh/:id`, `/in/tem-cuon/:id?so=N` (`src/modules/in-phieu/Tem.tsx`). Quét tem cuộn ở Kho dây (`?cuon=`), quét tem lệnh ở app NV.
- Andon/OEE: máy chủ `server/xuong-sx.js` (bảng `sx_andon` 0017, `sx_qc.loai_loi`). API `GET/POST /sx/andon`, `POST /sx/andon/:id/xong`, `PATCH/DELETE /sx/andon/:id`, `GET /sx/oee?tu&den`; NV báo qua `POST /sx/toi/andon`. FE tab `/owner/may-moc/{andon,oee}`, NV `src/modules/app-nv/SuCo.tsx`. Thẻ `andon` (đỏ khi mở) + chuông sự kiện `andon`.
- Quyền dùng mục có sẵn (`may-moc`/`lenh-sx`/`bao-cao`), không thêm mục. Tồn tối thiểu đã có (chuông `ton-day`); chỉ thêm cột "Cần mua (gợi ý)".

### Đợt cuối: báo giá/HĐ · chuyến xe · sổ tài sản · hồ sơ khách · chỉ tiêu (3/12)
- Máy chủ `server/dot-cuoi.js` (bảng/cột 0018: `sx_don_hang.han_bao_gia/so_bao_gia/so_hop_dong/dieu_khoan/ngay_chot`, `sx_xe`, `sx_chuyen_giao`, `sx_dau_tu.ngay_thanh_ly/gia_thanh_ly`, `sx_chi_tieu`); logic chung `shared/dot-cuoi.js` (CHI_TIEU, mauChiTieu), `shared/kqkd.js` (`conLaiTaiSan`, khấu hao dừng sau tháng thanh lý).
- Báo giá = `sx_don_hang.trang_thai='bao-gia'` (số BG…; không tính vào đơn mới/đơn chưa giao/tổng kết; chặn xuất kho) → `POST /sx/don-hang/<id>/chot`. In `/in/bao-gia|hop-dong/<id>` (`in-phieu/BaoGia.tsx`).
- Chuyến xe: `/sx/xe`, `/sx/chuyen-giao` (CG…), `GET /sx/chi-phi-giao` — chi phí quản trị theo đơn, KHÔNG vào KQKD (tránh cộng 2 lần với phiếu chi). Tham số `giaDau`. Không dùng dữ liệu app xe.
- Tài sản: `GET /sx/tai-san`, `POST /sx/dau-tu/<id>/thanh-ly` (tab Đầu tư › Sổ tài sản). Hồ sơ: `sx_tep` bang `khach`/`don-hang`, `GET /sx/tep-khach`.
- Chỉ tiêu: `/owner/chi-tieu` (`modules/chi-tieu`), mục quyền mới `chi-tieu` (Giám đốc mẫu; Kế toán giữ nguyên), thẻ `chi-tieu` ở Tài chính/Tổng quan. Mục chung: Báo giá/chuyến/tài sản dùng mục có sẵn (`don-hang`, `thanh-pham`, `dau-tu`, `khach-hang`).

## Nối file Excel v2 (09/12/2026)
- Menu 7 nhóm: `src/areas/excel.ts` (dùng lại trang cũ qua đường dẫn tab, `muc` = quyền trang gốc). Trang mới: `src/modules/{dieu-huong,kho-sx,kd-sx,cong-no-sx,bao-cao-tc}`, dùng chung `src/modules/_shared/excel.tsx`.
- Công thức: `shared/so-excel.js`; API: `server/so-excel.js` (cấn trừ, hao hụt, kiểm kê, phế liệu, phân bổ, vay, tuổi nợ), `server/bao-cao-excel.js` (báo cáo ngày, so sánh, tổng hợp kho, bảng giá, kế hoạch, CĐKT/LCTT/PTTC/dự báo); KQKD góp qua `server/mo-dun/so-excel.js`; bảng mới migration 0019.
