# Tiến độ — Thép Xanh Quản lý sản xuất

Cập nhật mỗi bước. **Không ghi mật khẩu, token, khoá, nội dung `.env`.** Giờ ghi theo Asia/Saigon (UTC+7).

## Link & git
- Live: https://vkwebapp.com/thepxanh/
- Remote 1 (GitHub, private): https://github.com/tnkhp8899-cell/thepxanh-sanxuat — nhánh `master`. Push: `git -c credential.helper='!gh auth git-credential' push`
- Remote 2 (Gitea VPS): https://git.vkwebapp.com/vkwebapp/thepxanh-sanxuat — đẩy bằng `bash /workspace/vps-deploy-thepxanh/git-push.sh` (bundle qua ssh `vps`). Hướng dẫn: `GIT-VPS.md`.
- Sau **mỗi** commit: push cả 2 remote. Trước push: kiểm không có `.env`, `*.sqlite`, mật khẩu thô, khoá. Không ghi đè commit của agent khác (vd `e61210b`).

## Giai đoạn hiện tại
**Đợt 1 — luồng đầu vào → đầu ra + thu chi + lõi đa ngành + cấu hình dự án** (2/12/2026). Xong đợt 1 thì báo anh Phong, rồi làm đợt 2.

## Đã xong
- Khung app, module sản xuất, API `/api/sx/*`, admin seed dạng hash. Menu 2 mục lớn, logo Thép Xanh (deploy 2/12 23:36).
- **Đợt 1:**
  - Migration 0004: NCC, quỹ, phiếu thu chi; `ncc_id` phiếu nhập dây; `don_gia`/`san_luong_id` phiếu TP; `tru_kho` công đoạn; `nganh_id` trên bảng nghiệp vụ; `thuoc_tinh` JSON.
  - Báo sản lượng: chỉ công đoạn `tru_kho` (hoặc báo tổng) mới trừ dây + tính giá vốn; tự nhập kho thành phẩm; lệnh tự chuyển "đang SX".
  - Phiếu xuất TP theo đơn → lấy khách + đơn giá → công nợ khách; phiếu thu giảm công nợ. Phiếu nhập dây có NCC → công nợ NCC; phiếu chi NCC giảm. Sổ quỹ nhiều quỹ.
  - Giao diện **dữ liệu thật** (bỏ dữ liệu mẫu): NCC, Kho dây, Dây gia công, Quy cách/định mức/công đoạn/sản phẩm, Lệnh SX + báo sản lượng + tiến độ, Thành phẩm & giao hàng, Đơn hàng/khách/công nợ, Thu chi, Máy móc, QC, mẫu in. Bộ chung `_shared/crud.tsx`.
  - Ô con sắp theo luồng: Đầu vào / Sản xuất / Đầu ra / Tài chính / Nhân sự & nguồn lực.
  - Lõi đa ngành: `shared/nganh/` (gói `ro-da`), `?nganh=` từ mục lớn, máy chủ kiểm + lọc.
  - Cấu hình dự án: `project.config.json` + `brand/`; mã lõi không ghi cứng tên dự án. `scripts/tao-du-an-moi.mjs` + `docs/CLONE-DU-AN.md`.
  - PBKDF2 máy chủ 100.000 vòng; hash cũ tự nâng khi đăng nhập. Công nhân bị chặn khỏi API quản trị.
  - `npm run check` (tsc + 8 test logic + 31 bước api-smoke + build). `.cursorignore`/`.aiignore`. README mỗi module.

## Đang làm
- Đợt 1 **đã deploy** 3/12/2026 00:05 (Asia/Saigon): live 200, API health 200, migration 0004 áp trên VPS, đăng nhập admin 200, các API mới trả 200 (dữ liệu thật đang trống). Commit `7701e35` trên GitHub + Gitea. Chờ anh Phong xem rồi làm đợt 2.

## Việc tiếp theo
- **Đợt 2 — nhân sự & app nhân viên:** chuyển `server/migrations-nhap/0005_nhan_su.sql` vào migrations; hồ sơ nhân viên; giao việc/nhiệm vụ; app nhân viên `/nv` (đăng nhập SĐT, việc hôm nay, báo sản lượng, vào ca/tan ca GPS, xem công/lương tạm tính, xin ứng tiền) qua `/sx/toi/*`.
- **Đợt 3 — lương & KQKD:** lương theo công + sản lượng (`donGiaCho`), ứng tiền duyệt → trừ lương, chốt bảng lương → `chi-phi-thang.luong` + phiếu chi lương; trang TỔNG QUAN mục lớn = Báo cáo KQKD (doanh thu, giá vốn ĐM + chênh lệch, lãi gộp, sản lượng, tồn dây/TP, công nợ, doanh số theo sale, lương; lọc ngày/tháng/năm, biểu đồ; số thật, không có thì 0).
- **Đợt 4 — giám sát SX đơn giản (anh Phong 2/12 23:56), vào lõi chung:** (1) Kanban lệnh SX theo trạng thái/công đoạn; (2) mã QR cho lệnh SX và cuộn dây/lô vật tư — app nhân viên quét để nhận việc/báo xong/xuất vật tư; (3) màn hình andon xanh/vàng/đỏ theo tiến độ, cảnh báo trễ/thiếu vật tư/máy dừng; (4) OEE đơn giản + tỷ lệ lỗi QC hằng ngày; (5) tồn tối thiểu tự nhắc mua. Ít thao tác, dễ hiểu, ưu tiên điện thoại.
- Trang còn khung mẫu: Tổng quan, Kế hoạch, Giá vốn & báo cáo, Nhân công, Công nhân.
- Treo: 2 file Excel quy trình (chưa có file); mẫu hoá đơn.

## Quyết định của anh Phong
- Live `vkwebapp.com/thepxanh`; VPS API cổng 3821; deploy bằng script, không đụng dữ liệu.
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
SMOKE_PASSWORD='…' npm run check
bash scripts/deploy-vps.sh   # khi anh Phong yêu cầu; cần ssh host "vps"
```
Đọc: `AGENTS.md` → file này → `docs/MAP.md` → README của module cần sửa.
