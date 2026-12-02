// Tổng kết kỳ: chọn Từ/Đến ngày → xem nhanh → xuất PDF (logo công ty đang chọn, dấu chìm, "Trang x/y", ô ký). Số từ GET /sx/tong-ket.
import { useState } from 'react'
import { FileDown } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { sx } from '../../core/sx-api'
import { explainError } from '../../ui/kit'
import { addDays, todayISO, viDate } from '../../core/format'
import { Field } from '../../ui/ops'
import { toast } from '../../ui/kit'
import { congTyPdf, taiPdf, taoPdf, tienPdf, soPdf, type PdfKhoi } from '../../core/pdf'
import { Note } from '../../ui/Note'

type Tk = { tu: string; den: string; muc: Record<string, any> }
export default function TongKet() {
  const { s, user } = useOwnerCtx(), dau = todayISO().slice(0, 8) + '01'
  const [tu, setTu] = useState(dau), [den, setDen] = useState(todayISO()), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const xuat = async () => {
    setBusy(true); setErr('')
    try {
      const r = await sx.getPath<Tk>(`tong-ket?tu=${tu}&den=${den}`)
      const b = await taoPdf({ tieuDe: 'BÁO CÁO TỔNG KẾT KỲ', ky: `Từ ${viDate(r.tu)} đến ${viDate(r.den)}`, congTy: congTyPdf(s.tenant), nguoiIn: user.name, khoi: khoiTongKet(r) })
      taiPdf(b, `tong-ket-${r.tu}_${r.den}`); toast('Đã xuất PDF tổng kết')
    } catch (e) { setErr(explainError(e)) } finally { setBusy(false) }
  }
  const nhanh = (n: number) => { setDen(todayISO()); setTu(n === 0 ? dau : addDays(todayISO(), -n)) }
  return <div className="space-y-3">
    <Note>Số thật của công ty đang chọn trong kỳ: bán hàng, thu chi theo khoản mục, sản xuất, kho dây, nhân sự{' '}và lãi lỗ từng tháng (nếu bạn có quyền xem giá vốn). PDF có logo công ty, dấu chìm, số trang và ô ký.</Note>
    <div className="card p-3 flex flex-wrap items-end gap-3">
      <Field label="Từ ngày"><input className="input" type="date" value={tu} max={den} onChange={(e) => setTu(e.target.value)} /></Field>
      <Field label="Đến ngày"><input className="input" type="date" value={den} min={tu} onChange={(e) => setDen(e.target.value)} /></Field>
      <div className="flex flex-wrap gap-1.5"><button type="button" className="btn-ghost btn-sm" onClick={() => nhanh(0)}>Tháng này</button><button type="button" className="btn-ghost btn-sm" onClick={() => nhanh(6)}>7 ngày</button><button type="button" className="btn-ghost btn-sm" onClick={() => nhanh(29)}>30 ngày</button></div>
      <button type="button" className="btn-primary btn-md sm:ml-auto" disabled={busy || !tu || !den} onClick={xuat}><FileDown className="w-4 h-4" />{busy ? 'Đang tạo PDF…' : 'Xuất PDF tổng kết'}</button>
    </div>
    {err && <p className="text-[13px] text-[var(--bad)]" role="alert">{err}</p>}
  </div>
}
/** Dựng các khối PDF từ số liệu tổng kết (phần nào không có quyền thì máy chủ không trả → bỏ qua). */
export function khoiTongKet(r: Tk): PdfKhoi[] {
  const m = r.muc, k: PdfKhoi[] = [], sum = (a: any[] = [], f: string) => a.reduce((x, d) => x + (Number(d[f]) || 0), 0)
  const ban = (m.ban ?? []) as any[], tc = (m.thu_chi ?? []) as any[]
  const tong: [string, string][] = []
  if (m.ban) tong.push(['Doanh thu bán', tienPdf(sum(ban.filter((d) => d.loai === 'Bán'), 'dt'))], ['Doanh thu gia công', tienPdf(sum(ban.filter((d) => d.loai !== 'Bán'), 'dt'))], ['Số đơn hàng mới', String(m.don ?? 0)])
  if (m.thu_chi) { const thu = sum(tc.filter((d) => d.loai === 'thu'), 'v'), chi = sum(tc.filter((d) => d.loai === 'chi'), 'v'); tong.push(['Tổng thu', tienPdf(thu)], ['Tổng chi', tienPdf(chi)], ['Thu − chi', tienPdf(thu - chi)]) }
  if (m.san_xuat) tong.push(['Sản lượng (kg cân)', soPdf(sum(m.san_xuat, 'kg')) + ' kg'])
  if (m.day) tong.push(['Nhập dây & NVL', soPdf(m.day.nhap) + ' kg'], ['Xuất dây (sản xuất)', soPdf(m.day.xuat) + ' kg'])
  if (m.nhan_su) tong.push(['Nhân viên đang làm', String(m.nhan_su.nv)], ['Tổng công', soPdf(m.nhan_su.cong)])
  k.push({ kieu: 'muc', ten: '1. Tổng quan kỳ' }, tong.length ? { kieu: 'cap', dong: tong } : { kieu: 'chu', chu: 'Bạn chưa được cấp quyền xem số liệu nào.' })
  if (m.kqkd?.length) k.push({ kieu: 'muc', ten: 'Kết quả kinh doanh theo tháng (cả tháng)' }, { kieu: 'chu', chu: 'Lãi lỗ tính theo tháng trọn vẹn (lương chốt cuối tháng, chi phí chung phân bổ theo %), nên tháng đầu/cuối có thể rộng hơn kỳ đã chọn.' },
    { kieu: 'bang', cot: [{ head: 'Tháng', w: 12 }, { head: 'Doanh thu', w: 18, right: true }, { head: 'Giá vốn', w: 18, right: true }, { head: 'Lãi gộp', w: 18, right: true }, { head: 'LN sau thuế', w: 18, right: true }],
      dong: [...m.kqkd.map((x: any) => [x.thang.slice(5) + '/' + x.thang.slice(0, 4), tienPdf(x.dt), tienPdf(x.gia_von), tienPdf(x.lai_gop), tienPdf(x.lnst)]), ['Cộng', tienPdf(sum(m.kqkd, 'dt')), tienPdf(sum(m.kqkd, 'gia_von')), tienPdf(sum(m.kqkd, 'lai_gop')), tienPdf(sum(m.kqkd, 'lnst'))]], dam: [-1] })
  if (m.ban) k.push({ kieu: 'muc', ten: 'Bán hàng theo hạng mục & nhóm hàng' }, { kieu: 'bang', cot: [{ head: 'Hạng mục', w: 18 }, { head: 'Loại', w: 10 }, { head: 'Nhóm hàng', w: 22 }, { head: 'Số lượng', w: 12, right: true }, { head: 'Kg cân', w: 12, right: true }, { head: 'Doanh thu', w: 18, right: true }],
    dong: [...ban.map((d) => [d.hang_muc, d.loai, d.nhom, soPdf(d.sl), soPdf(d.kg), tienPdf(d.dt)]), ...(ban.length ? [['Cộng', '', '', soPdf(sum(ban, 'sl')), soPdf(sum(ban, 'kg')), tienPdf(sum(ban, 'dt'))]] : [])], dam: ban.length ? [-1] : [] })
  if (m.khach) k.push({ kieu: 'muc', ten: '10 khách doanh thu cao nhất' }, { kieu: 'bang', cot: [{ head: '#', w: 5 }, { head: 'Khách hàng', w: 55 }, { head: 'Phiếu xuất', w: 15, right: true }, { head: 'Doanh thu', w: 25, right: true }], dong: m.khach.map((d: any, i: number) => [String(i + 1), d.ten, String(d.phieu), tienPdf(d.dt)]) })
  if (m.thu_chi) k.push({ kieu: 'muc', ten: 'Thu chi theo khoản mục' }, { kieu: 'bang', cot: [{ head: 'Loại', w: 8 }, { head: 'Hạng mục', w: 20 }, { head: 'Khoản mục', w: 37 }, { head: 'Số phiếu', w: 10, right: true }, { head: 'Số tiền', w: 25, right: true }], dong: tc.map((d) => [d.loai === 'thu' ? 'Thu' : 'Chi', d.hang_muc, d.khoan_muc, String(d.n), tienPdf(d.v)]) })
  if (m.san_xuat) k.push({ kieu: 'muc', ten: 'Sản xuất theo hạng mục' }, { kieu: 'bang', cot: [{ head: 'Hạng mục', w: 40 }, { head: 'Số lệnh có báo SL', w: 20, right: true }, { head: 'Số lượng đạt', w: 20, right: true }, { head: 'Kg cân', w: 20, right: true }], dong: m.san_xuat.map((d: any) => [d.hang_muc, String(d.lenh), soPdf(d.sl), soPdf(d.kg)]) })
  if (m.nhan_su?.luong?.length) k.push({ kieu: 'muc', ten: 'Bảng lương đã chốt trong kỳ' }, { kieu: 'bang', cot: [{ head: 'Tháng', w: 30 }, { head: 'Số người', w: 30, right: true }, { head: 'Thực lĩnh', w: 40, right: true }], dong: m.nhan_su.luong.map((d: any) => [d.thang.slice(5) + '/' + d.thang.slice(0, 4), String(d.n), tienPdf(d.v)]) })
  return k
}
