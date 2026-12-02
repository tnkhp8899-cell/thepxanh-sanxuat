// Gói hạng mục "Sale" (khung): hạng mục bán hàng thương mại — dùng để tách thu chi / KQKD theo hạng mục. Chưa có sản phẩm riêng.
export default {
  id: 'sale', kieu: 'thuong-mai', ten: 'Sale bán hàng',
  vatTu: { nhan: 'Hàng thương mại', dvt: 'cái', thuocTinh: [] }, quyCach: { thuocTinh: [], nhom: ['Hàng thương mại'] },
  vaiTroTieuHao: {}, gopTonTheo: null, kiemTraSanPham() { return null }, kiemTraVatTu() { return null },
}
