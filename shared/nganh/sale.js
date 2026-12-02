// Gói mảng "Sale" (khung): mảng bán hàng thương mại — dùng để tách thu chi / KQKD theo mảng. Chưa có sản phẩm riêng.
export default {
  id: 'sale', ten: 'Sale bán hàng',
  vatTu: { nhan: 'Hàng thương mại', dvt: 'cái', thuocTinh: [] }, quyCach: { thuocTinh: [], nhom: ['Hàng thương mại'] },
  vaiTroTieuHao: {}, gopTonTheo: null, kiemTraSanPham() { return null }, kiemTraVatTu() { return null },
}
