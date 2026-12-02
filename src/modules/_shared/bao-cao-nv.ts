// PDF báo cáo tháng của 1 nhân viên (công, sản lượng, lương) — dùng chung cho trang quản lý (Lương › Báo cáo tháng NV) và app nhân viên.
// Số lấy từ bản chụp máy chủ lúc gửi (sx_bao_cao_nv.du_lieu); không có quyền xem lương thì máy chủ đã bỏ phần lương.
import { taoPdf, taiPdf, tienPdf, soPdf, type CongTyPdf, type PdfKhoi } from '../../core/pdf'

const ngayVi = (s: string) => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : ''
export function khoiBaoCaoNv(d: any): PdfKhoi[] {
  const k: PdfKhoi[] = [{ kieu: 'cap', dong: [['Mã nhân viên', d.nv?.ma ?? ''], ['Họ tên', d.nv?.ten ?? ''], ['Bộ phận / chức vụ', [d.nv?.bo_phan, d.nv?.chuc_vu].filter(Boolean).join(' · ')]] }]
  const cc = d.cham_cong || {}
  k.push({ kieu: 'muc', ten: 'Chấm công' }, { kieu: 'cap', dong: [['Số ngày có chấm công', String(cc.ngay ?? 0)], ['Tổng công', soPdf(cc.cong ?? 0, 2)], ['Đi muộn / về sớm', `${cc.muon ?? 0} / ${cc.som ?? 0} lần`], ['Chấm xa xưởng', `${cc.xa ?? 0} lần`]] })
  if (cc.dong?.length) k.push({ kieu: 'bang', cot: [{ head: 'Ngày', w: 60 }, { head: 'Vào', w: 70 }, { head: 'Ra', w: 70 }, { head: 'Công', w: 60, right: true }, { head: 'Ghi chú', w: 200 }], dong: cc.dong.map((r: any) => [ngayVi(r.ngay), r.vao ?? '', r.ra ?? '', soPdf(r.cong ?? 0, 2), [r.co_vao, r.co_ra].filter((x: string) => x && x !== 'ok').join(', ')]) })
  const sl = d.san_luong || []
  k.push({ kieu: 'muc', ten: 'Sản lượng' })
  if (!sl.length) k.push({ kieu: 'chu', chu: 'Không có sản lượng trong tháng.' })
  else {
    const coTien = sl.some((r: any) => r.tien != null)
    k.push({ kieu: 'bang', cot: [{ head: 'Ngày', w: 60 }, { head: 'SL đạt', w: 80, right: true }, { head: 'Kg cân', w: 80, right: true }, ...(coTien ? [{ head: 'Đơn giá', w: 90, right: true }, { head: 'Tiền', w: 100, right: true }] : [])],
      dong: [...sl.map((r: any) => [ngayVi(r.ngay), soPdf(r.sl_dat ?? 0), soPdf(r.kg_can ?? 0), ...(coTien ? [r.don_gia ? `${tienPdf(r.don_gia)}/${r.don_vi ?? ''}` : '', tienPdf(r.tien ?? 0)] : [])]),
        ['Cộng', soPdf(sl.reduce((a: number, r: any) => a + (r.sl_dat || 0), 0)), soPdf(sl.reduce((a: number, r: any) => a + (r.kg_can || 0), 0)), ...(coTien ? ['', tienPdf(sl.reduce((a: number, r: any) => a + (r.tien || 0), 0))] : [])]], dam: [sl.length] })
  }
  const l = d.luong
  if (l) {
    k.push({ kieu: 'muc', ten: l.da_chot ? 'Lương (đã chốt)' : 'Lương (tạm tính, chưa chốt)' })
    const dong: [string, string][] = [['Số công', soPdf(l.cong ?? 0, 2)], ['Tiền công', tienPdf(l.tien_cong)], ['Lương cố định', tienPdf(l.co_ban)], ['Tiền sản lượng', tienPdf(l.tien_sl)], ['Hoa hồng', tienPdf(l.hoa_hong)], ['Phụ cấp', tienPdf(l.phu_cap)], ['Thưởng', tienPdf(l.thuong)], ['Phạt', tienPdf(l.phat)], ['Đã ứng', tienPdf(l.ung)], ['BHXH', tienPdf(l.bhxh)], ['THỰC LĨNH', tienPdf(l.thuc_linh)]]
    k.push({ kieu: 'cap', dong: dong.filter(([t, v]) => t === 'THỰC LĨNH' || t === 'Số công' || (v !== '0đ' && v !== '0')) })
  }
  return k
}
export async function xuatPdfBaoCaoNv(item: { thang: string; du_lieu: any }, congTy: CongTyPdf, nguoiIn?: string) {
  const [y, m] = item.thang.split('-'), b = await taoPdf({ tieuDe: 'BÁO CÁO THÁNG NHÂN VIÊN', ky: `Tháng ${m}/${y}`, congTy, nguoiIn, khoi: khoiBaoCaoNv(item.du_lieu), oKy: ['Người lập', 'Nhân viên xác nhận'], tenKy: [nguoiIn || '', item.du_lieu?.nv?.ten ?? ''] })
  taiPdf(b, `bao-cao-thang-${item.du_lieu?.nv?.ma ?? 'nv'}-${item.thang}`)
}
