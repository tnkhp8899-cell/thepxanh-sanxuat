# Tiến độ — Thép Xanh Quản lý sản xuất

Cập nhật mỗi bước. **Không ghi mật khẩu, token, khoá, nội dung `.env`.** Giờ ghi theo Asia/Saigon (UTC+7).

## Link & git
- Live: https://vkwebapp.com/thepxanh/
- Remote 1 (GitHub, private): https://github.com/tnkhp8899-cell/thepxanh-sanxuat — nhánh `master`. Push: `git -c credential.helper='!gh auth git-credential' push`
- Remote 2 (Gitea VPS): https://git.vkwebapp.com/vkwebapp/thepxanh-sanxuat — đẩy bằng `bash /workspace/vps-deploy-thepxanh/git-push.sh` (bundle qua ssh `vps`). Hướng dẫn: `GIT-VPS.md`.
- Sau **mỗi** commit: push cả 2 remote. Trước push: kiểm không có `.env`, `*.sqlite`, mật khẩu thô, khoá. Không ghi đè commit của agent khác (vd `e61210b`).

## Giai đoạn hiện tại
**Đợt 3 — lương, ứng, KQKD theo MẢNG, đầu tư, nhập khẩu, phân quyền chi tiết** (3/12/2026). Thứ tự anh Phong duyệt: 2 → 3 → giám sát → Hồ sơ pháp lý → Thuế → Kanban/QR/andon/OEE → đợt cuối (6 mục); deploy + báo sau mỗi đợt.

## Đã xong
- Khung app, API `/api/sx/*`, admin seed dạng hash, logo Thép Xanh (2/12).
- **Đợt 1** (deploy 3/12 00:05): đầu vào → đầu ra nối API thật, NCC + thu chi + công nợ, lõi đa ngành `shared/nganh/`, `project.config.json` + clone, PBKDF2 100k, `npm run check`.
- **Đợt 2** (3/12):
  - Hai tầng: TẦNG CHUNG (Nhân sự; Đối tác & tài chính: khách, NCC, thu chi, danh mục mã hàng, tham số) + TẦNG MẢNG (Sản Xuất Rọ Đá; Nhập khẩu/Sale chưa bật).
  - Menu bên dạng **accordion** (`src/apps/owner/SideNav.tsx`): bấm mở/thu, nhớ trạng thái (localStorage), tự mở nhóm đang xem, dùng cả trên điện thoại.
  - Migration 0005: nhân viên (bộ phận, mảng, kiểu lương sx/cố định/sale), ca, xưởng, giao việc, chấm công, đơn giá SL, khoản lương, ứng tiền, bảng lương, kỳ lương, cấu hình, đầu tư (bảng sẵn cho đợt 3).
  - Trang: Hồ sơ nhân viên (+ tạo tài khoản app theo SĐT), Giao việc, Chấm công, Ca/xưởng/đơn giá/cấu hình lương (nút “Đặt vị trí hiện tại làm xưởng”), Khách hàng, Danh mục mã hàng chung, Tham số & hoá đơn.
  - **App nhân viên `/nv`**: vào ca/tan ca (giờ máy chủ + GPS, cờ muộn/sớm/xa xưởng/không GPS), việc hôm nay (nhận/xong), báo sản lượng/kg, lương tạm tính, xin ứng. `/driver` → `/nv`.
  - Migration 0006: **nhật ký thao tác** `sx_nhat_ky` (chỉ ghi thêm, trigger chặn sửa/xoá) — đã ghi mọi tạo/sửa/xoá + chấm công, SL, thu chi, ứng; bảng duyệt chung `sx_duyet` + cột `duyet` trên thu chi/đơn hàng/phiếu dây. `GET /sx/nhat-ky` (chỉ giám đốc).
  - **Excel xưởng (chú Linh)** → `docs/PHAN-TICH-EXCEL.md`. Migration 0007 nạp danh mục cấu hình (27 mã dây, 148 quy cách, 187 định mức, 138 mã SP, ĐM CP theo nhóm, 4 máy), sửa mã loại mạ, kg TP = SL × kg/SP, trừ dây đúng loại mạ SP, ĐM CP theo nhóm (+ tem/dầu), gia công tính ĐM CP.
  - Server tách file: `db.js`, `kho.js`, `thu-chi.js`, `nhan-su.js`, `audit.js` (mỗi file < 200 dòng).
  - `npm run check`: tsc + 18 test logic (có ví dụ Excel VD01/VD03) + 47 bước api-smoke + build.

- **Đợt 3 đã deploy** 3/12 01:25 (Asia/Saigon), `vk-deploy thepxanh` commit `0413846`: health 200, migration 0008 áp trên VPS, API chặn khi chưa đăng nhập (401). Sao lưu DB trước: `/var/backups/thepxanh-sx/db-20261202-1825-truoc-dot3.sqlite`; bản live cũ: `/var/backups/vk-deploy/thepxanh/20261203-012550-3764dfe.tar.gz`. Hoàn tác: `vk-deploy rollback thepxanh`.
  - **MẢNG (business unit)**: Rọ đá (làm chung đối tác) / Nhập khẩu (riêng) / Sale; NV (tỷ lệ chia công/lương), thu chi, quỹ, kho, đơn, công nợ, đầu tư gắn mảng; dữ liệu cũ gán Rọ đá (migration 0008). Máy chủ lọc theo mảng ở mọi API (`server/pham-vi.js`); chi phí chung phân bổ theo % (Cài đặt chung › Mảng & chia lãi); vai trò **Đối tác** chỉ xem báo cáo Rọ đá + chia lãi theo tỷ lệ góp vốn (tỷ lệ để trống chờ anh nhập).
  - **Phân quyền chi tiết**: trang Phân quyền (chỉ chủ), 7 vai trò mẫu + tự tạo, ma trận mục × Xem/Thêm/Sửa/Xoá/Duyệt, quyền đặc biệt (xem lương, xem giá vốn, sửa NV bán trên đơn, khoá sổ, xem chia lãi), phạm vi mảng theo vai trò/người; menu ẩn mục không quyền, máy chủ chặn mọi API, ẩn cột lương/giá vốn.
  - **Tài khoản**: nhập hàng loạt (dán từ Excel; mật khẩu ban đầu ngẫu nhiên sinh ngay trên máy của chủ, chỉ hiện 1 lần, không lưu), bắt đổi mật khẩu lần đầu, chủ đặt lại mật khẩu.
  - **Lương** (tạm tính, thưởng/phạt, CHỐT → bảng lương + phiếu chi lương, mở lại), **ứng tiền** (duyệt → chi → trừ lương), **khoá sổ tháng** (chủ, Giám đốc, Kế toán), **KQKD** toàn công ty + từng mảng (số thật, thiếu = 0), **đầu tư** (khấu hao, ROI, % thu hồi, hoàn vốn, xanh/vàng/đỏ), **lô nhập khẩu** (giá vốn lô → nhập kho TP), sổ gia công đầy đủ (thiếu/dư, chặn trả vượt).
  - Trang chủ mọi nhóm: thẻ chỉ số thật xanh/vàng/đỏ + nút danh sách gọn; Tổng quan bỏ dữ liệu mẫu. Menu theo thứ tự anh Phong, accordion một nhóm. Thông báo trong app từ thẻ chỉ số (`/sx/thong-bao`). Tắt AI.
  - Sao lưu CSDL VPS hằng ngày 02:00, giữ 14 bản (`scripts/vps/`, timer đang chạy).
  - Kiểm thử: 23 test logic + 114 bước API (api-smoke, api-smoke-3, api-smoke-mang). Ảnh: `docs/screens/30-…44-*.png`.

## Đang làm
- Chờ anh Phong xem đợt 3 + nhập tỷ lệ góp vốn / % phân bổ; tiếp theo: đợt giám sát.

## Việc tiếp theo
- **Đợt giám sát:** màn chỉ huy 6–8 chỉ số; cảnh báo trong app (Zalo sau); duyệt NHIỀU CẤP (chi tiền, ứng, giảm giá, xuất kho vượt) trên `sx_duyet` (cột `cap`, `cap_can`, `lich_su` JSON, `trang_thai`) + cột `duyet` của chứng từ; màn xem nhật ký `sx_nhat_ky` (không xoá/sửa được — trigger); dây thực tế vs định mức theo lệnh (lệch → đỏ); 113 cảnh báo nhập liệu Excel.
- **Hồ sơ pháp lý & an toàn** (sau giám sát, gần đợt thuế) — KHÔNG trùng mục: kiểm định thiết bị → Máy móc; BHXH/BHYT/BHTN, HĐLĐ (hạn, báo tăng/giảm), khám sức khoẻ, huấn luyện/thẻ an toàn → hồ sơ NV; điện (chỉ số tháng, chi phí theo SL, nối đất) → Chi phí/Định mức; cấp phát BHLĐ, sổ tai nạn → Kho/Nhân sự. Module Hồ sơ pháp lý chỉ: PCCC (phương án, đội, bình, diễn tập), giấy tờ công ty, môi trường + trang tổng hợp hạn (chỉ đọc) gom mọi module. Danh mục nhóm cấu hình được; file đính kèm lưu VPS; ngày cấp/hết hạn, người phụ trách, nhắc trước 30 ngày qua thông báo.
- **Đợt Thuế** (sau giám sát): (1) xuất file bán ra / mua vào / lương cho phần mềm kế toán – hoá đơn (MISA / Fast / khác, cấu hình); (2) VAT tạm tính tháng/quý = ra − vào; (3) TNCN + BHXH theo cấu hình lương. KHÔNG làm tờ khai thuế.
- **Đợt Kanban/QR/andon/OEE:** Kanban lệnh, QR lệnh + cuộn dây, andon, OEE (giờ làm/dừng/lý do) + lỗi QC, tồn tối thiểu nhắc mua.
- **Đợt cuối (6 mục):** (1) báo giá/hợp đồng PDF → chuyển thành đơn; (2) xe giao hàng: chuyến, cước, xăng tính vào đơn (tự viết, không dùng dữ liệu app xe); (3) tài sản & khấu hao nối Quản lý đầu tư; (4) hồ sơ/tài liệu theo đơn/khách (file trên VPS); (5) sao lưu/khôi phục — đã làm đợt 3; (6) ngân sách/mục tiêu tháng vs thực tế.
- Ô nhập chờ anh điền (Cài đặt): đơn giá sản lượng, BHXH, giờ ca, toạ độ xưởng, hoá đơn điện tử, **% phân bổ chi phí chung, tỷ lệ góp vốn Rọ đá**.

## Deploy (từ đợt 2)
- Cách chuẩn VPS: push Gitea → `ssh vps vk-deploy thepxanh --dry-run` → `ssh vps vk-deploy thepxanh`; hoàn tác `ssh vps vk-deploy rollback thepxanh`. Đọc `/workspace/VPS-HUONG-DAN-CHUNG.md`, `ssh vps cat /root/HE-THONG.md`.
- Cách cũ (dự phòng): `bash scripts/deploy-vps.sh` (build ở box, rsync). vk-deploy khớp cấu hình (base /thepxanh/, cổng 3821, dữ liệu /var/lib/thepxanh-sx không đụng) nên không dùng cách cũ nữa.
- Trước migration sửa dữ liệu: sao lưu `sqlite3 /var/lib/thepxanh-sx/db.sqlite ".backup /var/backups/thepxanh-sx/…"` (chmod 600).

## Quyết định của anh Phong
- Live `vkwebapp.com/thepxanh`; VPS API cổng 3821, dữ liệu `/var/lib/thepxanh-sx`; deploy bằng `vk-deploy` (không đụng dữ liệu, có rollback). Bí mật ở `/etc/thepxanh-sx/*.env` chmod 600.
- Hai tầng: chung (nhân sự, khách, NCC, thu chi, danh mục, KQKD, đầu tư) + mảng (Rọ đá, Nhập khẩu, Sale). Chưa có thông tin thì làm ô nhập trong Cài đặt.
- **Mảng = đơn vị kinh doanh** (3/12 01:03): Rọ đá chung đối tác, Nhập khẩu riêng; lãi lỗ, quyền, dữ liệu tách theo mảng; Đối tác chỉ xem Rọ đá + chia lãi. Không làm trùng mục (AGENTS.md mục 9).
- Mặc định chờ anh xác nhận (ô cấu hình): hoa hồng tính khi THU tiền, 26 ngày công chuẩn, quản đốc không xem lương, chỉ chủ/Giám đốc/Kế toán khoá sổ. Kho dây theo từng mã (đk + mạ), dây gia công sổ riêng từng khách × mã.
- Excel xưởng là chuẩn công thức (khớp số khi chạy song song); dữ liệu riêng của khách không nạp lên live khi chưa chắc.
- Menu: Tổng quan, Nhân sự, Tài chính, Thuế & hoá đơn, Sale, Nhập khẩu, Kho chung, Hồ sơ pháp lý, Sản Xuất Rọ Đá, Cài đặt chung (cuối); accordion một nhóm.
- Mọi thứ rọ đá trong mục lớn Sản Xuất Rọ Đá; xây thành hệ thống liền mạch đầu vào → đầu ra, module liên kết.
- Lõi SX dùng chung + gói cấu hình theo ngành; dự án tách được (clone nhanh).
- Tái dùng `/workspace/fleetpro` (chỉ đọc) cho chấm công/lương/ứng tiền; bỏ phần không dùng (tài khoản ngân hàng/VietQR, KPI lái xe, ảnh selfie).
- Tối ưu token: AGENTS/TIEN-DO/MAP < 150 dòng; file code < 300 dòng khi hợp lý; README ngắn mỗi module.

## Cách làm tiếp
```bash
git clone https://github.com/tnkhp8899-cell/thepxanh-sanxuat.git && cd thepxanh-sanxuat && npm install
npm run api:local            # API 127.0.0.1:3820 (áp migration vào server-node/data)
npm run dev                  # http://127.0.0.1:5190/thepxanh/
SMOKE_PASSWORD='…' npm run check   # cần api:local đang chạy cho smoke
bash /workspace/vps-deploy-thepxanh/git-push.sh && ssh vps vk-deploy thepxanh --dry-run && ssh vps vk-deploy thepxanh
```
Đọc: `AGENTS.md` → file này → `docs/MAP.md` → README của module cần sửa.
