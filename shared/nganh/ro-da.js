// Gói ngành "Rọ đá" (gabion, lưới thép mạ kẽm/bọc PVC, lưới hàn). Lõi sản xuất không gắn chữ rọ đá; mọi thứ riêng ngành nằm ở đây.
import { maLuoiHan, LOAI_MA, LOAI_MA_TS, VAI_TRO } from '../sx-logic.js'

export default {
  id: 'ro-da', kieu: 'san-xuat',
  ten: 'Sản Xuất Rọ Đá',
  vatTu: { nhan: 'Dây / thép', dvt: 'kg', thuocTinh: [{ k: 'duong_kinh_mm', nhan: 'Đường kính (mm)', kieu: 'so' }, { k: 'loai_ma', nhan: 'Loại mạ', kieu: 'chon', chon: LOAI_MA }] },
  quyCach: { thuocTinh: ['dai_m', 'rong_m', 'cao_m', 'mat_luoi', 'd_luoi_mm', 'd_vien_mm', 'd_buoc_mm', 'loai_ma'], nhom: ['Rọ đá cao', 'Rọ đá thấp', 'Rọ có vách', 'Rọ khung thép (không vách)', 'Rọ có vách + khung thép', 'Thảm đá', 'Lưới B40', 'Lưới hàn', 'Dây thép gai'] },
  vaiTroTieuHao: VAI_TRO,           // dây lưới / viền / buộc / khung / khác
  gopTonTheo: 'loai_ma',
  loaiMa: LOAI_MA_TS,              // hệ số kg + giá dự phòng theo loại mạ (Excel THAM_SO)
  nhomSanPham: ['Rọ đá cao', 'Rọ đá thấp', 'Rọ đá bọc nhựa', 'Thảm đá', 'Lưới B40', 'Lưới hàn', 'Dây thép gai', 'Phế liệu & hao hụt'],            // báo cáo tồn gộp theo loại mạ
  /** Quy tắc mã sản phẩm riêng ngành. Trả lỗi (chuỗi) hoặc null; có thể sửa out (vd ĐVT). */
  kiemTraSanPham(out) {
    if (out.nhom !== 'Lưới hàn') return null
    if (!/^LH-\d+(\.\d)?-\d{2,4}x\d{2,4}-[^\s-]+$/.test(out.ma)) return 'Mã lưới hàn dạng LH-4.0-100x100-ĐP'
    if (!out.quy_cach_id) return 'Lưới hàn phải gắn mã định mức (quy cách)'
    out.dvt = 'kg'
    return null
  },
  /** Vật tư của rọ đá là dây theo mã: bắt buộc đường kính + loại mạ. */
  kiemTraVatTu(out, moi) {
    if (moi && (out.duong_kinh_mm == null || !out.loai_ma)) return 'Dây cần đường kính và loại mạ'
    return null
  },
  maSanPham: { luoiHan: maLuoiHan },
}
