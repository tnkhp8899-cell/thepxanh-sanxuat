// Gói hạng mục "Nhập khẩu" (khung): hàng nhập theo lô, không liên quan rọ đá. Thuộc tính/quy tắc bổ sung khi anh Phong chốt.
export default {
  id: 'nhap-khau', kieu: 'thuong-mai',
  ten: 'Nhập khẩu',
  vatTu: { nhan: 'Hàng nhập', dvt: 'cái', thuocTinh: [{ k: 'xuat_xu', nhan: 'Xuất xứ', kieu: 'chu' }, { k: 'hs_code', nhan: 'Mã HS', kieu: 'chu' }] },
  quyCach: { thuocTinh: [], nhom: ['Hàng nhập'] },
  vaiTroTieuHao: {},
  gopTonTheo: null,
  kiemTraSanPham() { return null },
  kiemTraVatTu() { return null },
}
