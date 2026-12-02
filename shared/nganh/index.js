// Danh sách gói ngành. Thêm ngành mới: tạo shared/nganh/<id>.js (cùng khung với ro-da.js), thêm vào đây,
// rồi thêm mục lớn trong src/areas/index.ts với nganh: '<id>'. Xem docs/MAP.md mục "Lõi sản xuất & gói ngành".
import roDa from './ro-da.js'
import nhapKhau from './nhap-khau.js'
import sale from './sale.js'
export const NGANH = { [roDa.id]: roDa, [nhapKhau.id]: nhapKhau, [sale.id]: sale }
export const MAC_DINH = 'ro-da'
export const nganhOf = (id) => NGANH[id] || null
