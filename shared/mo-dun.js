// REGISTRY module cắm thêm — phần dùng chung máy chủ + giao diện (mục phân quyền). Module mới KHÔNG sửa lõi:
//   1) shared/mo-dun.js   : thêm mục quyền vào MUC_THEM  ([mã, tên, nhóm, quyền có nghĩa 'xtsod'])
//   2) server/mo-dun/<id>.js + đăng ký trong server/mo-dun/index.js : API, bảng → mục quyền, thẻ chỉ số, dòng KQKD
//   3) src/modules/<id>/ + 1 dòng trong src/modules/registry.ts      : trang, vị trí menu (mục lớn), mục quyền
//   4) server/migrations/NNNN_<id>.sql : chỉ CREATE / ALTER ADD (không sửa, không xoá dữ liệu cũ)
// Quy trình đầy đủ: docs/MAP.md › "Thêm module mới".
export const MUC_THEM = []
