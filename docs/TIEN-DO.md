# Tiến độ — Thép Xanh Quản lý sản xuất

Cập nhật mỗi bước. **Không ghi mật khẩu, token, khoá, nội dung `.env`.** Giờ ghi theo Asia/Saigon (UTC+7).

## Link & git
- Live: https://vkwebapp.com/thepxanh/
- Remote 1 (GitHub, private): https://github.com/tnkhp8899-cell/thepxanh-sanxuat — nhánh `master`. Push: `git -c credential.helper='!gh auth git-credential' push`
- Remote 2 (Gitea VPS): https://git.vkwebapp.com/vkwebapp/thepxanh-sanxuat — đẩy bằng `bash /workspace/vps-deploy-thepxanh/git-push.sh` (bundle qua ssh `vps`). Hướng dẫn: `GIT-VPS.md`.
- Sau **mỗi** commit: push cả 2 remote. Trước push: kiểm không có `.env`, `*.sqlite`, mật khẩu thô, khoá. Không ghi đè commit của agent khác (vd `e61210b`).

## Giai đoạn hiện tại
**Sửa gấp A/B/C — bỏ chia lãi, hạng mục chính của NV, ĐA CÔNG TY + lõi mở rộng bằng registry** (3/12/2026). Thứ tự anh Phong duyệt: 2 → 3 → giám sát → Hồ sơ pháp lý → Thuế → Kanban/QR/andon/OEE → đợt cuối (6 mục); deploy + báo sau mỗi đợt.

## Đã xong
- Khung app, API `/api/sx/*`, admin seed dạng hash, logo Thép Xanh (2/12).
- **Đợt 1** (deploy 3/12 00:05): đầu vào → đầu ra nối API thật, NCC + thu chi + công nợ, lõi đa ngành `shared/nganh/`, `project.config.json` + clone, PBKDF2 100k, `npm run check`.
- **Đợt 2** (3/12):
  - Hai tầng: TẦNG CHUNG (Nhân sự; Đối tác & tài chính: khách, NCC, thu chi, danh mục mã hàng, tham số) + TẦNG HẠNG MỤC (Sản Xuất Rọ Đá; Nhập khẩu/Sale chưa bật).
  - Menu bên dạng **accordion** (`src/apps/owner/SideNav.tsx`): bấm mở/thu, nhớ trạng thái (localStorage), tự mở nhóm đang xem, dùng cả trên điện thoại.
  - Migration 0005: nhân viên (bộ phận, mảng, kiểu lương sx/cố định/sale), ca, xưởng, giao việc, chấm công, đơn giá SL, khoản lương, ứng tiền, bảng lương, kỳ lương, cấu hình, đầu tư (bảng sẵn cho đợt 3).
  - Trang: Hồ sơ nhân viên (+ tạo tài khoản app theo SĐT), Giao việc, Chấm công, Ca/xưởng/đơn giá/cấu hình lương (nút “Đặt vị trí hiện tại làm xưởng”), Khách hàng, Danh mục mã hàng chung, Tham số & hoá đơn.
  - **App nhân viên `/nv`**: vào ca/tan ca (giờ máy chủ + GPS, cờ muộn/sớm/xa xưởng/không GPS), việc hôm nay (nhận/xong), báo sản lượng/kg, lương tạm tính, xin ứng. `/driver` → `/nv`.
  - Migration 0006: **nhật ký thao tác** `sx_nhat_ky` (chỉ ghi thêm, trigger chặn sửa/xoá) — đã ghi mọi tạo/sửa/xoá + chấm công, SL, thu chi, ứng; bảng duyệt chung `sx_duyet` + cột `duyet` trên thu chi/đơn hàng/phiếu dây. `GET /sx/nhat-ky` (chỉ giám đốc).
  - **Excel xưởng (chú Linh)** → `docs/PHAN-TICH-EXCEL.md`. Migration 0007 nạp danh mục cấu hình (27 mã dây, 148 quy cách, 187 định mức, 138 mã SP, ĐM CP theo nhóm, 4 máy), sửa mã loại mạ, kg TP = SL × kg/SP, trừ dây đúng loại mạ SP, ĐM CP theo nhóm (+ tem/dầu), gia công tính ĐM CP.
  - Server tách file: `db.js`, `kho.js`, `thu-chi.js`, `nhan-su.js`, `audit.js` (mỗi file < 200 dòng).
  - `npm run check`: tsc + 18 test logic (có ví dụ Excel VD01/VD03) + 47 bước api-smoke + build.

- **Đợt 3 đã deploy** 3/12 01:25 (Asia/Saigon), `vk-deploy thepxanh` commit `0413846`: health 200, migration 0008 áp trên VPS, API chặn khi chưa đăng nhập (401). Sao lưu DB trước: `/var/backups/thepxanh-sx/db-20261202-1825-truoc-dot3.sqlite`; bản live cũ: `/var/backups/vk-deploy/thepxanh/20261203-012550-3764dfe.tar.gz`. Hoàn tác: `vk-deploy rollback thepxanh`.
  - **Hạng mục kinh doanh** (trước gọi "mảng"): Rọ đá / Nhập khẩu / Sale; NV, thu chi, quỹ, kho, đơn, công nợ, đầu tư gắn hạng mục; dữ liệu cũ gán Rọ đá (migration 0008). Máy chủ lọc theo hạng mục ở mọi API (`server/pham-vi.js`); chi phí chung phân bổ theo %.
  - **Phân quyền chi tiết**: trang Phân quyền (chỉ chủ), 7 vai trò mẫu + tự tạo, ma trận mục × Xem/Thêm/Sửa/Xoá/Duyệt, quyền đặc biệt (xem lương, xem giá vốn, sửa NV bán trên đơn, khoá sổ), phạm vi hạng mục theo vai trò/người; menu ẩn mục không quyền, máy chủ chặn mọi API, ẩn cột lương/giá vốn.
  - **Tài khoản**: nhập hàng loạt (dán từ Excel; mật khẩu ban đầu ngẫu nhiên sinh ngay trên máy của chủ, chỉ hiện 1 lần, không lưu), bắt đổi mật khẩu lần đầu, chủ đặt lại mật khẩu.
  - **Lương** (tạm tính, thưởng/phạt, CHỐT → bảng lương + phiếu chi lương, mở lại), **ứng tiền** (duyệt → chi → trừ lương), **khoá sổ tháng** (chủ, Giám đốc, Kế toán), **KQKD** toàn công ty + từng hạng mục (số thật, thiếu = 0), **đầu tư** (khấu hao, ROI, % thu hồi, hoàn vốn, xanh/vàng/đỏ), **lô nhập khẩu** (giá vốn lô → nhập kho TP), sổ gia công đầy đủ (thiếu/dư, chặn trả vượt).
  - Trang chủ mọi nhóm: thẻ chỉ số thật xanh/vàng/đỏ + nút danh sách gọn; Tổng quan bỏ dữ liệu mẫu. Menu theo thứ tự anh Phong, accordion một nhóm. Thông báo trong app từ thẻ chỉ số (`/sx/thong-bao`). Tắt AI.
  - Sao lưu CSDL VPS hằng ngày 02:00, giữ 14 bản (`scripts/vps/`, timer đang chạy).
  - Kiểm thử: 23 test logic + 114 bước API (api-smoke, api-smoke-3, api-smoke-mang). Ảnh: `docs/screens/30-…44-*.png`.

- **Sửa gấp A/B/C + lõi mở rộng — đã deploy** 3/12 01:53 (Asia/Saigon), `vk-deploy thepxanh` commit `c290a40`: health 200, migration 0009 áp trên VPS, công ty mặc định "Thép Xanh", 6 vai trò mẫu (không còn Đối tác), API `/cong-ty` chặn khi chưa đăng nhập (401). Sao lưu DB trước: `/var/backups/thepxanh-sx/db-20261203-0152-truoc-cong-ty.sqlite`; bản live cũ: `/var/backups/vk-deploy/thepxanh/20261203-015303-0413846.tar.gz`.
  - (A) BỎ góp vốn, chia lãi, vai trò Đối tác, quyền "xem chia lãi" (Rọ đá không làm chung). "Mảng & chia lãi" → **Hạng mục kinh doanh** (bật/tắt hạng mục theo công ty + % phân bổ chi phí chung). Giữ lãi lỗ từng hạng mục. Loại thu chi đổi tên **khoản mục** cho khỏi lẫn. Vai trò mẫu Đối tác đã gán người → đổi thành vai trò thường "Xem báo cáo Rọ đá" (không nâng quyền), chưa gán → xoá.
  - (B) Nhân viên bắt buộc **hạng mục chính** (mặc định hạng mục đang xem), lương tính thẳng vào đó; nhiều hạng mục nhập tỷ lệ.
  - (C) **Đa công ty** (migration 0009, chỉ thêm cột/bảng): công ty = `tenants` cùng `nhom_id`; dữ liệu hiện có = công ty **Thép Xanh**. Mỗi công ty sổ sách riêng (lọc `tenant_id` ở mọi API, lấy từ phiên). Bộ chọn công ty trên header (đổi = phiên mới). Chủ: Tổng quan **hợp nhất** (DT, lãi gộp, LNST, tồn quỹ, phải thu, NV từng công ty → mở từng hạng mục → "Mở" vào công ty). Cài đặt chung › **Các công ty**: thêm/sửa/ẩn, MST/địa chỉ để trống chờ anh nhập (logo ở Thông tin công ty từng công ty); người làm nhiều công ty (quyền + hạng mục theo từng công ty; gỡ → mất phiên ngay).
  - **Lõi mở rộng**: hạng mục mới = gói `shared/nganh/<id>.js` + `GOI`; module mới = 3 registry (`shared/mo-dun.js`, `server/mo-dun/index.js`, `src/modules/registry.ts`) → menu, quyền, thẻ tổng quan, KQKD tự nhận; quy trình ở `docs/MAP.md` + `docs/CLONE-DU-AN.md`, AGENTS mục 10–11.
  - Kiểm thử: 23 test logic + 149 bước API (thêm `api-smoke-cong-ty.mjs`: tách sổ 2 công ty, chặn đổi sang công ty không phải thành viên, gỡ thành viên mất quyền, ẩn công ty, hợp nhất, bật/tắt hạng mục). Ảnh `docs/screens/36,37,45–48-*.png`.

## Đang làm
- **Đợt "giống app xe" + nâng giao diện + Sale mọi loại hàng** (anh Phong 3/12 01:39–02:02; gộp 1 lần deploy, migration 0010 chỉ thêm bảng/cột):
  - So sánh thế giới: `docs/SO-SANH-THE-GIOI.md` (SAP PP / Odoo MRP / Katana / MES). Mục nhỏ làm luôn: tỷ lệ đạt lần đầu (lệnh SX), tỷ lệ lỗi QC, lần bảo trì kế tiếp, lãi gộp, giá vốn hàng mua, Báo cáo dùng số thật.
  - PDF tổng kết kỳ (Báo cáo › Tổng kết; nút ở Tổng quan): Từ/Đến, logo + dấu chìm công ty đang chọn, Trang x/y, ô ký; phần tiền/lương/giá vốn theo quyền.
  - Báo cáo tháng từng NV (công, SL, lương): máy chủ tự gửi 07:00 ngày 1 (bù ngày 2–3 nếu máy tắt, không gửi trùng, tháng chưa có số liệu thì không gửi) vào app NV › Hồ sơ (tải PDF, đánh dấu đã xem); Lương › Báo cáo tháng NV: gửi tay + lịch sử.
  - Ảnh NV chụp (nén trên máy → kho ảnh VPS → gắn phiếu sản lượng của chính mình, tối đa 60 ảnh/24 giờ); Nhân viên › "Ảnh & lịch sử": ảnh, lịch sử thay đổi đầy đủ (nhật ký chỉ-ghi; ẩn cột lương nếu không có quyền), báo cáo đã gửi. OCR TẮT.
  - Giao diện §9: StatRow 3–4 thẻ dưới tab ở mọi trang hub (`GET /sx/trang-so`), bỏ nhãn số (kể cả trang đăng nhập), nút/banner dưới thẻ, hub nhóm thẻ xanh/vàng/đỏ (thêm nhóm Sale), tiền làm tròn nghìn. Ảnh trước/sau `docs/screens/ui/truoc-*.png` ↔ `sau-*.png`.
  - Sale: mục lớn Sale bán hàng mở (đơn bán, nhập hàng mua & xuất giao, danh mục — dùng lại trang có sẵn, không module trùng); danh mục chung: nguồn hàng (tự SX / nhập khẩu / mua về bán lại), nhóm hàng + thuộc tính + ĐVT tự thêm, giá bán ≠ giá vốn; đơn trộn mọi loại hàng; phiếu nhập hàng mua (NCC + giá mua → nợ NCC); lãi gộp theo mặt hàng / nhóm / hạng mục / nguồn (Tài chính › Lãi lỗ), theo công ty ở hợp nhất.
  - Kiểm thử: `api-smoke-4.mjs` (38 bước) + test cũ: 210 bước đạt.

- **Đợt gán công nhân theo lệnh + giá thành thật + khách/NCC theo hạng mục + mã tự sinh** (anh Phong 3/12 02:55–03:02; gộp 1 lần deploy, migration 0011 + 0012 chỉ thêm bảng/cột):
  - App NV báo sản lượng: chọn lệnh → sản phẩm hiện sẵn, công đoạn, máy, kg/số lượng, giờ làm (+ ảnh). Quản lý báo thay được (chọn NV).
  - Quy lương (công + sản lượng), dây tiêu hao, điện, máy (chi phí/giờ ở Máy móc) vào từng lệnh / sản phẩm / hạng mục; NV nhiều hạng mục chia theo việc thật, hạng mục chính chỉ khi không báo việc (cả KQKD). Báo cáo › "Giá thành theo SP/lệnh" (thực tế vs định mức xanh/vàng/đỏ) và "Ai làm gì" (ngày/tháng), có StatRow riêng từng tab.
  - Khách / NCC chung công ty gắn nhiều hạng mục (`sx_doi_tac_hm`): tự gắn khi có đơn / phiếu kho / sổ gia công / thu chi, gắn tay ở form; lọc theo hạng mục; tab "Doanh số & nợ theo hạng mục" (NCC: "Mua & nợ theo hạng mục"); lãi gộp theo khách × hạng mục. Người bị giới hạn hạng mục chỉ thấy khách/NCC & công nợ hạng mục mình.
  - Mã tự sinh: NV0001 / KH0001 / NCC0001 / MAY / DT / QUY (tiền tố ở Tham số › Mã tự sinh), số chứng từ DH/LSX/NTP/PX/PND/PXD/PT/PC/LO + yymm-0001, an toàn đồng thời, nhập tài khoản hàng loạt cũng tự cấp; bỏ ô "Số"/"Mã" khỏi form (ô mã chỉ quản trị thấy, sửa có nhật ký); ngày chứng từ mặc định hôm nay ở máy chủ. Quy tắc ghi `AGENTS.md` mục 13–14, `DESIGN-RULES.md §11a`.
  - Kiểm thử: `api-smoke-5.mjs` (20) + `api-smoke-6.mjs` (25) + test cũ đều đạt. Ảnh `docs/screens/ma-doi-tac/`.
  - **Đã deploy** 3/12 03:20 (Asia/Saigon), `vk-deploy thepxanh` commit `dbb7a8c`: health 200, migration 0011 + 0012 áp trên VPS, API chặn khi chưa đăng nhập (401). Sao lưu DB trước: `/var/backups/thepxanh-sx/db-20261203-0313-truoc-0011-0012.sqlite`; bản live cũ: `/var/backups/vk-deploy/thepxanh/20261203-032025-5ac7576.tar.gz`. Hoàn tác: `vk-deploy rollback thepxanh`.

- **Đợt GIÁM SÁT** (theo TIEN-DO; migration 0013 thêm cột `sx_duyet.du_lieu/nganh_id`, 0014 thêm quyền xem Giám sát cho vai trò mẫu Giám đốc/Kế toán/Quản đốc):
  - Mục lớn **Giám sát** (sau Tổng quan): trang mục = **màn chỉ huy 8 thẻ** (chờ tôi duyệt, cảnh báo nhập liệu + 6 chỉ số vận hành lấy lại từ chi-so: lệnh, sản lượng, tồn dây, QC, công nợ, quỹ) + "Cần xử lý".
  - **Duyệt nhiều cấp** (`server/duyet.js`, trang `/owner/kiem-soat/duyet`): đề nghị chi tiền (phiếu chi từ ngưỡng → chờ duyệt, duyệt đủ cấp máy chủ tự ghi phiếu chi, từ chối không ghi), ứng lương (số cấp theo số tiền), giảm giá trên đơn (đơn giá < giá bán quá %: đơn chờ duyệt, chặn xuất kho đến khi duyệt). Người lập không tự duyệt, mỗi người 1 cấp, chủ luôn duyệt được và tự lập không cần duyệt. Ngưỡng mặc định: chi ≥ 20tr 1 cấp, ≥ 100tr 2 cấp (cấp 2 Giám đốc); ứng 1 cấp, ≥ 5tr 2 cấp; giảm giá > 10% Giám đốc — sửa ở Giám sát › Ngưỡng duyệt.
  - **Cảnh báo nhập liệu** (`server/canh-bao.js`): 14 luật từ 113 cảnh báo Excel (âm dây, nhập dây thiếu NCC, xuất thiếu đơn giá, mua về thiếu giá vốn, bán hàng mua ngoài chưa có giá vốn, bán vượt tồn, ngày tương lai, ngày khác năm, sản lượng thiếu giờ làm, chấm công thiếu giờ ra, lệnh trễ, gia công thiếu/vượt, **dây thực tế vượt định mức theo lệnh > 5% → đỏ**). Lỗi chặn được (sai mã, chưa có trong danh mục, tiền âm…) đã chặn ngay khi nhập.
  - **Nhật ký thao tác** chỉ đọc (trigger chặn sửa/xoá): lọc ngày (giờ VN), bảng, hành động, từ khoá; hiện cột đổi trước → sau; ẩn cột lương khi không có quyền.
  - Kiểm thử `api-smoke-7.mjs` (27 bước) + test cũ đều đạt. Ảnh `docs/screens/giam-sat/` (trang mới, không có ảnh trước).
  - Chưa làm trong đợt này: duyệt "xuất kho vượt định mức" (tiêu hao dây tự trừ theo định mức nên chỉ còn cảnh báo dây vượt định mức), cảnh báo qua Zalo (để sau).
  - **Đã deploy** 3/12 03:52 (Asia/Saigon), `vk-deploy thepxanh` commit `7f0accc`: health 200, migration 0013 + 0014 áp trên VPS, API chặn khi chưa đăng nhập (401, cả `/api/sx/duyet`). Sao lưu DB trước: `/var/backups/thepxanh-sx/db-20261203-0338-truoc-giam-sat.sqlite`; bản live cũ: `/var/backups/vk-deploy/thepxanh/20261203-035214-dbb7a8c.tar.gz`. Hoàn tác: `vk-deploy rollback thepxanh`.

- **Đợt LÀM GỌN giao diện** (anh Phong 3/12 03:55 "làm gọn đi"): tối đa 4 KPI/trang (thẻ còn lại + "Cần xử lý" gom vào nút Xem thêm, nút đỏ khi có thẻ đỏ bị gom), thẻ KPI/StatRow nhỏ (điện thoại 2 cột), nút 36/30px, ô nhập/tab/bảng dày hơn, ghi chú hướng dẫn 1 dòng bấm mở (`src/ui/Note.tsx`), tiêu đề đầu trang ngắn; quy tắc ở DESIGN-RULES §2.0. Ảnh trước/sau `docs/screens/gon/` (`scripts/screens-gon.mjs truoc|sau`).
  - **Đã deploy** 3/12 04:10 (Asia/Saigon) commit `1516554`: health 200, 401 khi chưa đăng nhập. Sao lưu DB trước: `/var/backups/thepxanh-sx/db-20261203-0402-truoc-gon.sqlite`; bản live cũ `/var/backups/vk-deploy/thepxanh/20261203-041020-7f0accc.tar.gz`.

- **Đợt HỒ SƠ PHÁP LÝ & AN TOÀN** (migration 0015): mục lớn Hồ sơ pháp lý bật (4 thẻ: quá hạn, sắp hết hạn ≤30 ngày, hồ sơ đang lưu, BHXH báo tăng/giảm); PCCC, giấy tờ công ty, môi trường (nhóm cấu hình được, tự tạo 12 nhóm mẫu), trang **Hạn sắp đến** chỉ đọc gom mọi module; file ảnh/PDF trên VPS. Không trùng mục: kiểm định → Máy móc, nối đất → Xưởng, HĐLĐ/BHXH/khám SK/huấn luyện + BHLĐ + sổ tai nạn → Nhân sự › An toàn lao động, điện kWh → Báo cáo › Lương & điện thực tế. Chuông nhắc trước hạn. Quyền: Giám đốc mẫu có; **Kế toán giữ nguyên** (chủ bật ở Phân quyền nếu cần). Sửa kèm: id có dấu/khoảng trắng (máy mẫu Excel) sửa được (giải mã đường dẫn). KPI: thẻ đỏ rồi vàng lên đầu (anh Phong 04:11). Kiểm thử `api-smoke-8.mjs` (27 bước). Ảnh `docs/screens/ho-so/`.
  - **Đã deploy** 3/12 04:30 (Asia/Saigon) commit `2cbe63e`: health 200, migration 0015 áp trên VPS, 401 khi chưa đăng nhập. Sao lưu DB trước: `/var/backups/thepxanh-sx/db-20261203-0420-truoc-ho-so.sqlite`; bản live cũ `/var/backups/vk-deploy/thepxanh/20261203-043007-1516554.tar.gz`.

- **Đợt THUẾ & HOÁ ĐƠN** (migration 0016): mục lớn Thuế & hoá đơn bật (4 thẻ: VAT tạm tính tháng, phiếu xuất chưa có HĐ, HĐ bán ra, HĐ mua vào + số HĐ chưa gắn phiếu). Hoá đơn ra/vào: nhập tay (chỉ tiền hàng + thuế suất → tự tính VAT), **nhập XML** hoá đơn điện tử TT78 (1 hoặc nhiều file, đoán bán ra/mua vào theo MST công ty, chặn trùng, tự khớp / tạo NCC theo MST, giữ dòng hàng + từng thuế suất), **quét QR** từ ảnh (điền sẵn để kiểm tra), gắn phiếu sẵn có (phiếu xuất, nhập dây, nhập hàng, lô NK, thu/chi) với gợi ý cùng đối tác ±20 ngày; file PDF/ảnh gốc. **VAT tạm tính** tháng/quý = ra − vào theo thuế suất + ước VAT phiếu xuất chưa HĐ. **Xuất CSV** theo mẫu cột MISA / Fast / đầy đủ (cần đối chiếu mẫu nhập của phiên bản khách đang dùng). Không nộp thuế, không OCR. Quyền: Giám đốc mẫu có; **Kế toán giữ nguyên**. Kiểm thử `api-smoke-9.mjs` (30 bước) + 7 kiểm thử logic. Ảnh `docs/screens/thue/`.
  - **Đã deploy** 3/12 04:52 (Asia/Saigon) commit `b2e6e66`: health 200, migration 0016 áp trên VPS, 401 khi chưa đăng nhập (cả `/api/sx/hoa-don`). Sao lưu DB trước: `/var/backups/thepxanh-sx/db-20261203-0442-truoc-thue.sqlite`; bản live cũ `/var/backups/vk-deploy/thepxanh/20261203-045254-2cbe63e.tar.gz`.
- **Đợt KANBAN / QR / ANDON / OEE** (migration 0017): Kanban lệnh SX (kéo thả hoặc ‹ ›, tiến độ, trễ hạn đỏ, ưu tiên, dấu andon); tem QR lệnh + cuộn dây (in N tem, quét bằng camera/ảnh, mở đúng lệnh/cuộn); andon/báo sự cố (dừng máy, thiếu vật tư, chất lượng, an toàn – NV báo ở app, máy tự chuyển "dừng", quản đốc bấm Đã xử lý → máy chạy lại; thẻ đỏ + chuông); OEE theo máy = sẵn sàng × hiệu suất × chất lượng + Pareto dừng máy / loại lỗi QC (cần báo SL có máy + giờ, công đoạn có năng suất/giờ); Kho dây cột "Cần mua (gợi ý)". Không thêm mục quyền (Kế toán giữ nguyên). Kiểm thử `api-smoke-10.mjs` (26 bước). Ảnh `docs/screens/kanban/`.
  - **Đã deploy** 3/12 05:16 (Asia/Saigon) commit `d619c42`: health 200, migration 0017 áp trên VPS, 401 khi chưa đăng nhập (`/api/sx/andon`), web 200. Sao lưu DB trước: `/var/backups/thepxanh-sx/db-20261203-0515-truoc-kanban.sqlite`; bản live cũ `/var/backups/vk-deploy/thepxanh/20261203-051623-b2e6e66.tar.gz`.
- **ĐỢT CUỐI (6 mục)** (migration 0018): (1) **Báo giá / hợp đồng → đơn**: báo giá số BG…, hiệu lực, điều kiện; In / Lưu PDF báo giá và hợp đồng mua bán; "Chốt thành đơn" cấp số DH, giữ số BG + số HĐ; chặn xuất kho khi còn là báo giá. (2) **Xe & chuyến giao** (tự viết, không dùng app xe): danh mục xe (định mức lít/100 km), chuyến gắn phiếu xuất/đơn, cước + xăng dầu (tự tính theo km × định mức × giá dầu Tham số) + phí khác → chi phí giao theo đơn (% giá trị đơn, đ/kg); không cộng vào KQKD (tiền trả thật vẫn phiếu chi CP bán hàng). (3) **Sổ tài sản & khấu hao** trong Quản lý đầu tư: nguyên giá, KH tháng, luỹ kế, còn lại, hết KH; thanh lý (khấu hao dừng sau tháng thanh lý, lãi/lỗ vào Thu nhập khác). (4) **Hồ sơ theo đơn/khách** dùng lại `sx_tep`. (5) Sao lưu/khôi phục: đã có. (6) **Ngân sách & chỉ tiêu tháng** so thực tế (xanh/vàng/đỏ theo tiến độ tháng, chép tháng trước, thẻ ở Tài chính/Tổng quan; mục quyền mới chỉ Giám đốc mẫu, Kế toán giữ nguyên). Sửa kèm: nút In phiếu xuất ở Thành phẩm trỏ sai đường dẫn (`/in/sx/…`). Kiểm thử `api-smoke-11.mjs` (29 bước) + 3 logic. Ảnh `docs/screens/dot-cuoi/`.
  - **Đã deploy** 3/12 05:36 (Asia/Saigon) commit `7f1472b`: health 200, migration 0018 áp trên VPS (Giám đốc mẫu có mục chi-tieu, Kế toán không đổi), 401 khi chưa đăng nhập (`/api/sx/chi-tieu`, `/api/sx/chuyen-giao`), web 200. Sao lưu DB trước: `/var/backups/thepxanh-sx/db-20261203-0536-truoc-dot-cuoi.sqlite`; bản live cũ `/var/backups/vk-deploy/thepxanh/20261203-053656-d619c42.tar.gz`.

- **Giao diện v2 + menu 7 nhóm theo file Excel v2 — đã deploy 09/12/2026 19:20 (Asia/Saigon)**, commit `4fbf4d0` (+ `cd831bb` máy chủ), nhánh `feat/excel-v2-giao-dien` → `master`. Sao lưu DB trước: `/var/backups/thepxanh-sx/db-20261209-1911-truoc-excel-v2.sqlite`; bản live cũ `/var/backups/vk-deploy/thepxanh/20261209-192036-7f1472b.tar.gz`. Migration 0019 áp trên VPS. Sau deploy: web 200, API 401 khi chưa đăng nhập, header bảo mật + noindex giữ nguyên, check-astro-security ĐẠT.
  - Nguồn chuẩn: `QT_SANXUAT_GIACONG_BANHANG_TX_v2.xlsx` (ngoài git). So với bản cũ: cùng 43 sheet/cột/công thức; khác: thêm dữ liệu đến 7–8/12, BC_CDKT F11 bỏ dòng «quá hạn», BC_LCTT P35 đổi `=P33+P34` → `=SUM(D35:O35)` (app giữ tiền cuối kỳ = luỹ kế, cần anh Phong xác nhận), bớt vài danh sách chọn (DON_HANG, PHE_LIEU, CT_NO, DOI_CHIEU).
  - Giao diện: nền sáng, menu sáng, tiêu đề đậm #0F172A + phụ đề xám #64748B, dải nhóm màu chữ trắng; trang nhóm kiểu «Danh mục sheet». Sửa `theme-init.js` lỗi 404 khi mở đường dẫn sâu.
  - Máy chủ (0019): cấn trừ công nợ (10 loại theo THAM_SO), xuất hao hụt (dây/TP → kho + KQKD), kiểm kê → điều chỉnh, phế liệu, phân bổ chi phí trả trước, khoản vay; khách/NCC thêm hạn TT, nợ đầu kỳ, hạn mức; tuổi nợ FIFO; báo cáo ngày, KQKD so sánh, tổng hợp kho, bảng giá sàn, kế hoạch SX + mua dây, khung CĐKT/LCTT/PTTC/dự báo.
  - Kiểm thử: 41 logic + `api-smoke-12` (chuỗi nhập → kho → công nợ → báo cáo, số mẫu) 30/30; E2E `scripts/screens-ui-v2.mjs` máy tính + điện thoại 0 lỗi trang; ảnh `docs/screens/ui-v2/`.
  - Còn dở: CĐKT (thuế phải nộp, phải trả khác), LCTT (tiền đầu/cuối kỳ theo quỹ), dự báo dòng tiền (lương, điện, trả vay, thuế), PHAN_TICH_KD chưa tách theo khách/SP, LUONG_SP/NANG_SUAT dùng trang cũ.

## Việc tiếp theo
- ~~Hồ sơ pháp lý & an toàn~~ (đã làm 3/12, xem trên) — KHÔNG trùng mục: kiểm định thiết bị → Máy móc; BHXH/BHYT/BHTN, HĐLĐ (hạn, báo tăng/giảm), khám sức khoẻ, huấn luyện/thẻ an toàn → hồ sơ NV; điện (chỉ số tháng, chi phí theo SL, nối đất) → Chi phí/Định mức; cấp phát BHLĐ, sổ tai nạn → Kho/Nhân sự. Module Hồ sơ pháp lý chỉ: PCCC (phương án, đội, bình, diễn tập), giấy tờ công ty, môi trường + trang tổng hợp hạn (chỉ đọc) gom mọi module. Danh mục nhóm cấu hình được; file đính kèm lưu VPS; ngày cấp/hết hạn, người phụ trách, nhắc trước 30 ngày qua thông báo.
- ~~**Đợt Thuế**~~ (đã làm 3/12 phần hoá đơn/VAT/xuất kế toán; TNCN + BHXH theo lương chưa làm – chờ anh Phong nếu cần): (1) xuất file bán ra / mua vào / lương cho phần mềm kế toán – hoá đơn (MISA / Fast / khác, cấu hình); (2) VAT tạm tính tháng/quý = ra − vào; (3) TNCN + BHXH theo cấu hình lương. KHÔNG làm tờ khai thuế.
- **Đợt Kanban/QR/andon/OEE:** Kanban lệnh, QR lệnh + cuộn dây, andon, OEE (giờ làm/dừng/lý do) + lỗi QC, tồn tối thiểu nhắc mua.
- **Đợt cuối (6 mục):** (1) báo giá/hợp đồng PDF → chuyển thành đơn; (2) xe giao hàng: chuyến, cước, xăng tính vào đơn (tự viết, không dùng dữ liệu app xe); (3) tài sản & khấu hao nối Quản lý đầu tư; (4) hồ sơ/tài liệu theo đơn/khách (file trên VPS); (5) sao lưu/khôi phục — đã làm đợt 3; (6) ngân sách/mục tiêu tháng vs thực tế.
- Ô nhập chờ anh điền (Cài đặt): đơn giá sản lượng, BHXH, giờ ca, toạ độ xưởng, hoá đơn điện tử, **% phân bổ chi phí chung**, MST/địa chỉ/logo từng công ty.

## Deploy (từ đợt 2)
- Cách chuẩn VPS: push Gitea → `ssh vps vk-deploy thepxanh --dry-run` → `ssh vps vk-deploy thepxanh`; hoàn tác `ssh vps vk-deploy rollback thepxanh`. Đọc `/workspace/VPS-HUONG-DAN-CHUNG.md`, `ssh vps cat /root/HE-THONG.md`.
- Cách cũ (dự phòng): `bash scripts/deploy-vps.sh` (build ở box, rsync). vk-deploy khớp cấu hình (base /thepxanh/, cổng 3821, dữ liệu /var/lib/thepxanh-sx không đụng) nên không dùng cách cũ nữa.
- Trước migration sửa dữ liệu: sao lưu `sqlite3 /var/lib/thepxanh-sx/db.sqlite ".backup /var/backups/thepxanh-sx/…"` (chmod 600).

## Quyết định của anh Phong
- Live `vkwebapp.com/thepxanh`; VPS API cổng 3821, dữ liệu `/var/lib/thepxanh-sx`; deploy bằng `vk-deploy` (không đụng dữ liệu, có rollback). Bí mật ở `/etc/thepxanh-sx/*.env` chmod 600.
- Hai tầng: chung (nhân sự, khách, NCC, thu chi, danh mục, KQKD, đầu tư) + hạng mục (Rọ đá, Nhập khẩu, Sale). Chưa có thông tin thì làm ô nhập trong Cài đặt.
- **Công ty → Hạng mục kinh doanh** (3/12 01:33): không góp vốn/chia lãi/đối tác; lãi lỗ, quyền, dữ liệu tách theo công ty rồi hạng mục; chủ xem hợp nhất. Lõi mở rộng bằng gói config + registry, migration chỉ thêm. Không làm trùng mục (AGENTS.md mục 9).
- Mặc định chờ anh xác nhận (ô cấu hình): hoa hồng tính khi THU tiền, 26 ngày công chuẩn, quản đốc không xem lương, chỉ chủ/Giám đốc/Kế toán khoá sổ. Kho dây theo từng mã (đk + mạ), dây gia công sổ riêng từng khách × mã.
- Excel xưởng là chuẩn công thức (khớp số khi chạy song song); dữ liệu riêng của khách không nạp lên live khi chưa chắc.
- Menu (09/12/2026): Tổng quan + 7 nhóm theo file Excel v2 (src/areas/excel.ts), rồi Giám sát, Nhân sự, Thuế & hoá đơn, Sale, Nhập khẩu, Hồ sơ pháp lý, Cài đặt chung; Tài chính/Kho chung/Sản xuất cũ tắt trên menu (đường dẫn cũ chuyển về nhóm mới); accordion một nhóm.
- Mọi thứ rọ đá trong mục lớn Sản Xuất Rọ Đá; xây thành hệ thống liền mạch đầu vào → đầu ra, module liên kết.
- Lõi SX dùng chung + gói cấu hình theo ngành; dự án tách được (clone nhanh).
- Tái dùng `/workspace/fleetpro` (chỉ đọc) cho chấm công/lương/ứng tiền; bỏ phần không dùng (tài khoản ngân hàng/VietQR, KPI lái xe, ảnh selfie).
- Tối ưu token: AGENTS/TIEN-DO/MAP < 150 dòng; file code < 300 dòng khi hợp lý; README ngắn mỗi module.

- 09/12/2026 tối: admin quản lý tất cả tài khoản (server/quan-tri-tk.js, src/modules/cai-dat/TatCaTaiKhoan.tsx trong Cài đặt chung › Tài khoản đăng nhập): danh sách mọi công ty, Duyệt / Khoá / Mở khoá / đổi vai trò. Tự đăng ký công ty → trạng thái chờ duyệt (users.duyet, created_at – migration 0020), không cấp phiên. Công ty mẫu B: không có trên DB live (chỉ có trong DB dev cục bộ).
- 09/12/2026 tối: nạp dữ liệu từ file Excel v2 lên live bằng công cụ nạp riêng (nằm NGOÀI git, chạy qua chính API của app nên Kho + Công nợ tự cập nhật, chạy lại không nhân đôi; Excel và số liệu thật không vào git). Code kèm theo: migration 0021 (cột thuế % trên phiếu xuất → công nợ khách gồm GTGT gia công), khoản mục `chi-tra-khach` (hoàn tiền khách = tăng nợ khách) + `chi-rut-nop`/`thu-rut-nop` (chuyển quỹ, không vào lãi lỗ), tiêu hao dây dự kiến theo loại mạ khi SP chưa có định mức, giá vốn gộp nguồn SX + mua về bán lại, giá vốn gia công = kg trả × ĐM lương + điện khi chưa có lệnh gia công.

## Cách làm tiếp
```bash
git clone https://github.com/tnkhp8899-cell/thepxanh-sanxuat.git && cd thepxanh-sanxuat && npm install
npm run api:local            # API 127.0.0.1:3820 (áp migration vào server-node/data)
npm run dev                  # http://127.0.0.1:5190/thepxanh/
SMOKE_PASSWORD='…' npm run check   # cần api:local đang chạy cho smoke
bash /workspace/vps-deploy-thepxanh/git-push.sh && ssh vps vk-deploy thepxanh --dry-run && ssh vps vk-deploy thepxanh
```
Đọc: `AGENTS.md` → file này → `docs/MAP.md` → README của module cần sửa.
