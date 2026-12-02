// Thông báo theo sự kiện: bật/tắt từng loại, người nhận theo vai trò (mã vai trò ở shared/quyen.js), kênh nhận.
// Kênh 'app' (chuông trên đầu trang) chạy ngay; 'zalo' chỉ lưu cấu hình, làm sau. Chủ công ty luôn nhận mọi loại đang bật.
export const SU_KIEN = [
  ['ton-day', 'Tồn dây dưới mức tối thiểu', '/owner/kho-day'], ['cong-no', 'Công nợ khách quá hạn', '/owner/khach-hang'], ['lenh-tre', 'Lệnh sản xuất sắp trễ / trễ hạn', '/owner/lenh-sx'],
  ['cho-duyet', 'Phiếu chờ duyệt', '/owner/ung-tien'], ['ung-luong', 'Ứng lương chờ duyệt', '/owner/ung-tien'], ['may', 'Máy cần bảo trì / hỏng', '/owner/may-moc'], ['gia-cong', 'Dây gia công thiếu / dư', '/owner/gia-cong'], ['het-han', 'Hồ sơ / giấy tờ / kiểm định sắp hết hạn', '/owner/ho-so-pl/het-han'], ['andon', 'Andon: sự cố xưởng đang mở', '/owner/may-moc/andon'],
]
export const KENH = [['app', 'Trong app (chuông)'], ['zalo', 'Zalo (làm sau)']]
const VT = { 'ton-day': ['giam-doc', 'thu-kho', 'ke-toan'], 'cong-no': ['giam-doc', 'ke-toan', 'sale'], 'lenh-tre': ['giam-doc', 'quan-doc'], 'cho-duyet': ['giam-doc', 'ke-toan'], 'ung-luong': ['giam-doc', 'ke-toan'], may: ['giam-doc', 'quan-doc'], 'gia-cong': ['giam-doc', 'thu-kho', 'quan-doc'], 'het-han': ['giam-doc', 'ke-toan', 'quan-doc'], andon: ['giam-doc', 'quan-doc'] }
export const THONG_BAO_MAC_DINH = { su_kien: Object.fromEntries(SU_KIEN.map(([k]) => [k, { bat: true, vai_tro: VT[k], kenh: ['app'] }])), zalo: { oa_id: '', ghi_chu: '' }, sapTreNgay: 2, baoTriTruocNgay: 7 }
export function chuanHoaThongBao(v) {
  const o = { ...THONG_BAO_MAC_DINH, ...(v || {}) }, sk = {}
  for (const [k] of SU_KIEN) { const x = (o.su_kien || {})[k] || THONG_BAO_MAC_DINH.su_kien[k]; sk[k] = { bat: !!x.bat, vai_tro: (Array.isArray(x.vai_tro) ? x.vai_tro : []).map(String).slice(0, 20), kenh: (Array.isArray(x.kenh) ? x.kenh : []).filter((c) => KENH.some((y) => y[0] === c)) } }
  return { su_kien: sk, zalo: { oa_id: String(o.zalo?.oa_id || '').slice(0, 60), ghi_chu: String(o.zalo?.ghi_chu || '').slice(0, 300) }, sapTreNgay: Math.max(0, Math.min(30, Number(o.sapTreNgay) || 2)), baoTriTruocNgay: Math.max(0, Math.min(60, Number(o.baoTriTruocNgay) || 7)) }
}
