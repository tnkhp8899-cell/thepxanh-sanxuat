// REGISTRY gói ngành = HẠNG MỤC KINH DOANH. Thêm hạng mục mới KHÔNG sửa lõi:
//   1) tạo shared/nganh/<id>.js (khung như sale.js: id, ten, kieu 'san-xuat' | 'thuong-mai', vatTu, quyCach, kiemTra…)
//   2) thêm 1 dòng vào GOI bên dưới
//   3) mỗi công ty bật / tắt hạng mục ở Cài đặt chung › Hạng mục kinh doanh (cấu hình 'mang'.bat) + % phân bổ chi phí chung
// Menu: gói có mục lớn riêng khai báo trong src/areas/index.ts; gói chưa có → tự tạo mục lớn chung (src/areas/index.ts › tuDong).
// KQKD, phân quyền theo hạng mục, ô chọn hạng mục, lọc dữ liệu theo nganh_id đều tự nhận gói mới. Quy trình: docs/MAP.md, docs/CLONE-DU-AN.md.
import roDa from './ro-da.js'
import nhapKhau from './nhap-khau.js'
import sale from './sale.js'
const GOI = [roDa, nhapKhau, sale]
export const NGANH = Object.fromEntries(GOI.map((g) => [g.id, g]))
export const MAC_DINH = 'ro-da'
export const nganhOf = (id) => NGANH[id] || null
/** Hạng mục đang BẬT ở 1 công ty (cấu hình 'mang'.bat; chưa cấu hình = mọi gói). */
export const hangMucBat = (cfgMang) => {
  const bat = Array.isArray(cfgMang?.bat) ? cfgMang.bat.filter((k) => NGANH[k]) : null
  return (bat && bat.length ? bat : Object.keys(NGANH)).map((k) => ({ id: k, ten: NGANH[k].ten }))
}
