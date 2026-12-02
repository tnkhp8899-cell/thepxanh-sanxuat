// PDF báo cáo A4 tạo ngay trên máy (pdf-lib + phông Be Vietnam Pro trong public/fonts). Không gọi dịch vụ ngoài.
// Mỗi trang: đầu trang logo + tên công ty đang chọn (MST, địa chỉ), tiêu đề + kỳ; dấu chìm logo; chân "Trang x/y"; cuối: ô ký.
import { PDFDocument, rgb, type PDFFont, type PDFPage, type PDFImage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'

export type PdfCot = { head: string; w: number; right?: boolean }
export type PdfKhoi =
  | { kieu: 'muc'; ten: string }
  | { kieu: 'bang'; cot: PdfCot[]; dong: string[][]; dam?: number[] }
  | { kieu: 'cap'; dong: [string, string][] }
  | { kieu: 'chu'; chu: string }
export type CongTyPdf = { ten: string; mst?: string; dia_chi?: string; dien_thoai?: string; logo?: string; giam_doc?: string; ke_toan?: string }
export type BaoCaoPdf = { tieuDe: string; ky: string; congTy: CongTyPdf; khoi: PdfKhoi[]; nguoiIn?: string; oKy?: string[]; tenKy?: string[] }

const W = 595.28, H = 841.89, ML = 36, MR = 36, TOP = 118, FOOT = 30, CW = W - ML - MR
const NAVY = rgb(0.043, 0.165, 0.357), INK = rgb(0.07, 0.09, 0.12), MUTED = rgb(0.38, 0.42, 0.5), LINE = rgb(0.78, 0.8, 0.84), HEAD = rgb(0.94, 0.95, 0.965)
const sach = (s: unknown) => String(s ?? '').replace(/[\u2212\u2013\u2014]/g, '-').replace(/\u00d7/g, 'x').replace(/[\u2192]/g, '->').replace(/[\u2026]/g, '...')

function ngat(f: PDFFont, t: string, size: number, max: number) {
  const out: string[] = []; let line = ''
  for (const w of sach(t).replace(/\s+/g, ' ').trim().split(' ')) {
    const n = line ? line + ' ' + w : w
    if (f.widthOfTextAtSize(n, size) <= max) { line = n; continue }
    if (line) out.push(line)
    line = ''; for (const ch of w) { if (f.widthOfTextAtSize(line + ch, size) > max && line) { out.push(line); line = '' } line += ch }
  }
  if (line) out.push(line); return out.length ? out : ['']
}
async function bytes(url: string) { try { const r = await fetch(url); return r.ok ? new Uint8Array(await r.arrayBuffer()) : undefined } catch { return undefined } }
const tuDataUrl = (d: string) => { const b = atob(d.split(',')[1] || ''); const o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o }
async function nhungLogo(doc: PDFDocument, src?: string): Promise<PDFImage | undefined> {
  const base = import.meta.env.BASE_URL || '/'
  const b = src ? (src.startsWith('data:') ? tuDataUrl(src) : await bytes(src)) : await bytes(base + 'brand-mark.png')
  if (!b || b.length < 8) return undefined
  try { return b[0] === 0xff && b[1] === 0xd8 ? await doc.embedJpg(b) : await doc.embedPng(b) } catch { return undefined }
}

export async function taoPdf(bc: BaoCaoPdf): Promise<Uint8Array> {
  const base = import.meta.env.BASE_URL || '/'
  const [fr, fb] = await Promise.all([bytes(base + 'fonts/BeVietnamPro-Regular.ttf'), bytes(base + 'fonts/BeVietnamPro-Bold.ttf')])
  if (!fr || !fb) throw new Error('Không tải được phông chữ tiếng Việt để xuất PDF')
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit)
  const R = await doc.embedFont(fr, { subset: true }), B = await doc.embedFont(fb, { subset: true }), logo = await nhungLogo(doc, bc.congTy.logo)
  const pages: PDFPage[] = []; let pg!: PDFPage, y = 0
  const moi = () => { pg = doc.addPage([W, H]); pages.push(pg); y = H - TOP }
  const can = (h: number) => { if (y - h < FOOT + 10) moi() }
  const chu = (s: string, x: number, yy: number, size: number, f: PDFFont, color = INK) => pg.drawText(sach(s), { x, y: yy, size, font: f, color })
  moi()
  for (const k of bc.khoi) {
    if (k.kieu === 'muc') { can(40); y -= 14; chu(k.ten, ML, y, 11, B, NAVY); y -= 5; pg.drawLine({ start: { x: ML, y }, end: { x: W - MR, y }, thickness: 1, color: NAVY }); y -= 8 }
    else if (k.kieu === 'chu') { for (const l of ngat(R, k.chu, 8.5, CW)) { can(12); y -= 11; chu(l, ML, y, 8.5, R, MUTED) } y -= 4 }
    else if (k.kieu === 'cap') {
      const half = CW / 2
      for (let i = 0; i < k.dong.length; i += 2) { can(16); y -= 13
        for (const [j, d] of [k.dong[i], k.dong[i + 1]].entries()) { if (!d) continue; const x = ML + j * half; chu(d[0], x, y, 8.5, R, MUTED); const v = sach(d[1]), vw = B.widthOfTextAtSize(v, 9.5); chu(v, x + half - 10 - vw, y, 9.5, B) }
        pg.drawLine({ start: { x: ML, y: y - 4 }, end: { x: W - MR, y: y - 4 }, thickness: 0.4, color: LINE }) }
      y -= 6
    } else {
      const tong = k.cot.reduce((a, c) => a + c.w, 0), ws = k.cot.map((c) => (c.w / tong) * CW), pad = 4, sz = 8
      const dau = () => { can(20); const h = 16; pg.drawRectangle({ x: ML, y: y - h, width: CW, height: h, color: HEAD }); let x = ML
        k.cot.forEach((c, i) => { const t = sach(c.head), tw = B.widthOfTextAtSize(t, 7.5); chu(t, c.right ? x + ws[i] - pad - tw : x + pad, y - 11, 7.5, B, NAVY); x += ws[i] }); y -= h }
      dau()
      if (!k.dong.length) { y -= 12; chu('Không có số liệu trong kỳ.', ML + pad, y, 8, R, MUTED); y -= 4 }
      k.dong.forEach((d, ri) => {
        const f = k.dam?.includes(ri) || (k.dam?.includes(-1) && ri === k.dong.length - 1) ? B : R
        const ls = d.map((c, i) => ngat(f, c, sz, ws[i] - pad * 2)), h = Math.max(...ls.map((l) => l.length)) * (sz + 2) + 6
        if (y - h < FOOT + 10) { moi(); dau() }
        let x = ML; ls.forEach((l, i) => { l.forEach((t, li) => { const tw = f.widthOfTextAtSize(t, sz); chu(t, k.cot[i].right ? x + ws[i] - pad - tw : x + pad, y - 10 - li * (sz + 2), sz, f) }); x += ws[i] })
        y -= h; pg.drawLine({ start: { x: ML, y }, end: { x: W - MR, y }, thickness: 0.4, color: LINE })
      })
      y -= 8
    }
  }
  // ô ký
  const oKy = bc.oKy ?? ['Người lập', 'Kế toán', 'Giám đốc'], tenKy = bc.tenKy ?? [bc.nguoiIn || '', bc.congTy.ke_toan || '', bc.congTy.giam_doc || '']
  can(110); y -= 10; const d = new Date(Date.now() + 7 * 3600e3).toISOString(), noi = `Ngày ${d.slice(8, 10)} tháng ${d.slice(5, 7)} năm ${d.slice(0, 4)}`
  chu(noi, W - MR - R.widthOfTextAtSize(noi, 9), y, 9, R); y -= 18
  const cw = CW / oKy.length
  oKy.forEach((l, i) => { const cx = ML + cw * i + cw / 2; chu(l, cx - B.widthOfTextAtSize(sach(l), 9) / 2, y, 9, B); chu('(Ký, họ tên)', cx - R.widthOfTextAtSize('(Ký, họ tên)', 7.5) / 2, y - 12, 7.5, R, MUTED)
    if (tenKy[i]) chu(tenKy[i], cx - R.widthOfTextAtSize(sach(tenKy[i]), 8.5) / 2, y - 72, 8.5, R) })
  // đầu trang, dấu chìm, chân trang mọi trang
  const ten = bc.congTy.ten || 'Công ty', inLuc = `In lúc ${d.slice(11, 16)} ${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`
  pages.forEach((p, i) => {
    pg = p
    if (logo) { const s = Math.min(280 / logo.width, 280 / logo.height); p.drawImage(logo, { x: (W - logo.width * s) / 2, y: (H - logo.height * s) / 2, width: logo.width * s, height: logo.height * s, opacity: 0.07 }) }
    else { const w = B.widthOfTextAtSize(sach(ten), 24); p.drawText(sach(ten), { x: (W - w) / 2, y: H / 2, size: 24, font: B, color: NAVY, opacity: 0.07 }) }
    const top = H - 18; let lw = 36, lh = 36
    if (logo) { const s = Math.min(44 / logo.width, 44 / logo.height); lw = logo.width * s; lh = logo.height * s; p.drawImage(logo, { x: ML, y: top - lh, width: lw, height: lh }) }
    else p.drawRectangle({ x: ML, y: top - 36, width: 36, height: 36, color: NAVY })
    const tx = ML + lw + 8; chu(ten, tx, top - 12, 10, B, NAVY)
    const phu = [bc.congTy.dia_chi, bc.congTy.mst ? `MST: ${bc.congTy.mst}` : '', bc.congTy.dien_thoai ? `ĐT: ${bc.congTy.dien_thoai}` : ''].filter(Boolean).join('  ·  ')
    if (phu) chu(phu, tx, top - 25, 7.5, R, MUTED)
    chu(inLuc, W - MR - R.widthOfTextAtSize(inLuc, 7.5), top - 12, 7.5, R, MUTED)
    if (bc.nguoiIn) { const t = `Người in: ${bc.nguoiIn}`; chu(t, W - MR - R.widthOfTextAtSize(sach(t), 7.5), top - 25, 7.5, R, MUTED) }
    const ty = Math.min(top - lh, top - 30) - 18
    chu(bc.tieuDe, ML, ty, 12.5, B, NAVY); chu(bc.ky, ML, ty - 15, 9, R)
    p.drawLine({ start: { x: ML, y: ty - 24 }, end: { x: W - MR, y: ty - 24 }, thickness: 1.4, color: NAVY })
    const ft = `Trang ${i + 1}/${pages.length}`
    p.drawLine({ start: { x: ML, y: FOOT }, end: { x: W - MR, y: FOOT }, thickness: 0.6, color: LINE })
    chu(ft, (W - R.widthOfTextAtSize(ft, 8)) / 2, FOOT - 14, 8, R, MUTED); chu(ten, ML, FOOT - 14, 7, R, MUTED)
  })
  doc.setTitle(sach(`${bc.tieuDe} - ${ten} - ${bc.ky}`)); doc.setAuthor(sach(ten)); doc.setLanguage('vi')
  return doc.save()
}
/** Tải file PDF xuống máy. */
export function taiPdf(b: Uint8Array, ten: string) {
  const url = URL.createObjectURL(new Blob([b as BlobPart], { type: 'application/pdf' })), a = document.createElement('a')
  a.href = url; a.download = ten.endsWith('.pdf') ? ten : ten + '.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000)
}
export const tienPdf = (n: number) => { const v = Math.round((+n || 0) / 1000) * 1000; return (v < 0 ? '-' : '') + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ' }
export const soPdf = (n: number, d = 1) => (Math.round((+n || 0) * 10 ** d) / 10 ** d).toLocaleString('vi-VN')
/** Thông tin đầu PDF lấy từ công ty ĐANG CHỌN (Cài đặt chung › Thông tin công ty). */
export const congTyPdf = (t: { name: string; profile?: { legalName?: string; taxCode?: string; address?: string; phone?: string; logo?: string; director?: string; chiefAccountant?: string } }): CongTyPdf =>
  ({ ten: t.profile?.legalName || t.name, mst: t.profile?.taxCode, dia_chi: t.profile?.address, dien_thoai: t.profile?.phone, logo: t.profile?.logo, giam_doc: t.profile?.director, ke_toan: t.profile?.chiefAccountant })
