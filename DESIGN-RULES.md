# MANAGER CAR (FleetPro): RÀNG BUỘC THIẾT KẾ (BẮT BUỘC)

> Phiên bản 1.0, 26/11/2026. Tài liệu nội bộ, áp dụng cho **mọi màn hình** của app lái xe (`src/apps/driver`), web chủ xe (`src/apps/owner`, `src/modules/*`) và trang đăng nhập/bảng giá (`src/pages`).
> Viết dựa trên token và component **đang có** trong `src/index.css`, `src/ui/theme.css`, `src/ui/ops.css`, `src/ui/studio.css`, `src/ui/kit.tsx`, `src/ui/ops.tsx`, `src/core/format.ts`.
> Từ khóa: **BẮT BUỘC (MUST)** là không được vi phạm, PR vi phạm bị chặn. **NÊN (SHOULD)** thì được làm khác nếu ghi lý do trong PR. **KHÔNG ĐƯỢC (MUST NOT)** là cấm.

---

## 0. Nguyên tắc chung

1. **BẮT BUỘC** dùng token (biến CSS / lớp Tailwind theo `@theme`) thay cho giá trị cứng. Màu, cỡ chữ, bo góc, đổ bóng, z-index mới **KHÔNG ĐƯỢC** viết dạng tùy ý (`bg-[#...]`, `text-[13px]`, `z-[999]`) trong code mới.
2. **BẮT BUỘC** tái sử dụng component có sẵn trước khi tạo mới: `Sheet`, `Toggle`, `Slider`, `HoldButton`, `ErrorState`/`ErrorBoundary`, `Group`/`Row`, `toast`/`ToastHost`, `Photo` (kit.tsx), `Empty` (ops.tsx), lớp `.card .input .btn-* .icon-btn .seg .tabs .pill-* .tbl .glass`.
3. **BẮT BUỘC** mỗi màn hình đều chạy được ở cả 3 chế độ: **Sáng**, **Tối** (`html.dark`) và **Người cao tuổi** (`html.elder`).
4. **Hiện trạng (nợ kỹ thuật, ghi nhận 26/11/2026)**: khoảng 1.270 giá trị Tailwind tùy ý, 105 màu hex tùy ý trong TSX, 25 cỡ chữ khác nhau (8,5px đến 28px). Không bắt sửa hết ngay, nhưng áp dụng **luật bánh cóc**: số lượng **KHÔNG ĐƯỢC tăng** qua mỗi PR (xem §13).

---

## 1. Design tokens

### 1.1 Màu: vai trò và độ tương phản

Nguồn: `@theme` trong `src/index.css`, `:root`/`html.dark` trong `src/ui/theme.css`, `--ok/--warn/--bad` trong `theme.css` (khối "Nghiệp vụ vận tải").

| Vai trò | Token | Sáng | Tối | Dùng cho | Tương phản (đã đo) |
|---|---|---|---|---|---|
| Nền trang | `--color-bg` / `bg-bg` | `#f3f5f9` | `#06101f` | nền app | |
| Bề mặt | `--surface` | `#ffffff` | `#0d1a2e` | thẻ, sheet, ô nhập | |
| Bề mặt 2 | `--surface-2` | `#f6f8fc` | `#12223a` | hover hàng, đầu bảng | |
| Chữ chính | `--color-ink` / `text-ink` | `#10223f` | `#e6edf7` | tiêu đề, nội dung | 15,9:1 trên trắng; 14,8:1 trên surface tối ✅ |
| Chữ phụ | `--color-muted` / `text-muted` | `#5b6577` | `#9aa7ba` | mô tả, nhãn phụ | 5,9:1 trên trắng; 5,4:1 trên bg; 7,2:1 tối ✅ |
| Thương hiệu tối | `--color-navy` | `#0b2a5b` | `#071226` | thanh bên, header, `theme-color` | chữ trắng 14,0:1 ✅ |
| Chính (hành động) | `--color-primary` / `text-primary` | `#1d5fe0` | chữ `#7aa7ff` (ghi đè `html.dark .text-primary`) | nút chính, link, focus | trắng trên primary 5,6:1 ✅; **primary trên surface tối chỉ 3,1:1, KHÔNG ĐƯỢC dùng làm màu chữ ở nền tối** |
| Nhấn (cam) | `--color-accent` | `#f57c1f` | | **chỉ trang trí/biểu tượng lớn** | **2,7:1, KHÔNG ĐƯỢC làm màu chữ hay nền chữ trắng** |
| Nút nhấn | `.btn-accent` | nền `#c2510c` | | nút cam có chữ | trắng 4,7:1 ✅ |
| Thành công | `--ok` | `#15803d` | `#4ade80` | trạng thái đạt, đã duyệt | 5,0:1 / 10,0:1 ✅ |
| Cảnh báo | `--warn` | `#b45309` | `#fbbf24` | sắp hết hạn, chờ | 5,0:1 / 10,4:1 ✅ |
| Lỗi/nguy hiểm | `--bad` | `#b91c1c` | `#f87171` | lỗi, xóa, quá hạn | 6,5:1 / 6,3:1 ✅ |
| Viền | `--color-line` | `#e3e7ee` | `rgba(180,220,255,.12)` | chia tách trang trí | 1,24:1 (chỉ trang trí) |
| Viền ô nhập | `--input-line` | `#d5dbe5` | `rgba(180,220,255,.2)` | viền `.input` | **1,39:1, chưa đạt WCAG 1.4.11 (cần ≥ 3:1)**, xem §1.1.4 |

Quy tắc:
1. **BẮT BUỘC** chữ thường ≥ **4,5:1**, chữ lớn (≥ 18,66px đậm hoặc ≥ 24px) ≥ **3:1**, viền/biểu tượng mang nghĩa ≥ **3:1** (WCAG 2.2 AA 1.4.3, 1.4.11). Kiểm ở **cả sáng lẫn tối**.
2. **BẮT BUỘC** màu trạng thái chỉ dùng `--ok / --warn / --bad` (hoặc `.pill-ok/.pill-warn/.pill-bad/.pill-info/.pill-mute`). **KHÔNG ĐƯỢC** thêm sắc đỏ/xanh lá mới. Hiện code dùng song song `#dc2626 #d9262c #e0262d #ef4444 #b91c1c` (đỏ) và `#16a34a #22a447 #15803d` (xanh lá). Khi sửa màn nào thì gộp về token ở màn đó.
3. **KHÔNG ĐƯỢC** truyền tải thông tin **chỉ bằng màu** (WCAG 1.4.1): trạng thái phải kèm chữ hoặc biểu tượng (ví dụ `pill` có chữ "Quá hạn").
4. **Ô nhập**: viền `.input` **BẮT BUỘC** đạt ≥ 3:1 so với nền khi đụng tới (đề xuất `--input-line: #8a94a6` sáng, khoảng 3,1:1; tối `rgba(180,220,255,.38)`). Trong lúc chưa đổi, ô nhập **BẮT BUỘC** có nhãn hiển thị phía trên để không phụ thuộc viền.
5. **Màu nhóm biểu tượng** (`Row color=`, `.kpi-ic --c`) chỉ được lấy từ bảng màu danh mục sau (khớp các hex đang dùng nhiều nhất): `#1d6ff2` xanh dương, `#16a34a` xanh lá, `#ea580c` cam, `#7c3aed` tím, `#0f766e` xanh ngọc, `#dc2626` đỏ, `#0891b2` lam, `#db2777` hồng, `#64748b` xám. **BẮT BUỘC** đưa vào một hằng `CAT_COLORS` trong `src/ui/` rồi import, không gõ hex tại chỗ. Biểu tượng trắng trên các nền này: `#16a34a` chỉ 3,3:1, chấp nhận vì là **biểu tượng ≥ 18px** (ngưỡng 3:1). **KHÔNG ĐƯỢC** đặt chữ nhỏ trắng lên `#16a34a`.
6. **Chế độ tối**: `src/ui/dark-gen.css` sinh tự động (`python3 tools/gen_dark.py`) từ các lớp `bg-[#hex]`. Nếu buộc phải thêm màu tùy ý thì **BẮT BUỘC** chạy lại script và commit file sinh ra. Cách đúng là dùng token có sẵn biến `html.dark`.
7. **Bản đồ tối**: giữ bộ lọc đảo màu nền bản đồ (`html.dark .maplibregl-canvas`). Điểm xe/marker **BẮT BUỘC** là phần tử riêng, không bị đảo màu.

### 1.2 Khoảng cách: thang 4px

- **BẮT BUỘC** khoảng cách theo bội số 4px của Tailwind: `0.5(2px)` chỉ cho chi tiết rất nhỏ, `1(4) 1.5(6) 2(8) 2.5(10) 3(12) 4(16) 5(20) 6(24) 8(32) 10(40) 12(48)`.
- Hiện dùng nhiều nhất: `gap-2`, `mt-3`, `gap-3`, `p-3`, `px-3`, `py-2`. Giữ đó làm **mặc định**:
  - Trong thẻ: `p-3` (di động), `p-4` (≥ `lg`).
  - Giữa các thẻ/nhóm: `gap-3` hoặc `mt-3`.
  - Giữa biểu tượng và chữ: `gap-2` (nút), `gap-3` (hàng `Row`).
  - Lề màn hình di động: `px-3` hoặc `px-4`. Từ `lg` trở lên `px-6`.
- **KHÔNG ĐƯỢC** dùng `p-[9px]`, `mt-[7px]`... trong code mới. Ngoại lệ duy nhất là căn chỉnh quang học cho biểu tượng, ghi chú `/* optical */`.

### 1.3 Cỡ chữ (thang chữ)

Font: **Be Vietnam Pro** (400/600/700/800, tự host `src/fonts`, `font-display: swap`). **KHÔNG ĐƯỢC** thêm font khác hay tải font từ CDN.

Đề xuất gộp 25 cỡ hiện có về **8 bậc**. **BẮT BUỘC** khai báo trong `@theme` (`src/index.css`) khi bắt đầu chuẩn hóa:

```css
@theme {
  --text-2xs: 11px;   --text-2xs--line-height: 1.35;  /* nhãn nhóm, badge (thay 9–11,5px) */
  --text-xs: 12px;    --text-xs--line-height: 1.4;    /* phụ chú, mô tả hàng (thay 12, 12,5px) */
  --text-sm: 13px;    --text-sm--line-height: 1.45;   /* bảng, chữ phụ (thay 13, 13,5px) */
  --text-base: 14px;  --text-base--line-height: 1.5;  /* nội dung mặc định (thay 14, 14,5px) */
  --text-md: 15px;    --text-md--line-height: 1.5;    /* tiêu đề thẻ, nút lớn */
  --text-lg: 18px;    --text-lg--line-height: 1.35;   /* tiêu đề sheet/màn (thay 16–19px) */
  --text-xl: 22px;    --text-xl--line-height: 1.25;   /* tiêu đề trang (thay 20–24px) */
  --text-2xl: 28px;   --text-2xl--line-height: 1.2;   /* số KPI lớn (thay 26–28px) */
}
```

Quy tắc:
1. **KHÔNG ĐƯỢC** dùng chữ < **11px** (đang có 8,5 / 9 / 9,5 / 10 / 10,5px: sửa dần khi đụng tới).
2. **BẮT BUỘC** ô nhập ≥ **16px** trên màn chạm/nhỏ (đã có luật `!important` trong `index.css`, không được gỡ). Mục đích là tránh iOS tự phóng to.
3. **BẮT BUỘC** số tiền, số km, biển số trong bảng/KPI dùng `tabular-nums`.
4. Chế độ **Người cao tuổi** (`elder-gen.css`) tăng chữ khoảng 1,22 lần. Cỡ chữ mới thêm vào thang **BẮT BUỘC** có dòng tương ứng trong `elder-gen.css`, hoặc dùng token để tự co giãn.
5. Độ đậm chỉ dùng 400 (thường), 600 (nhấn, nút), 700 (tiêu đề), 800 (số KPI, logo).

### 1.4 Bo góc

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--r-ctl` | 10px | nút, ô nhập, `.btn-*`, `.input` |
| `--r-card` | 12px | `.card`, `.tabs`, `.kpi-ic`, `.seg` |
| `rounded-xl` | 12px | mục menu, nút chọn |
| `rounded-2xl` | 16px | menu nổi, toast, ô biểu tượng `ErrorState` |
| 24px | | `.sheet` (24px 24px 0 0 trên di động, 24px khi ≥ md) |
| `rounded-full` | 999px | pill, avatar, công tắc, chấm |

**KHÔNG ĐƯỢC** dùng `rounded-[Npx]` mới. `.icon-btn` 14px là ngoại lệ đã có.

### 1.5 Đổ bóng

| Token | Dùng cho |
|---|---|
| không bóng, viền `--color-line` | `.card` mặc định |
| `0 1px 3px rgba(16,34,63,.15)` | mục đang chọn trong `.seg` |
| `.btn-primary` (bóng màu primary) | chỉ nút chính |
| `--shadow-pop` | `.glass`, menu nổi, popover |
| `0 -10px 40px -12px rgba(5,12,25,.35)` | `.sheet` |

**BẮT BUỘC** chế độ tối dùng bóng tối hơn hoặc viền sáng mờ (đã có trong `theme.css`). **KHÔNG ĐƯỢC** thêm `shadow-[...]` tùy ý mới. Nếu cần bậc mới thì thêm biến `--shadow-*` vào `theme.css`.

### 1.6 Z-index (thang cố định)

Hiện có `z-10 z-30 z-40 z-50 z-[60] z-[80] z-[999] z-[1000] z-[1] 9999`, không có quy ước. **BẮT BUỘC** từ nay chỉ dùng các bậc sau, khai báo trong `theme.css`:

```css
:root {
  --z-base: 1;        /* nhãn nổi trong thẻ, marker */
  --z-sticky: 10;     /* đầu bảng sticky, thanh lọc */
  --z-header: 30;     /* header app, tab bar dưới */
  --z-nav: 40;        /* thanh bên, ngăn kéo */
  --z-dropdown: 60;   /* menu nổi (ThemeButton), popover */
  --z-sheet: 70;      /* .sheet-wrap, modal */
  --z-toast: 80;      /* ToastHost */
  --z-system: 1000;   /* banner cập nhật PWA/APK, lớp gợn sóng .rip-layer */
}
```

Dùng trong TSX: `z-(--z-sheet)` (cú pháp Tailwind 4). **KHÔNG ĐƯỢC** dùng `z-[999]`, `z-[9999]` mới.

---

## 2. Component (BẮT BUỘC)

## 2.0 Gọn (anh Phong 3/12 — "làm gọn đi") — ƯU TIÊN hơn số đo cũ ở 2.1/2.2
- Nút `.btn-md` 36px, `.btn-sm` 30px (trong bảng 26px); vùng chạm bù bằng `::after`. Ô nhập 36px (chữ vẫn 16px trên màn chạm). Tab 30px. Bảng: ô 4×8px, chữ 12.5px. Chế độ Người cao tuổi giữ cỡ lớn.
- Mỗi trang **tối đa 4 thẻ KPI** (`StatRow`, `ChiSoGrid` dùng `chiaThe`): thẻ **đỏ rồi vàng luôn lên đầu**, thẻ thứ 5 trở đi + "Cần xử lý" gom vào nút **Xem thêm** (nút đỏ khi có thẻ đỏ bị gom). Điện thoại: 2 cột.
- Thẻ KPI: viền trái 3px, số 17–19px, nhãn/phụ 1 dòng (cắt, xem đủ khi rê chuột).
- Text hướng dẫn: dùng `<Note>` (`src/ui/Note.tsx`) — 1 dòng mờ, bấm mở. Không viết đoạn giải thích dài trên trang.
- Tiêu đề đầu trang = nhãn ngắn của mục (tiêu đề dài chỉ ở tooltip).

### 2.1 Nút
| Loại | Lớp | Cao tối thiểu | Khi nào |
|---|---|---|---|
| Chính | `.btn-primary .btn-md` | 44px (elder 56px) | **tối đa 1 nút chính/màn hoặc sheet** |
| Phụ | `.btn-ghost .btn-md` | 44px | hủy, thao tác phụ |
| Nhỏ | `.btn-sm` | 36px nhìn thấy, vùng chạm 44px qua `::after` | thanh công cụ bảng, lọc |
| Nguy hiểm | `.btn-danger` | 44px | xóa, khóa. **Không hoàn tác được thì BẮT BUỘC** dùng `HoldButton` (giữ 1 giây) hoặc xác nhận 2 bước |
| Biểu tượng | `.icon-btn` | 44×44 (elder 52) | **BẮT BUỘC** có `aria-label` tiếng Việt |
| Nhấn (cam) | `.btn-accent` | 44px | chỉ CTA bán hàng/bảng giá |

- **BẮT BUỘC** `type="button"` cho mọi `<button>` không phải submit.
- **BẮT BUỘC** khi đang xử lý: `disabled` + `aria-busy="true"` + chữ đổi ("Đang lưu…"). Không cho nhấn 2 lần.
- Phản hồi chạm: chỉ **tối nền / lún 1px** (đã có). **KHÔNG ĐƯỢC** dùng `scale` trên khung có chữ (làm nhòe chữ, xem ghi chú trong `index.css`).
- Nút chính trên di động ở màn nhập liệu **NÊN** dính đáy (`sticky bottom-0` + `.safe-bottom`).

### 2.2 Ô nhập / form
- **BẮT BUỘC** dùng `.input` (cao ≥ 44px, elder 54px), mỗi ô có `<label>` hiển thị (không chỉ placeholder). Nếu buộc ẩn nhãn thì dùng `aria-label`.
- **BẮT BUỘC** đúng `type`/`inputMode`: số tiền `inputMode="numeric"`, SĐT `type="tel"`, biển số `autoCapitalize="characters"`, ngày `type="date"`.
- **BẮT BUỘC** lỗi hiển thị ngay dưới ô, màu `--bad` + biểu tượng, nối bằng `aria-describedby` và `aria-invalid="true"`. Lỗi phải nói **nguyên nhân và cách sửa** (giống `explainError`).
- **BẮT BUỘC** giữ cổng "form đang sửa / bản ghi chưa đồng bộ" trước khi cập nhật SW (`src/pwa/UpdateManager.tsx`). Form mới phải đăng ký trạng thái "dirty" theo cơ chế hiện có.
- Công tắc dùng `Toggle` (`role="switch"`). Thanh trượt dùng `Slider`. Chọn 2 đến 4 lựa chọn dùng `.seg`. Chọn ngân hàng dùng `BankPicker`.

### 2.3 Thẻ (card)
- **BẮT BUỘC** `.card` (nền `--surface`, viền `--color-line`, bo `--r-card`). Thẻ bấm được phải là `<button>` hoặc `<a>` (không `div onClick`).
- KPI dùng `.kpi` + `.kpi-ic` (40×40, `--c` lấy từ `CAT_COLORS`). Số dùng `tabular-nums` và định dạng `vnd/trieu/num` (§9).

### 2.4 Danh sách và bảng
- **Di động (< `lg`)**: **BẮT BUỘC** hiển thị dạng **danh sách thẻ/hàng** (`Group`/`Row`, `min-height` 56px, elder 68px). **KHÔNG ĐƯỢC** bắt người dùng cuộn ngang bảng rộng làm cách xem chính.
- **Máy tính (≥ `lg`)**: dùng `.tbl` trong `.tbl-wrap`, đầu bảng sticky, cột số canh phải + `tabular-nums`.
- Danh sách > 200 dòng **NÊN** phân trang/ảo hóa. Danh sách dài **KHÔNG ĐƯỢC** dùng `.glass` (tốn GPU).

### 2.5 Modal / tấm trượt (sheet)
- **BẮT BUỘC** dùng `Sheet` (kit.tsx): `role="dialog"`, `aria-modal`, `aria-labelledby`, đóng bằng Esc, chạm nền và nút "Đóng". Khóa cuộn nền (đã có `body:has(.sheet-wrap)`).
- **BẮT BUỘC** bổ sung khi sửa `Sheet`: **bẫy focus** + **trả focus** về nút mở khi đóng (hiện chưa có). **NÊN** chuyển sang `<dialog>` gốc với `showModal()` để có sẵn.
- Chiều cao tối đa 86svh/dvh (đã có). Nội dung dài thì cuộn bên trong sheet.

### 2.6 Toast
- **BẮT BUỘC** dùng `toast(text, 'ok' | 'err')`. **KHÔNG ĐƯỢC** tự tạo thông báo nổi khác.
- Thời gian: ok 2,6 giây, err 4,2 giây (đã có). Thông báo lỗi chặn thao tác **KHÔNG ĐƯỢC** chỉ dùng toast; phải hiện `ErrorState` hoặc lỗi tại ô.
- Toast có `role="status"`. Lỗi nghiêm trọng **NÊN** dùng `role="alert"`.
- Màu toast dùng token (`--color-ink` / `--bad`) thay `bg-[#10223f]`/`bg-[#b91c1c]` khi sửa.

### 2.7 Trạng thái Trống / Đang tải / Lỗi (BẮT BUỘC mọi màn có dữ liệu)
| Trạng thái | Component | Yêu cầu |
|---|---|---|
| Trống | `Empty` (ops.tsx) | biểu tượng + tiêu đề + 1 câu hướng dẫn + (nếu có) nút tạo mới |
| Đang tải | khung xương `animate-pulse` theo đúng bố cục thật | **KHÔNG ĐƯỢC** để màn trắng. Spinner chỉ dùng cho thao tác < 1 giây |
| Lỗi | `ErrorState` / `ErrorBoundary` | nêu **nguyên nhân** (`explainError`) + nút **Thử lại** |
| Ngoại tuyến | thanh trạng thái đồng bộ (đã có: "Ngoại tuyến – dữ liệu lưu trên máy, tự gửi khi có mạng") | xem §10 |

Mỗi module tải lười **BẮT BUỘC** bọc `ErrorBoundary` có `resetKey` theo đường dẫn.

### 2.8 Màn hình bản đồ (MapLibre)
- **BẮT BUỘC** tải lười qua `LazyMaps.tsx` (MapView/RouteMap không vào precache, đã cấu hình). Xem trước trong thẻ dùng `StaticMap` (không khởi tạo MapLibre).
- **BẮT BUỘC** nút điều khiển bản đồ 44×44 (đã ghi đè `.maplibregl-ctrl-group button`). Giữ ghi công OSM/OpenFreeMap (`.sm-credit`, attrib).
- **BẮT BUỘC** khi không tải được nền bản đồ: hiện lỗi + Thử lại (đã có ở MapView). RouteMap khi OSRM lỗi thì vẽ đường ước lượng **kèm chú thích "ước lượng"**.
- **KHÔNG ĐƯỢC** đặt `.glass` đè lên vùng bản đồ đang di chuyển. Thanh nổi trên bản đồ dùng `--surface` đặc 93%.
- Bản đồ toàn màn trên di động: điều khiển và sheet đáy **BẮT BUỘC** tránh `safe-area-inset-bottom`. Danh sách xe là sheet kéo được, không che quá 50% bản đồ khi mở mặc định.
- Marker xe: hình tròn 22px viền trắng 2,5px (`.sm-dot`). Màu theo trạng thái `--ok/--warn/--bad/--color-muted`, kèm chữ trong popup/danh sách.

### 2.9 Biểu tượng
- **BẮT BUỘC** chỉ dùng **lucide-react**. Cỡ: 16px (trong chữ/nút nhỏ), 18px (hàng `Row`), 20px (nút, `icon-btn`), 24px (trạng thái trống/lỗi). Nét 2 (2,2 trong `row-ic`).
- Biểu tượng trang trí: `aria-hidden="true"` (lucide tự thêm). Biểu tượng đứng một mình làm nút **BẮT BUỘC** có `aria-label`.
- **KHÔNG ĐƯỢC** dùng emoji làm biểu tượng chức năng.

---

## 3. Breakpoint (mobile-first)

| Tên | Tối thiểu | Ý nghĩa trong app |
|---|---|---|
| (mặc định) | 0 | **App lái xe**: thiết kế cho 360 đến 430px trước |
| `sm` | 640px | điện thoại ngang / tablet nhỏ |
| `md` | 768px | tablet: sheet thành hộp giữa màn |
| `lg` | 1024px | **web chủ xe**: thanh bên + bảng. Dưới mốc này coi là màn chạm |
| `xl` | 1280px | thêm cột KPI/bảng |
| `2xl` | 1536px | giới hạn chiều rộng nội dung |

- **BẮT BUỘC** viết lớp gốc cho di động, rồi mở rộng bằng `sm: md: lg: xl:`. **KHÔNG ĐƯỢC** dùng `max-*:` để "vá" di động, trừ lý do ghi rõ.
- **BẮT BUỘC** kiểm tra ở **360×740**, **390×844**, **768×1024**, **1366×768**, **1920×1080**. Không cuộn ngang ở 320px.
- Thành phần tự co theo khung chứa (thẻ KPI, hàng thông tin xe) **NÊN** dùng **container queries** (`@container` + `@sm:` của Tailwind 4) thay vì breakpoint màn hình. Hiện chưa dùng.

## 4. Vùng an toàn (safe-area)
- **BẮT BUỘC** giữ `viewport-fit=cover`. Header cố định dùng `.safe-top`, tab bar/nút dính đáy/sheet dùng `.safe-bottom` hoặc `calc(env(safe-area-inset-bottom) + …)`.
- `body` đã đệm trái/phải theo `safe-area-inset-left/right`. **KHÔNG ĐƯỢC** gỡ.
- Toast và FAB **BẮT BUỘC** nằm trên tab bar: `bottom: calc(env(safe-area-inset-bottom) + 96px)` (đã có).
- Chiều cao màn dùng `svh`/`dvh`, **KHÔNG ĐƯỢC** dùng `100vh` (bị thanh địa chỉ iOS che).

## 5. Chuyển động
| Token | Giá trị | Dùng cho |
|---|---|---|
| `--ease` | `cubic-bezier(.22,1,.36,1)` | chuyển trạng thái chung |
| `--spring` | `cubic-bezier(.34,1.56,.64,1)` | bật/tắt, sheet, pop, toast |
| tức thì | 40ms | phản hồi `:active` |
| nhanh | 120 đến 180ms | màu nền, hover, `fade-in`, View Transition trang |
| vừa | 240 đến 350ms | `pop`, `toastIn`, công tắc |
| chậm | ≤ 450ms | `sheetUp` (420ms), `spinIn` |

1. **BẮT BUỘC** không chuyển động UI nào > **450ms** (trừ hiệu ứng lặp có chủ đích như `bell-ring`, `dotPulse`, tối đa 2 lần lặp hoặc rất nhẹ).
2. **BẮT BUỘC** chỉ animate `transform`, `opacity`, `filter`, `background-color`, `translate`. **KHÔNG ĐƯỢC** animate `width/height/top/left`.
3. **BẮT BUỘC** mọi `@keyframes`/`transition` mới phải có nhánh `@media (prefers-reduced-motion: reduce)` tắt hoặc thay bằng mờ dần. Đã có cho `.fade-in .pop .sheet .toast-in .tab-ic .bell-ring .rip-layer` và View Transitions.
4. Chuyển trang dùng **View Transitions API** (đã có `startViewTransition` + `::view-transition-*`). Trình duyệt không hỗ trợ thì đổi ngay, không polyfill.
5. Rung (`buzz()`): chỉ cho xác nhận, công tắc, giữ-để-xóa. **BẮT BUỘC** tôn trọng tùy chọn tắt rung trong `prefs`.

## 6. Khả năng truy cập (WCAG 2.2 AA)
1. **BẮT BUỘC** `<html lang="vi">` (đã có). Đoạn chữ ngoại ngữ dài thì gắn `lang` riêng.
2. **BẮT BUỘC** focus nhìn thấy: giữ `:focus-visible { outline: 2px … ; outline-offset: 2px }` (theme.css). **KHÔNG ĐƯỢC** `outline: none` mà không có thay thế ≥ 3:1. Sheet/menu không được che phần tử đang focus (WCAG 2.4.11).
3. **Vùng chạm**: **BẮT BUỘC** ≥ **44×44px** cho mọi nút/link (đã có lớp `::after` mở rộng trong theme.css), **48px** cho thao tác chính của lái xe khi đang ở ngoài xe (`.insp-opt`, nút ghi chi phí/chuyến), **56px** ở chế độ người cao tuổi. Khoảng cách giữa 2 vùng chạm ≥ 8px. Phần tử `absolute/fixed/sticky` không được `::after` tự mở rộng nên **BẮT BUỘC** tự đủ 44px.
4. **BẮT BUỘC** nhãn: mọi ô nhập có label, mọi nút biểu tượng có `aria-label` tiếng Việt có dấu, ảnh nội dung có `alt`, ảnh trang trí `alt=""`.
5. **BẮT BUỘC** đúng vai trò: tab dùng `role="tablist/tab"` + `aria-selected`, menu dùng `role="menu/menuitemradio"`, công tắc dùng `role="switch"`, thông báo động dùng `role="status"`/`aria-live`.
6. **BẮT BUỘC** dùng được bằng bàn phím trên web chủ xe: Tab theo thứ tự đọc, Esc đóng lớp trên cùng, Enter/Space kích hoạt. `HoldButton` đã hỗ trợ giữ phím.
7. **Phóng to**: thẻ viewport hiện có `maximum-scale=1, user-scalable=no`, **vi phạm WCAG 1.4.4**. **BẮT BUỘC** gỡ ở lần sửa `index.html` tới (luật font 16px cho ô nhập đã đủ chống tự phóng to trên iOS). Bố cục phải chịu được chữ 200% và chế độ người cao tuổi.
8. Kéo thả/vuốt (sheet, chữ ký) **BẮT BUỘC** có cách thay thế bằng nút (WCAG 2.5.7).
9. Thao tác cần xác thực **KHÔNG ĐƯỢC** bắt nhớ/gõ lại mã phức tạp (WCAG 3.3.8): cho phép dán, hiện mật khẩu.

## 7. Chế độ Tối và Người cao tuổi
- Chế độ: `light | dark | auto` lưu ở `localStorage['fp-prefs']`, áp **trước khi vẽ** bằng script trong `index.html` (không được bỏ, tránh nháy trắng). Đổi giao diện bằng `setThemeSmooth`.
- **BẮT BUỘC** màu mới khai báo cả giá trị sáng (`:root`) và tối (`html.dark`). **KHÔNG ĐƯỢC** dùng `dark:` rải rác trong TSX (hiện là 0, giữ nguyên). Mọi khác biệt tối đi qua biến CSS.
- **BẮT BUỘC** chụp ảnh kiểm tra màn mới ở cả 2 giao diện. Trường hợp đặc biệt đã xử lý: chữ ký luôn nền trắng, ô lịch đảo màu biểu tượng, bản đồ đảo màu nền.
- Người cao tuổi (`html.elder`): chữ khoảng ×1,22, nút 56px, ô nhập 54px, hàng 68px, vùng chạm 56px. **BẮT BUỘC** không vỡ bố cục ở chế độ này.

## 8. Hình ảnh
- Ảnh người dùng (hóa đơn, xe) dùng `Photo` (IndexedDB) với `loading="lazy" decoding="async"`, có ô giữ chỗ "Chưa có ảnh" / "Không mở được ảnh".
- Ảnh tải lên **BẮT BUỘC** nén phía máy (`src/ui/image.ts`) trước khi lưu/gửi R2.

## 9. Định dạng số, ngày, tiền (vi-VN)
**BẮT BUỘC** chỉ dùng hàm trong `src/core/format.ts`. **KHÔNG ĐƯỢC** tự `toLocaleString`/ghép chuỗi tại chỗ (hiện có khoảng 10 chỗ `toLocaleString(Date)String('vi-VN')` cần gom dần):

| Loại | Hàm | Ví dụ |
|---|---|---|
| Tiền đầy đủ | `vnd(n)` | `1.250.000đ` |
| Tiền gọn (KPI, biểu đồ) | `trieu(n)` / `tr(n)` | `86,5 triệu` / `86,5tr` |
| Số | `num(n, d)` | `12.345,6` |
| Ngày hiển thị | `viDate(iso)` | `26/11/2026` |
| Giờ | `hhmm()` | `08:15` (24 giờ) |
| Ngày lưu trữ | `toISO`, `todayISO` | `2026-11-26` (giờ máy, Asia/Ho_Chi_Minh) |
| Tiền bằng chữ | `src/core/docso.ts` | phiếu chi, hóa đơn |

- Dấu nghìn `.`, thập phân `,`. Đơn vị `đ` viết liền sau số. Không dùng "VND"/"₫" trên giao diện (chỉ dùng trong file xuất nếu mẫu yêu cầu).
- Ngày luôn `dd/mm/yyyy`. Tháng hiển thị "T11/2026". Khoảng ngày dùng "–" (gạch ngang).
- Biển số giữ đúng định dạng `15C-123.45`. SĐT hiển thị `0xxx xxx xxx`.
- **NÊN** thêm `viDateTime` và `relTime` ("5 phút trước", qua `Intl.RelativeTimeFormat('vi')`) vào `format.ts` thay vì viết tại chỗ.

## 10. PWA và ngoại tuyến
1. App là **offline-first** (IndexedDB `core/idb.ts` + hàng đợi `core/sync.ts`). **BẮT BUỘC** mọi thao tác ghi của lái xe chạy được khi mất mạng và vào hàng đợi.
2. **BẮT BUỘC** luôn hiện trạng thái đồng bộ: *Đã đồng bộ* / *Đang gửi N mục* / *Ngoại tuyến – lưu trên máy* / *Chưa gửi được: lý do + Thử lại*. Bản ghi chưa gửi **NÊN** có dấu nhỏ (chấm `--warn`) trong danh sách.
3. Cập nhật app: giữ `registerType: 'prompt'` + tự gọi `updateServiceWorker(true)` khi **không còn form dở và hàng đợi rỗng** (`UpdateManager.tsx`). Đây là **ngoại lệ có chủ đích** so với `STANDARD-APPS.md` (`autoUpdate`): cùng mục tiêu "tự lên bản mới, không cần bấm", nhưng an toàn dữ liệu hơn. **KHÔNG ĐƯỢC** đổi sang `autoUpdate`.
4. Module nặng (bản đồ, Excel, OCR) tải khi cần, rồi cache. Lần đầu mà mất mạng thì báo rõ "Lần đầu cần mạng để tải …".
5. Banner cài app (`InstallGuide`) và banner APK mới (`NativeUpdateBanner`) dùng `--z-system`, không che nút chính, có nút đóng.

## 11. Giọng văn giao diện
- Tiếng Việt có dấu, câu ngắn, xưng hô trung tính. Nút là **động từ** ("Lưu chuyến", "Gửi duyệt"), không dùng "OK/Submit".
- Lỗi = nguyên nhân + cách sửa. Không hiện mã lỗi thô hay stack cho lái xe.
- Không viết tắt khó hiểu ngoài "tr", "đ", "km", "T11".

## 11a. Hệ thống tự sinh – không bắt gõ tay (anh Phong, 3/12)

Cái gì hệ thống tính / sinh được thì **tự tạo**, form không có ô bắt người dùng gõ:
- **Mã danh mục** (nhân viên, khách, NCC, máy, quỹ, hạng mục đầu tư): máy chủ cấp theo thứ tự trong từng công ty `NV0001, KH0001, NCC0001…`; tiền tố đặt ở **Tham số › Mã tự sinh**; an toàn khi tạo đồng thời (`server/ma-so.js`, bảng `sx_ma_dem`); nhập Excel / hàng loạt cũng tự cấp. Ô mã chỉ hiện cho **quản trị** (sửa có nhật ký) – dùng `maTuCap()` trong `_shared/crud.tsx`.
- **Số chứng từ** (đơn, lệnh, phiếu kho, thu/chi, lô NK): tự cấp `DH2612-0001, LSX…, NTP/PX, PND/PXD, PT/PC, LO` theo tháng chứng từ. Form không có ô "Số".
- **Ngày giờ, người tạo, công ty / hạng mục theo phiên**: mặc định hôm nay (giờ VN), người lập = người đăng nhập, hạng mục = hạng mục đang chọn.
- **Thành tiền, tổng, tồn kho, giá vốn, giá thành, lương, công nợ, định mức tiêu hao, cảnh báo, báo cáo**: luôn tính ở máy chủ từ chứng từ gốc, chỉ hiển thị – không có ô nhập.
- Chỉ có ô nhập cho thứ con người mới biết (tên, số lượng, đơn giá thoả thuận, ghi chú…). Ô "để trống = tự tính" chỉ dùng khi thật cần ghi đè, và ghi đè phải có nhật ký.

## 12. Hiệu năng (ràng buộc thiết kế)
- Bundle khởi động (bản live 26/11): JS `index-*.js` 288 KB thô / **89 KB brotli**, CSS 105 KB thô / **20 KB brotli**. **BẮT BUỘC** không tăng quá **+10%** mỗi PR nếu không có lý do. Thư viện > 30 KB gzip **BẮT BUỘC** tải lười.
- `.glass` (backdrop-filter) chỉ cho header, sheet, menu nổi, tối đa khoảng 3 phần tử cùng lúc trên màn.
- Mục tiêu trên máy Android tầm trung qua 4G: LCP ≤ 2,5 giây, INP ≤ 200ms, CLS ≤ 0,1.

---

## 13. Kiểm tra tự động (đề xuất, chưa cài)

> Các khối dưới đây là **đề xuất**, chưa tạo file thật và chưa cài gói. Áp dụng khi chủ cây code (agent "Phần mềm quản lý xe") đồng ý.

### 13.1 Lint: giữ oxlint, bật thêm plugin a11y
Dự án đang dùng **oxlint** (`.oxlintrc.json`, chưa có ESLint). oxlint có sẵn plugin `jsx-a11y` nên **không cần ESLint**:

```jsonc
// .oxlintrc.json (đề xuất)
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc", "jsx-a11y"],
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }],
    "jsx-a11y/alt-text": "error",
    "jsx-a11y/control-has-associated-label": "error",
    "jsx-a11y/label-has-associated-control": "error",
    "jsx-a11y/click-events-have-key-events": "error",
    "jsx-a11y/no-static-element-interactions": "error",
    "jsx-a11y/no-autofocus": "warn",
    "jsx-a11y/role-has-required-aria-props": "error",
    "jsx-a11y/aria-props": "error",
    "jsx-a11y/anchor-is-valid": "error",
    "react/button-has-type": "error"
  }
}
```

Nếu sau này chuyển sang ESLint flat config thì dùng `eslint-plugin-jsx-a11y` (6.10.x) với cùng bộ luật. Hiện **chưa có** plugin chặn giá trị Tailwind tùy ý chạy ổn định với Tailwind 4, nên dùng script grep ở 13.2.

### 13.2 Chặn giá trị tùy ý: script bánh cóc (`tools/check-design.sh`, đề xuất)

```bash
#!/usr/bin/env bash
# Đếm vi phạm token trong src/**/*.tsx; thất bại nếu nhiều hơn mốc trong tools/design-baseline.txt
set -euo pipefail
cd "$(dirname "$0")/.."
count() { rg -o --no-filename "$1" src -g '*.tsx' | wc -l | tr -d ' '; }
HEX=$(count '\[#[0-9a-fA-F]{3,8}\]')                   # bg-[#..] text-[#..]
FS=$(count 'text-\[[0-9.]+px\]')                        # cỡ chữ tùy ý
Z=$(count 'z-\[[0-9]+\]')                               # z-index tùy ý
SP=$(count '\b-?(p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y)-\[[0-9.]+px\]')
RD=$(count 'rounded(-[a-z]+)?-\[[0-9.]+px\]')
SMALL=$(count 'text-\[(8|8\.5|9|9\.5|10|10\.5)px\]')    # chữ < 11px
VH=$(count '\b(h|min-h|max-h)-screen\b|100vh')
echo "hex=$HEX font=$FS z=$Z space=$SP radius=$RD small=$SMALL vh=$VH"
BASE=tools/design-baseline.txt
if [[ ! -f $BASE ]]; then echo "$HEX $FS $Z $SP $RD $SMALL $VH" > $BASE; echo "Đã tạo mốc"; exit 0; fi
read -r bHEX bFS bZ bSP bRD bSMALL bVH < $BASE
fail=0
for k in HEX FS Z SP RD SMALL VH; do b="b$k"; if (( ${!k} > ${!b} )); then echo "❌ $k tăng: ${!b} → ${!k}"; fail=1; fi; done
# Luật cứng (0 dung sai) cho code mới:
if rg -n 'outline-none' src -g '*.tsx' | rg -v 'focus-visible:' ; then echo "❌ outline-none không có thay thế focus"; fail=1; fi
if rg -n 'user-scalable=no|maximum-scale=1' index.html; then echo "⚠️  viewport chặn phóng to (WCAG 1.4.4)"; fi
exit $fail
```

Khi số vi phạm giảm thì cập nhật `design-baseline.txt` xuống (chỉ được giảm).

### 13.3 Stylelint cho CSS (đề xuất)

```jsonc
// .stylelintrc.json (đề xuất). Gói: stylelint, stylelint-config-standard
{
  "extends": ["stylelint-config-standard"],
  "rules": {
    "at-rule-no-unknown": [true, { "ignoreAtRules": ["theme", "layer", "apply", "utility", "variant", "custom-variant", "source", "plugin"] }],
    "declaration-property-value-disallowed-list": {
      "z-index": ["/^[0-9]{3,}$/"],
      "outline": ["none", "0"]
    },
    "unit-disallowed-list": [["vh"], { "ignoreProperties": { "vh": [] } }],
    "selector-class-pattern": null,
    "no-descending-specificity": null
  },
  "ignoreFiles": ["src/ui/dark-gen.css", "src/ui/elder-gen.css", "dist/**"]
}
```

Kiểm tra thêm bằng mắt khi review: mỗi `@keyframes` mới có khối `prefers-reduced-motion`.

### 13.4 Playwright + axe (đề xuất)
Repo đã có `playwright-core`. Đề xuất thêm `@playwright/test` và `@axe-core/playwright` (devDependencies):

```ts
// tests/a11y.spec.ts (đề xuất)
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const SCREENS = ['/', '/login', '/pricing'] // bổ sung route sau đăng nhập bằng tài khoản demo
const VIEWPORTS = [{ width: 360, height: 740 }, { width: 390, height: 844 }, { width: 1366, height: 768 }]

for (const theme of ['light', 'dark'] as const)
  for (const vp of VIEWPORTS)
    for (const path of SCREENS)
      test(`${path} ${vp.width}px ${theme}`, async ({ page }) => {
        await page.setViewportSize(vp)
        await page.addInitScript((t) => localStorage.setItem('fp-prefs', JSON.stringify({ theme: t })), theme)
        await page.goto(path)
        const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
        expect(r.violations, r.violations.map((v) => v.id).join(', ')).toEqual([])
        // không cuộn ngang
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
        // vùng chạm ≥ 44px (tính cả ::after mở rộng)
        const small = await page.$$eval('button:visible, a[href]:visible, [role=button]:visible', (els) =>
          els.filter((e) => { const r = e.getBoundingClientRect(); const a = getComputedStyle(e, '::after');
            const w = Math.max(r.width, r.width - parseFloat(a.left || '0') - parseFloat(a.right || '0'));
            const h = Math.max(r.height, r.height - parseFloat(a.top || '0') - parseFloat(a.bottom || '0'));
            return w < 44 || h < 44 }).map((e) => e.outerHTML.slice(0, 80)))
        expect(small).toEqual([])
      })

test('reduced motion: không có animation chạy', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)
  expect(running).toBe(0)
})
```

### 13.5 CI (GitHub Actions, đề xuất)

```yaml
# .github/workflows/design.yml (đề xuất)
name: design-rules
on: [pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npx oxlint --deny-warnings
      - run: npx tsc -b
      - run: bash tools/check-design.sh
      - run: npx stylelint "src/**/*.css"
      - run: npx vite build
      - name: Giới hạn kích thước bundle (brotli)
        run: |
          JS=$(ls dist/assets/index-*.js); CSS=$(ls dist/assets/index-*.css)
          js=$(brotli -c "$JS" | wc -c); css=$(brotli -c "$CSS" | wc -c)
          echo "js=$js css=$css"; test $js -le 100000 && test $css -le 23000
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test
```

Nếu chưa có CI thì chạy tay 3 lệnh `oxlint`, `tools/check-design.sh`, `playwright test` trước mỗi lần deploy (`tools/deploy_vkwebapp.sh`).

---

## 14. Checklist PR / trước khi deploy (BẮT BUỘC đánh dấu đủ)

- [ ] Không thêm màu hex, cỡ chữ, z-index, khoảng cách, bo góc tùy ý mới (`tools/check-design.sh` qua).
- [ ] Dùng component có sẵn (`Sheet`, `Toggle`, `ErrorState`, `Empty`, `toast`, `.btn-*`, `.input`…). Component mới đã đặt trong `src/ui/`.
- [ ] Màn có đủ trạng thái **Trống / Đang tải / Lỗi + Thử lại / Ngoại tuyến**.
- [ ] Đã xem ở **360px, 390px, 768px, 1366px**. Không cuộn ngang. Tôn trọng safe-area (iPhone tai thỏ).
- [ ] Đã xem ở **Sáng, Tối, Người cao tuổi**. Tương phản chữ ≥ 4,5:1, viền/biểu tượng ≥ 3:1.
- [ ] Vùng chạm ≥ 44px (lái xe 48px). Nút biểu tượng có `aria-label`. Ô nhập có label. `type="button"`.
- [ ] Dùng được bằng bàn phím (web chủ xe), focus nhìn thấy, Esc đóng sheet/menu.
- [ ] Chuyển động ≤ 450ms, có nhánh `prefers-reduced-motion`. Không `scale` khung có chữ.
- [ ] Số/tiền/ngày qua `format.ts`, `tabular-nums` cho cột số.
- [ ] Thao tác ghi chạy khi mất mạng, vào hàng đợi. Form mới đăng ký trạng thái "dirty" với `UpdateManager`.
- [ ] Thư viện nặng tải lười. Bundle khởi động không tăng quá 10%.
- [ ] `oxlint`, `tsc -b`, (Playwright + axe nếu đã cài) đều qua.
- [ ] Ảnh chụp trước/sau cho thay đổi giao diện đính kèm trong PR / ghi chú deploy.
- [ ] Form mới không bắt gõ tay thứ hệ thống tự sinh được (mã, số chứng từ, ngày, người tạo, tổng, tồn, giá vốn, lương, công nợ – §11a).

---

### Phụ lục A: Việc nên làm để thống nhất (không bắt buộc ngay, sắp theo ưu tiên)
1. Gỡ `maximum-scale=1, user-scalable=no` trong `index.html` (vi phạm WCAG 1.4.4).
2. Tăng `--input-line` lên ≥ 3:1 (§1.1.4).
3. Thêm bẫy focus + trả focus cho `Sheet` (§2.5).
4. Khai báo thang `--text-*` và `--z-*` trong `@theme`/`:root`, rồi thay dần `text-[13px]` (161 chỗ), `text-[12px]` (109), `text-[12.5px]` (98)…
5. Gom các sắc đỏ/xanh lá về `--bad`/`--ok`. Tạo `CAT_COLORS`.
6. Thay `toLocaleDateString('vi-VN')` rời rạc bằng hàm trong `format.ts`.

### Phụ lục B: Rà soát công nghệ (26/11/2026, chỉ đọc, không sửa code)
| Hạng mục | Hiện có | Mới nhất | Nhận xét |
|---|---|---|---|
| React / React DOM | 19.3.1 | 19.3.1 | ✅ mới nhất |
| Vite (Rolldown) | 8.3.8 | 8.3.8 | ✅ |
| @vitejs/plugin-react | 6.3.0 | 6.3.0 | ✅ |
| Tailwind + @tailwindcss/vite | 4.3.5 | 4.3.5 | ✅ có `@theme`, nhưng token còn mỏng (9 màu + font) |
| TypeScript | 7.0.2 | 7.0.2 | ✅ (bản native). `tsconfig.app.json` không ghi `strict`, nên khai báo rõ `"strict": true` |
| vite-plugin-pwa | 2.0.0 | 2.0.0 | ✅ `prompt` có chủ đích (§10.3) |
| maplibre-gl | 6.19.0 | 6.19.0 | ✅ |
| react-router | 8.5.1 | 8.5.3 | cập nhật bản vá |
| lucide-react | 1.74.0 | 1.80.0 | cập nhật nhỏ |
| oxlint | 1.94.0 | 1.95.0 | chỉ bật 2 luật, chưa bật jsx-a11y |
| Node | 24.22.1 | | ✅ |
| React Compiler | không | babel-plugin-react-compiler 1.0.0 | chưa bật |
| Kiểm thử (vitest / @playwright/test / axe) | chỉ có script rời `tools/*_test.mjs` chạy bằng playwright-core, không có test runner, không có kiểm a11y, không có CI | 5.1.2 / 1.65.1 / 4.14.1 | **thiếu test tự động có assert + CI** |
| Theo dõi lỗi / web-vitals | không (chỉ `console.error`) | @sentry/react 11.18 / web-vitals 6.2.3 | **thiếu** |
| Kiểm tra dữ liệu (zod) | không (kiểm tay `str()`, `phoneOk`) | zod 4.6.7 | nên dùng chung schema client/Worker |
| Data fetching | IndexedDB + hàng đợi tự viết | TanStack Query 5.108 | giữ cách hiện tại (offline-first), không bắt đổi |
| Worker | không có `wrangler.toml`, deploy qua `tools/gen_deploy.py`, compat `2026-11-01`, D1 `DB`, R2 `MEDIA`, AI | wrangler 4.168.0 | thiếu thư mục D1 migrations (`schema.sql` 1 file) |
| Header live `/xe/` | HSTS (không includeSubDomains), XFO, nosniff, Referrer, Permissions; CSP chỉ `upgrade-insecure-requests` | | **thiếu CSP thật**; `.env`/`.git` trả 403 ✅ |
| Bundle khởi động (brotli) | JS 89 KB, CSS 20 KB, sw.js precache 142 mục | | ổn |
| View Transitions / container queries | có / không | | |
