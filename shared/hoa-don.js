// Hoá đơn điện tử VN (TT78 / NĐ123): đọc XML, đoán QR, mẫu xuất Excel cho MISA / Fast. Dùng chung máy chủ + giao diện. KHÔNG OCR.
const DE = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const giai = (s) => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : DE[e] ?? m).trim()
const khoi = (x, ten) => { const m = new RegExp(`<${ten}(?:\\s[^>]*)?>([\\s\\S]*?)</${ten}>`).exec(x); return m ? m[1] : '' }
const cacKhoi = (x, ten) => [...x.matchAll(new RegExp(`<${ten}(?:\\s[^>]*)?>([\\s\\S]*?)</${ten}>`, 'g'))].map((m) => m[1])
const the = (x, ten) => giai(khoi(x, ten))
const so = (v) => { const s = String(v ?? '').trim(); if (!s) return null; const n = Number(s.replace(/,/g, '')); return Number.isFinite(n) ? n : null }
/** "10%" | "8%" | "0%" | "KCT" | "KKKNT" | "KHAC:x" → tỷ lệ (null = không chịu thuế). */
export const tyLeThue = (ts) => { const m = /^(\d+(?:[.,]\d+)?)\s*%$/.exec(String(ts || '').trim()); return m ? Number(m[1].replace(',', '.')) / 100 : null }
export const SUAT = ['10%', '8%', '5%', '0%', 'KCT', 'KKKNT']

/** XML hoá đơn → { ky_hieu, mau_so, so, ngay, ban:{ten,mst,dia_chi}, mua:{…}, dong:[…], tien_hang, tien_thue, tong, ma_cqt, tien_te, ty_gia } hoặc { err }. */
export function docXmlHoaDon(xml) {
  if (typeof xml !== 'string' || xml.length > 3_000_000) return { err: 'File XML quá lớn hoặc rỗng' }
  let x = xml.replace(/<\?xml[^>]*\?>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(\/?)[\w-]+:([\w-]+)/g, '<$1$2')   // bỏ tiền tố namespace
  x = x.replace(/<DSCKS[\s\S]*?<\/DSCKS>/g, '').replace(/<Signature[\s\S]*?<\/Signature>/g, '')
  const dl = khoi(x, 'DLHDon') || khoi(x, 'HDon') || x, tt = khoi(dl, 'TTChung'), nd = khoi(dl, 'NDHDon')
  if (!tt || !nd) return { err: 'Không phải XML hoá đơn điện tử (thiếu TTChung / NDHDon)' }
  const ben = (b) => ({ ten: the(b, 'Ten'), mst: the(b, 'MST').replace(/\s/g, ''), dia_chi: the(b, 'DChi') })
  const ban = ben(khoi(nd, 'NBan')), mua = ben(khoi(nd, 'NMua'))
  const dong = cacKhoi(khoi(nd, 'DSHHDVu'), 'HHDVu').map((h, i) => {
    const tc = so(the(h, 'TChat')) ?? 1, tien = so(the(h, 'ThTien')) ?? 0, ts = the(h, 'TSuat'), tl = tyLeThue(ts), am = tc === 3 ? -1 : 1   // 3 = chiết khấu thương mại (giảm)
    const thue = so(the(h, 'TThue'))
    return { stt: so(the(h, 'STT')) ?? i + 1, tinh_chat: tc, ma: the(h, 'MHHDVu'), ten: the(h, 'THHDVu'), dvt: the(h, 'DVTinh'), so_luong: so(the(h, 'SLuong')), don_gia: so(the(h, 'DGia')), thanh_tien: Math.round(am * Math.abs(tien)), thue_suat: ts || null, tien_thue: Math.round(am * Math.abs(thue ?? (tl != null ? tien * tl : 0))) }
  }).filter((d) => d.tinh_chat !== 4 && (d.ten || d.thanh_tien))   // 4 = dòng ghi chú
  const ttoan = khoi(nd, 'TToan')
  const tienHang = so(the(ttoan, 'TgTCThue')) ?? dong.reduce((s, d) => s + d.thanh_tien, 0)
  const tienThue = so(the(ttoan, 'TgTThue')) ?? dong.reduce((s, d) => s + d.tien_thue, 0)
  const tong = so(the(ttoan, 'TgTTTBSo')) ?? tienHang + tienThue
  const ngay = the(tt, 'NLap').slice(0, 10), soHd = the(tt, 'SHDon').replace(/^0+(?=\d)/, '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay) || !soHd) return { err: 'XML thiếu ngày lập hoặc số hoá đơn' }
  const theoSuat = cacKhoi(khoi(ttoan, 'THTTLTSuat'), 'LTSuat').map((l) => ({ thue_suat: the(l, 'TSuat'), tien_hang: Math.round(so(the(l, 'ThTien')) ?? 0), tien_thue: Math.round(so(the(l, 'TThue')) ?? 0) }))
  return { mau_so: the(tt, 'KHMSHDon'), ky_hieu: the(tt, 'KHHDon'), so: soHd, ngay, ten_loai: the(tt, 'THDon'), tien_te: the(tt, 'DVTTe') || 'VND', ty_gia: so(the(tt, 'TGia')) ?? 1, ban, mua, dong, theo_suat: theoSuat,
    tien_hang: Math.round(tienHang), tien_thue: Math.round(tienThue), tong: Math.round(tong), ma_cqt: giai(khoi(x, 'MCCQT')).slice(0, 60) }
}

/** Nội dung QR in trên hoá đơn → các trường đoán được (người dùng xem lại trước khi lưu). Không chuẩn chung: tách theo | ; , khoảng trắng hoặc tham số URL. */
export function docQrHoaDon(txt) {
  const s = String(txt || '').trim().slice(0, 2000), out = {}
  if (!s) return out
  try { if (/^https?:\/\//i.test(s)) { const u = new URL(s); out.tra_cuu = s; for (const [k, v] of u.searchParams) { const kk = k.toLowerCase(); if (/mst|taxcode|tax_code|sellertax/.test(kk)) out.mst_ban = v; else if (/khhdon|kyhieu|serial|symbol/.test(kk)) out.ky_hieu = v; else if (/shdon|sohd|invoiceno|number|so$/.test(kk)) out.so = v.replace(/^0+(?=\d)/, ''); else if (/ngay|date/.test(kk)) out.ngay = v; else if (/tong|total|amount/.test(kk)) out.tong = Number(v) } } } catch { /* không phải URL */ }
  const p = s.split(/[|;,\s]+/).filter(Boolean)
  for (const t of p) {
    if (!out.mst_ban && /^\d{10}(-\d{3})?$/.test(t)) { out.mst_ban = t; continue }
    if (!out.ky_hieu && /^[0-9]?[CK]\d{2}[A-Z]{1,4}$/i.test(t)) { out.ky_hieu = t.toUpperCase(); continue }
    if (!out.ngay && /^(\d{4})-?(\d{2})-?(\d{2})$/.test(t) && +t.replace(/-/g, '').slice(0, 4) > 2000) { const m = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(t); out.ngay = `${m[1]}-${m[2]}-${m[3]}`; continue }
    if (!out.ngay && /^(\d{2})\/(\d{2})\/(\d{4})$/.test(t)) { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t); out.ngay = `${m[3]}-${m[2]}-${m[1]}`; continue }
  }
  if (out.ky_hieu && !out.so) { const i = p.findIndex((t) => t.toUpperCase() === out.ky_hieu), n = p[i + 1]; if (n && /^\d{1,8}$/.test(n)) out.so = n.replace(/^0+(?=\d)/, '') }
  if (!out.tong) { const tien = p.filter((t) => /^\d+(\.\d+)?$/.test(t) && t !== out.mst_ban && t !== out.so && t.length >= 4 && !(t.length === 8 && out.ngay && t === out.ngay.replace(/-/g, ''))).map(Number); if (tien.length) out.tong = Math.max(...tien) }
  if (out.mst_ban && !/^\d{10}(-\d{3})?$/.test(out.mst_ban)) delete out.mst_ban
  return out
}

/** VAT kỳ: { ra, vao } theo thuế suất → phải nộp (dương) / còn được khấu trừ (âm). */
export function tinhVat(ra, vao) {
  const gop = (ds) => { const by = {}; for (const d of ds) { const k = d.thue_suat || 'KCT', b = (by[k] ||= { thue_suat: k, tien_hang: 0, tien_thue: 0, so_hd: 0 }); b.tien_hang += d.tien_hang || 0; b.tien_thue += d.tien_thue || 0; b.so_hd += d.so_hd || 0 } return Object.values(by).sort((a, b) => SUAT.indexOf(a.thue_suat) - SUAT.indexOf(b.thue_suat)) }
  const r = gop(ra), v = gop(vao), tr = r.reduce((s, d) => s + d.tien_thue, 0), tv = v.reduce((s, d) => s + d.tien_thue, 0)
  return { ra: r, vao: v, vat_ra: tr, vat_vao: tv, chenh: tr - tv }
}

/** Mẫu cột xuất Excel cho phần mềm kế toán. Khung theo mẫu nhập Excel phổ biến – đối chiếu với phiên bản đang dùng trước khi nhập. */
export const MAU_KE_TOAN = {
  misa: { ten: 'MISA SME', cot: [['Ngày hạch toán', 'ngay'], ['Ngày chứng từ', 'ngay'], ['Số chứng từ', 'so_ct'], ['Mã đối tượng', 'ma_dt'], ['Tên đối tượng', 'ten_dt'], ['Mã số thuế', 'mst_dt'], ['Diễn giải', 'dien_giai'], ['Mã hàng', 'ma_hang'], ['Tên hàng', 'ten_hang'], ['ĐVT', 'dvt'], ['Số lượng', 'so_luong'], ['Đơn giá', 'don_gia'], ['Thành tiền', 'thanh_tien'], ['% thuế GTGT', 'thue_suat'], ['Tiền thuế GTGT', 'tien_thue'], ['Mẫu số HĐ', 'mau_so'], ['Ký hiệu HĐ', 'ky_hieu'], ['Số hóa đơn', 'so_hd'], ['Ngày hóa đơn', 'ngay']] },
  fast: { ten: 'Fast Accounting', cot: [['Ngày c.từ', 'ngay'], ['Số c.từ', 'so_ct'], ['Mã khách', 'ma_dt'], ['Tên khách', 'ten_dt'], ['Mã số thuế', 'mst_dt'], ['Diễn giải', 'dien_giai'], ['Mã vật tư', 'ma_hang'], ['Tên vật tư', 'ten_hang'], ['Đvt', 'dvt'], ['Số lượng', 'so_luong'], ['Giá', 'don_gia'], ['Tiền', 'thanh_tien'], ['Thuế suất', 'thue_suat'], ['Tiền thuế', 'tien_thue'], ['Số seri', 'ky_hieu'], ['Số hóa đơn', 'so_hd'], ['Ngày hóa đơn', 'ngay']] },
  'day-du': { ten: 'Đầy đủ (mọi cột)', cot: [['Loại', 'loai'], ['Ngày', 'ngay'], ['Mẫu số', 'mau_so'], ['Ký hiệu', 'ky_hieu'], ['Số HĐ', 'so_hd'], ['Mã đối tượng', 'ma_dt'], ['Tên đối tượng', 'ten_dt'], ['MST', 'mst_dt'], ['Mã hàng', 'ma_hang'], ['Tên hàng', 'ten_hang'], ['ĐVT', 'dvt'], ['Số lượng', 'so_luong'], ['Đơn giá', 'don_gia'], ['Thành tiền', 'thanh_tien'], ['Thuế suất', 'thue_suat'], ['Tiền thuế', 'tien_thue'], ['Mã CQT', 'ma_cqt'], ['Phiếu gắn', 'phieu'], ['Nguồn', 'nguon']] },
}
/** Dòng hoá đơn (đã ghép đầu hoá đơn) → mảng ô theo mẫu. Ngày dd/mm/yyyy, thuế suất số (10) hoặc chữ (KCT). */
export function dongKeToan(mau, d) {
  const m = MAU_KE_TOAN[mau] || MAU_KE_TOAN['day-du'], vn = (s) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : s ?? '')
  return m.cot.map(([, k]) => k === 'ngay' ? vn(d.ngay) : k === 'thue_suat' ? (tyLeThue(d.thue_suat) != null ? Math.round(tyLeThue(d.thue_suat) * 100) : d.thue_suat ?? '') : d[k] ?? '')
}
