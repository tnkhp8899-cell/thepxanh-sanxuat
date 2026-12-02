# Tiến độ — Thép Xanh Quản lý sản xuất

Cập nhật mỗi bước. **Không ghi mật khẩu, token, khoá, nội dung `.env`.** Giờ ghi theo Asia/Saigon (UTC+7).

## Link & git
- Live: https://vkwebapp.com/thepxanh/
- Remote 1 (GitHub, private): https://github.com/tnkhp8899-cell/thepxanh-sanxuat — nhánh `master`. Push: `git -c credential.helper='!gh auth git-credential' push`
- Remote 2 (Gitea VPS): https://git.vkwebapp.com/vkwebapp/thepxanh-sanxuat — đẩy bằng `bash /workspace/vps-deploy-thepxanh/git-push.sh` (bundle qua ssh `vps`). Hướng dẫn: `GIT-VPS.md`.
- Sau **mỗi** commit: push cả 2 remote. Trước push: kiểm không có `.env`, `*.sqlite`, mật khẩu thô, khoá. Không ghi đè commit của agent khác (vd `e61210b`).

## Giai đoạn hiện tại
**Đợt 2 — nhân sự tầng chung + app nhân viên + đối chiếu Excel xưởng** (3/12/2026). Thứ tự anh Phong duyệt: đợt 2 → 3 → giám sát → Kanban/QR/andon/OEE; báo sau mỗi đợt.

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

## Đang làm
- **Đợt 2 đã deploy** 3/12/2026 00:34 (Asia/Saigon) bằng `vk-deploy thepxanh` (commit `3764dfe`): health 200, migration 0005–0007 áp trên VPS, đăng nhập admin 200; live có 27 mã dây, 148 quy cách, 138 mã SP, 4 ĐM CP. Sao lưu DB trước deploy: `/var/backups/thepxanh-sx/db-*-truoc-dot2.sqlite`. Chờ anh Phong xem rồi làm đợt 3.

## Việc tiếp theo
- **Đợt 3 — lương & KQKD & đầu tư:** trang Lương (bảng tạm tính theo bộ phận/kiểu lương, khoản thưởng/phạt, CHỐT lương → `sx_bang_luong` + khoá tháng + phiếu chi lương tự động), duyệt ứng tiền (duyệt/từ chối/đã chi → phiếu chi, trừ lương), Tổng quan KQKD (toàn công ty + từng mảng, theo LAI_LO Excel: DT, giá vốn ĐM, lãi gộp, chênh lệch lương+điện, CP…; lọc ngày/tháng/năm; số thật), Quản lý đầu tư (vốn, khấu hao (vốn − thu hồi)/số tháng, ROI, hoàn vốn, % thu hồi, xanh/vàng/đỏ). Nhập khẩu/Sale khung nếu kịp.
- **Đợt giám sát (anh Phong duyệt 3/12 00:15):** (1) màn hình chỉ huy 6–8 chỉ số xanh/vàng/đỏ; (2) cảnh báo tự động trong app (Zalo sau); (3) duyệt nhiều cấp: chi tiền, ứng lương, giảm giá, xuất kho vượt mức — dùng `sx_duyet` + cột `duyet`; (4) màn xem nhật ký (đã ghi từ đợt 2); (5) dây thực tế vs định mức theo lệnh, lệch nhiều báo đỏ. Kèm 113 cảnh báo nhập liệu của Excel (âm dây, lệch kg > 2%…). Sao lưu DB hằng ngày vào `/var/backups/thepxanh-sx` (vk-health đang báo thiếu).
- **Đợt Kanban/QR/andon/OEE:** Kanban lệnh, QR lệnh + cuộn dây, andon, OEE (Excel có giờ làm/giờ dừng/lý do dừng) + tỷ lệ lỗi QC, tồn tối thiểu nhắc mua.
- Ô nhập chờ anh điền (Cài đặt): đơn giá sản lượng, BHXH, giờ ca, toạ độ xưởng, hoá đơn điện tử; quy cách lưới hàn đã có 46 từ Excel.

## Deploy (từ đợt 2)
- Cách chuẩn VPS: push Gitea → `ssh vps vk-deploy thepxanh --dry-run` → `ssh vps vk-deploy thepxanh`; hoàn tác `ssh vps vk-deploy rollback thepxanh`. Đọc `/workspace/VPS-HUONG-DAN-CHUNG.md`, `ssh vps cat /root/HE-THONG.md`.
- Cách cũ (dự phòng): `bash scripts/deploy-vps.sh` (build ở box, rsync). vk-deploy khớp cấu hình (base /thepxanh/, cổng 3821, dữ liệu /var/lib/thepxanh-sx không đụng) nên không dùng cách cũ nữa.
- Trước migration sửa dữ liệu: sao lưu `sqlite3 /var/lib/thepxanh-sx/db.sqlite ".backup /var/backups/thepxanh-sx/…"` (chmod 600).

## Quyết định của anh Phong
- Live `vkwebapp.com/thepxanh`; VPS API cổng 3821, dữ liệu `/var/lib/thepxanh-sx`; deploy bằng `vk-deploy` (không đụng dữ liệu, có rollback). Bí mật ở `/etc/thepxanh-sx/*.env` chmod 600.
- Hai tầng: chung (nhân sự, khách, NCC, thu chi, danh mục, KQKD, đầu tư) + mảng (Rọ đá, Nhập khẩu, Sale). Chưa có thông tin thì làm ô nhập trong Cài đặt.
- Excel xưởng là chuẩn công thức (khớp số khi chạy song song); dữ liệu riêng của khách không nạp lên live khi chưa chắc.
- Menu: Tổng quan + Sản Xuất Rọ Đá; sau thêm Nhập khẩu, Sale bán hàng (chưa hiện). Cài đặt ở menu tài khoản.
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
