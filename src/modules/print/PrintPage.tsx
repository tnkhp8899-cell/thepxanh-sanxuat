// Bản in A4 có tiêu đề công ty: phiếu thu/chi, lệnh điều xe, biên bản đối chiếu công nợ, báo giá, biên bản kiểm kê quỹ, biên bản giao nhận tài sản, phiếu lương.
import { payBank } from '../hr/payroll'
import { useEffect, type ReactNode } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { Printer, X } from 'lucide-react'
import { currentUser, scoped, useDB, type Scoped } from '../../core/store'
import { num, todayISO, viDate, initials } from '../../core/format'
import { docSo } from '../../core/docso'
import { debts, payslip, routeCosting } from '../finance/calc'
import { COND, GROUP, KIND } from '../assets/service'
import { Photo } from '../../ui/kit'
import { PI_LABEL } from '../hr/service'
import { VietQR } from '../hr/Payslip'
import { SigView, signerLine } from '../trips/receipt'
import type { Trip } from '../../core/types'

export default function PrintPage() {
  useDB((d) => d.version)
  const u = currentUser()!
  const ready = true
  const { kind = '', id = '' } = useParams(), [q] = useSearchParams()
  const s = scoped(u.tenantId)
  const body = ready ? render(s, kind, decodeURIComponent(id), q, u.role === 'driver' ? u.driverId : undefined) : null
  useTitle(body?.title)
  if (!ready) return <p className="p-8 text-center text-muted">Đang chuẩn bị bản in…</p>
  return (
    <div className="min-h-full bg-[#e9edf3] py-4 print:py-0 print:bg-white">
      <div className="no-print max-w-[210mm] mx-auto flex gap-2 mb-3 px-2">
        <button type="button" className="btn-primary btn-md" onClick={() => window.print()}><Printer className="w-4 h-4" />In / Lưu PDF</button>
        <button type="button" className="btn-ghost btn-md" onClick={() => (history.length > 1 ? history.back() : window.close())}><X className="w-4 h-4" />Đóng</button>
        <span className="text-[12.5px] text-[#475569] self-center">Mẹo: chọn “Lưu dưới dạng PDF” trong hộp thoại in để gửi Zalo/email.</span>
      </div>
      <div className="overflow-x-auto"><article className="doc">{body ? <><Header s={s} code={body.code} form={body.form} />{body.node}</> : <p>Không tìm thấy chứng từ hoặc bạn không có quyền xem.</p>}</article></div>
    </div>
  )
}
function useTitle(t?: string) { useEffect(() => { if (t) { const o = document.title; document.title = t; return () => { document.title = o } } }, [t]) }
function Header({ s, code, form }: { s: Scoped; code?: string; form?: ReactNode }) {
  const p = s.tenant.profile
  return (
    <header className="flex gap-3 items-start border-b-2 border-[#0b2a5b] pb-2 mb-2">
      {p?.logo ? <img src={p.logo} alt="" className="w-14 h-14 object-contain" /> : <div className="w-14 h-14 rounded-lg bg-[#0b2a5b] text-white grid place-items-center font-extrabold text-[18px]">{initials(p?.legalName || p?.shortName || s.tenant.name)}</div>}
      <div className="flex-1 text-[12px] leading-snug"><b className="block text-[14px] uppercase">{p?.legalName ?? s.tenant.name}</b>{p && <>Địa chỉ: {p.address}<br />MST: {p.taxCode} · ĐT: {p.phone}{p.email ? ` · ${p.email}` : ''}<br />{p.bankAccount && <>TK: {p.bankAccount} – {p.bankName}</>}</>}</div>
      <div className="text-right text-[11.5px] leading-snug">{form}{code && <><br />Số: <b>{code}</b></>}</div>
    </header>
  )
}
const Received = ({ t }: { t: Trip }) => (t.signatureId || t.signature) ? <div className="mt-3 border border-[#0b2a5b] p-2.5" data-testid="print-sign"><b>XÁC NHẬN ĐÃ NHẬN HÀNG</b> <i>(người nhận ký trên điện thoại lái xe)</i>
  <div className="flex gap-3 items-end mt-1.5"><div className="flex-1">Người nhận: <b>{signerLine(t)}</b>{t.completedAt ? <><br />Giao xong lúc: {new Date(t.completedAt).toLocaleString('vi-VN')}</> : ''}</div><SigView id={t.signatureId} legacy={t.signature} /></div></div> : null
const Sign = ({ cols }: { cols: [string, string?][] }) => <div className="sign" style={{ gridTemplateColumns: `repeat(${cols.length}, 1fr)` }}>{cols.map(([t, n]) => <div key={t}><b>{t}</b><i>(Ký, họ tên)</i><span>{n ?? ''}</span></div>)}</div>
const dateLine = (s: Scoped, d = todayISO()) => `${s.tenant.profile?.branches?.[0] ?? ''}${s.tenant.profile?.branches?.length ? ', ' : ''}ngày ${d.slice(8)} tháng ${d.slice(5, 7)} năm ${d.slice(0, 4)}`

function render(s: Scoped, kind: string, id: string, q: URLSearchParams, onlyDriver?: string): { title: string; code?: string; form?: ReactNode; node: ReactNode } | null {
  const P = s.tenant.profile, drv = (x?: string) => s.drivers.find((d) => d.id === x), veh = (x?: string) => s.vehicles.find((v) => v.id === x)
  if (kind === 'phieu') {
    const v = s.vouchers.find((x) => x.id === id); if (!v) return null
    if (onlyDriver && v.partyId !== onlyDriver) return null
    const thu = v.kind === 'thu', f = s.funds.find((x) => x.id === v.fundId)
    return { title: `${thu ? 'Phieu thu' : 'Phieu chi'} ${v.code}`, code: v.code, form: <><b>Mẫu số {thu ? '01' : '02'} - TT</b><br />(Ban hành theo Thông tư 133/2016/TT-BTC)</>, node: <>
      <h1>{thu ? 'PHIẾU THU' : 'PHIẾU CHI'}</h1><p className="text-center">Ngày {v.date.slice(8)} tháng {v.date.slice(5, 7)} năm {v.date.slice(0, 4)} · Quỹ: {f?.name}</p>
      <table className="noborder mt-3"><tbody>
        <tr><td className="w-[42%]">Họ và tên người {thu ? 'nộp' : 'nhận'} tiền:</td><td><b>{v.partyName}</b></td></tr>
        <tr><td>Địa chỉ / bộ phận:</td><td>{v.partyType === 'customer' ? s.customers.find((c) => c.id === v.partyId)?.address : v.partyType === 'driver' ? 'Lái xe – Đội vận tải' : ''}</td></tr>
        <tr><td>Lý do {thu ? 'nộp' : 'chi'}:</td><td>{v.reason}{v.bankRef ? ` (Ref ${v.bankRef})` : ''}</td></tr>
        <tr><td>Số tiền:</td><td><b>{num(v.amount)} đồng</b></td></tr><tr><td>Viết bằng chữ:</td><td><i>{docSo(v.amount)}</i></td></tr>
        <tr><td>Kèm theo:</td><td>........ chứng từ gốc</td></tr></tbody></table>
      <p className="text-right mt-3">{dateLine(s, v.date)}</p>
      <Sign cols={[['Giám đốc', P?.director], ['Kế toán trưởng', P?.chiefAccountant], ['Thủ quỹ', P?.cashier], [thu ? 'Người nộp tiền' : 'Người nhận tiền', v.partyName], ['Người lập phiếu']]} />
      <p className="mt-6 text-[12px]">Đã nhận đủ số tiền (viết bằng chữ): ..............................................................................................</p></> }
  }
  if (kind === 'lenh') {
    const t = s.trips.find((x) => x.id === id); if (!t || (onlyDriver && t.driverId !== onlyDriver)) return null
    const v = veh(t.vehicleId), tl = s.trailers.find((x) => x.id === t.trailerId), d = drv(t.driverId), cu = s.customers.find((c) => c.id === t.customerId), rt = s.routes.find((r) => r.id === t.routeId), cg = s.cargoTypes.find((c) => c.id === t.cargoTypeId)
    return { title: `Lenh dieu xe ${t.orderNo ?? t.code}`, code: t.orderNo ?? t.code, node: <>
      <h1>LỆNH ĐIỀU XE</h1><p className="text-center">Ngày {viDate(t.date)} · Giờ xuất phát {t.departAt}</p>
      <table className="mt-3"><tbody>
        <tr><th className="w-[30%] text-left">Lái xe</th><td>{d?.name} · ĐT {d?.phone} · Bằng {d?.licenseClass}</td></tr>
        <tr><th className="text-left">Đầu kéo / rơ moóc</th><td>{v?.plate} ({v?.model}) / {tl?.plate ?? '—'}</td></tr>
        <tr><th className="text-left">Khách hàng</th><td>{t.customer}{cu?.address ? ` – ${cu.address}` : ''}</td></tr>
        <tr><th className="text-left">Tuyến</th><td>{t.from} → {t.to} ({num(t.distanceKm)} km khứ hồi){rt ? ` · Mã tuyến ${rt.code}` : ''}</td></tr>
        <tr><th className="text-left">Giao tới</th><td>{t.deliveryAddress || cu?.address || t.to}{t.receiverName || t.receiverPhone || cu?.contact ? ` · Người nhận: ${t.receiverName || cu?.contact || ''} ${t.receiverPhone || cu?.phone || ''}` : ''}</td></tr>
        {!!t.stops?.length && <tr><th className="text-left">Điểm dừng</th><td>{t.stops.join(' → ')}</td></tr>}
        <tr><th className="text-left">Hàng hoá</th><td>{cg?.name ?? 'Thép'} · dự kiến {num(t.weightTons, 1)} tấn{t.weighKg ? ` · cân thực ${num(t.weighKg)} kg` : ''}</td></tr>
        <tr><th className="text-left">Định mức dầu</th><td>{t.fuelQuotaL ? `${num(t.fuelQuotaL)} lít` : '—'} (theo định mức {num(v?.fuelNormL100 ?? 0, 1)} L/100km)</td></tr>
        <tr><th className="text-left">Trạm ETC dự kiến</th><td>{rt?.stationIds.map((x) => s.etcStations.find((e) => e.id === x)?.name).filter(Boolean).join(', ') || '—'}</td></tr>
        <tr><th className="text-left">Tạm ứng kèm lệnh</th><td>{t.advance ? `${num(t.advance)}đ (quyết toán trong 7 ngày, kèm hoá đơn)` : 'Không'}</td></tr>
        <tr><th className="text-left">Ghi chú</th><td>{t.note ?? ''}</td></tr></tbody></table>
      <table className="mt-3"><thead><tr><th>Điểm</th><th>Giờ đến</th><th>Giờ đi</th><th>Số ODO</th><th>Xác nhận (ký, đóng dấu)</th></tr></thead><tbody>{['Nơi nhận hàng', 'Nơi giao hàng', 'Về bãi'].map((x) => <tr key={x}><td className="h-[44px]">{x}</td><td /><td /><td /><td /></tr>)}</tbody></table>
      <p className="text-[12px] mt-2">Lái xe kiểm tra xe, dụng cụ, giấy tờ (đăng ký/bản sao NH xác nhận, đăng kiểm, bảo hiểm) trước khi chạy; chấp hành tải trọng, tốc độ; chằng buộc thép đúng quy định.</p>
      <Received t={t} />
      <p className="text-right mt-3">{dateLine(s, t.date)}</p><Sign cols={[['Người điều xe'], ['Lái xe', d?.name], ['Thủ trưởng đơn vị', P?.director]]} /></> }
  }
  if (kind === 'bien-nhan') {
    const t = s.trips.find((x) => x.id === id); if (!t || (onlyDriver && t.driverId !== onlyDriver)) return null
    const v = veh(t.vehicleId), d = drv(t.driverId), cu = s.customers.find((c) => c.id === t.customerId), cg = s.cargoTypes.find((c) => c.id === t.cargoTypeId)
    return { title: `Bien nhan giao hang ${t.orderNo ?? t.code}`, code: (t.orderNo ?? t.code).replace('LĐX', 'BN'), node: <div data-testid="bien-nhan">
      <h1>BIÊN NHẬN GIAO HÀNG</h1><p className="text-center">Lệnh {t.orderNo ?? t.code} · Ngày {viDate(t.date)}</p>
      <table className="mt-3"><tbody>
        <tr><th className="w-[30%] text-left">Khách hàng</th><td>{t.customer}{cu?.address ? ` – ${cu.address}` : ''}</td></tr>
        <tr><th className="text-left">Giao tới</th><td>{t.deliveryAddress || cu?.address || t.to}</td></tr>
        <tr><th className="text-left">Hàng hoá</th><td>{cg?.name ?? 'Hàng hoá'} · {t.weighKg ? `${num(t.weighKg)} kg` : `${num(t.weightTons, 1)} tấn`}</td></tr>
        <tr><th className="text-left">Xe / lái xe</th><td>{v?.plate} · {d?.name}{d?.phone ? ` · ${d.phone}` : ''}</td></tr>
      </tbody></table>
      {!!t.podPhotoIds?.length && <div className="flex flex-wrap gap-2 mt-2">{t.podPhotoIds.map((p) => <Photo key={p} id={p} className="w-28 h-28 rounded" alt="Ảnh giao hàng" />)}</div>}
      <Received t={t} />
      {!(t.signatureId || t.signature) && <p className="mt-3">Chuyến chưa có chữ ký người nhận.</p>}
    </div> }
  }
  if (kind === 'giay-van-tai') {
    // Giấy vận tải – NĐ 158/2024/NĐ-CP, Điều 8 khoản 8, 9, 11. Đơn vị tự phát hành (giấy hoặc điện tử), lưu tối thiểu 03 năm.
    const t = s.trips.find((x) => x.id === id); if (!t || (onlyDriver && t.driverId !== onlyDriver)) return null
    const v = veh(t.vehicleId), tl = s.trailers.find((x) => x.id === t.trailerId), d = drv(t.driverId), cu = s.customers.find((c) => c.id === t.customerId), cg = s.cargoTypes.find((c) => c.id === t.cargoTypeId), lc = t.loadConfirm
    const no = t.gvtNo ?? (t.orderNo ?? t.code).replace('LĐX', 'GVT'), hdNo = t.contractNo ?? cu?.contractNo, hdDate = t.contractDate ?? cu?.contractDate
    return { title: `Giay van tai ${no}`, code: no, form: <><b>GIẤY VẬN TẢI</b><br /><i>(NĐ 158/2024/NĐ-CP)</i></>, node: <div data-testid="gvt">
      <h1>GIẤY VẬN TẢI</h1><p className="text-center">(Giấy vận chuyển) · Số {no} · Ngày {viDate(t.date)}</p>
      <table className="mt-3"><tbody>
        <tr><th className="w-[34%] text-left">1. Đơn vị vận tải</th><td>{P?.legalName ?? s.tenant.name}{P?.address ? ` – ${P.address}` : ''}{P?.phone ? ` · ĐT ${P.phone}` : ''}</td></tr>
        <tr><th className="text-left">2. Biển kiểm soát xe</th><td><b>{v?.plate ?? '—'}</b>{tl ? ` · Rơ moóc/SMRM ${tl.plate}` : ''}</td></tr>
        <tr><th className="text-left">3. Lái xe</th><td>{d?.name ?? '—'}{d?.licenseClass ? ` · GPLX hạng ${d.licenseClass}` : ''}{d?.phone ? ` · ĐT ${d.phone}` : ''}</td></tr>
        <tr><th className="text-left">4. Đơn vị / người thuê vận tải</th><td>{t.customer}{cu?.address ? ` – ${cu.address}` : ''}{cu?.taxCode ? ` · MST ${cu.taxCode}` : ''}</td></tr>
        <tr><th className="text-left">5. Hành trình</th><td>Điểm đầu: <b>{t.from}</b> → Điểm cuối: <b>{t.deliveryAddress || t.to}</b>{t.stops?.length ? ` · Điểm dừng: ${t.stops.join(' → ')}` : ''}</td></tr>
        <tr><th className="text-left">6. Hợp đồng vận chuyển</th><td>{hdNo ? <>Số <b>{hdNo}</b>{hdDate ? ` ký ngày ${viDate(hdDate)}` : ''}</> : 'Không có hợp đồng'}</td></tr>
        <tr><th className="text-left">7. Loại hàng & khối lượng</th><td>{cg?.name ?? 'Hàng hoá'} · dự kiến {num(t.weightTons, 1)} tấn{t.weighKg ? ` · cân thực ${num(t.weighKg)} kg` : ''}</td></tr>
        <tr><th className="text-left">8. Người nhận hàng</th><td>{t.receiverName || cu?.contact || '—'} {t.receiverPhone || cu?.phone || ''}</td></tr>
      </tbody></table>
      <div className="mt-3 border border-[#0b2a5b] p-2.5" data-testid="gvt-load"><b>XÁC NHẬN KHỐI LƯỢNG HÀNG ĐÃ XẾP LÊN XE</b> <i>(chủ hàng hoặc người được uỷ quyền / người xếp hàng – khoản 8 Điều 8)</i>
        {lc ? <div className="flex gap-3 items-end mt-1.5"><div className="flex-1">Khối lượng đã xếp: <b>{num(lc.kg)} kg</b><br />Người xác nhận: <b>{lc.name}</b><br />Thời điểm: {new Date(lc.at).toLocaleString('vi-VN')}{lc.lat != null ? ` · Vị trí ${lc.lat.toFixed(5)}, ${lc.lng?.toFixed(5)}` : ''}</div><SigView id={lc.signatureId} legacy={lc.signature} alt="Chữ ký xác nhận xếp hàng" /></div>
          : <p className="mt-1.5">Khối lượng đã xếp: ................ kg · Người xác nhận (ký, ghi rõ họ tên): ..............................................</p>}
      </div>
      <Received t={t} />
      <p className="text-[12px] mt-2">Lái xe mang theo giấy này (bản giấy) hoặc mở bản điện tử trên app lái xe khi được kiểm tra. Đơn vị vận tải lưu trữ Giấy vận tải của chuyến xe tối thiểu 03 năm (khoản 11 Điều 8 NĐ 158/2024/NĐ-CP). Không chở quá khối lượng cho phép tham gia giao thông.</p>
      <p className="text-right mt-3">{dateLine(s, t.date)}</p><Sign cols={[['Lái xe', d?.name], ['Thủ trưởng đơn vị vận tải', P?.director]]} /></div> }
  }
  if (kind === 'doi-chieu' && !onlyDriver) {
    const from = q.get('from') ?? todayISO().slice(0, 8) + '01', to = q.get('to') ?? todayISO()
    const d = debts(s, from, to).find((x) => x.c.id === id); if (!d) return null
    const pays = s.vouchers.filter((v) => v.kind === 'thu' && v.partyType === 'customer' && v.partyId === id && v.date >= from && v.date <= to)
    return { title: `Doi chieu cong no ${d.c.name} ${from}_${to}`, code: `ĐC-${to.slice(2, 4)}${to.slice(5, 7)}-${d.c.code}`, node: <>
      <h1>BIÊN BẢN ĐỐI CHIẾU CÔNG NỢ</h1><p className="text-center">Từ ngày {viDate(from)} đến ngày {viDate(to)}</p>
      <p className="mt-2">Hôm nay, {dateLine(s, to).replace(/^.*?ngày/, 'ngày')}, chúng tôi gồm:<br /><b>Bên A (bên vận chuyển):</b> {P?.legalName} – MST {P?.taxCode} – Đại diện: {P?.director}<br /><b>Bên B (khách hàng):</b> {d.c.name} – MST {d.c.taxCode} – Địa chỉ: {d.c.address}<br />Cùng đối chiếu công nợ cước vận chuyển như sau:</p>
      <table className="mt-2"><tbody><tr><td>(1) Nợ đầu kỳ</td><td className="text-right">{num(d.opening)}</td></tr><tr><td>(2) Phát sinh trong kỳ ({d.trips.length} chuyến – bảng kê đính kèm)</td><td className="text-right">{num(d.arising)}</td></tr><tr><td>(3) Bên B đã thanh toán / cấn trừ trong kỳ</td><td className="text-right">{num(d.paid + d.offset)}</td></tr><tr><th className="text-left">(4) = (1) + (2) − (3) Bên B còn phải thanh toán</th><th className="text-right">{num(d.closing)}</th></tr></tbody></table>
      <p className="mt-1"><i>Bằng chữ: {docSo(d.closing)}</i></p>
      <b className="block mt-3">Bảng kê chuyến phát sinh</b>
      <table className="text-[11.5px]"><thead><tr><th>STT</th><th>Ngày</th><th>Số lệnh</th><th>Biển số</th><th>Tuyến</th><th>Trọng lượng (kg)</th><th>Đơn giá</th><th>Thành tiền</th><th>Người nhận ký</th></tr></thead><tbody>{d.trips.sort((a, b) => a.date.localeCompare(b.date)).map((t, i) => <tr key={t.id}><td>{i + 1}</td><td>{viDate(t.date)}</td><td>{t.orderNo ?? t.code}</td><td>{veh(t.vehicleId)?.plate}</td><td>{t.from} – {t.to}</td><td className="text-right">{num(t.weighKg ?? t.weightTons * 1000)}</td><td className="text-right">{num(t.unitPrice ?? 0)}</td><td className="text-right">{num(t.revenue)}</td><td><span className="inline-flex items-center gap-1"><SigView id={t.signatureId} legacy={t.signature} className="h-7 w-14" />{t.signedBy?.name ?? (t.signature ? 'Đã ký' : '')}</span></td></tr>)}<tr><th colSpan={7} className="text-right">Cộng</th><th className="text-right">{num(d.arising)}</th><th></th></tr></tbody></table>
      {pays.length > 0 && <><b className="block mt-3">Các lần thanh toán / cấn trừ</b><table className="text-[11.5px]"><thead><tr><th>Ngày</th><th>Chứng từ</th><th>Nội dung</th><th>Số tiền</th></tr></thead><tbody>{pays.map((v) => <tr key={v.id}><td>{viDate(v.date)}</td><td>{v.code}</td><td>{v.reason}{v.offset ? ' (cấn trừ)' : ''}</td><td className="text-right">{num(v.amount)}</td></tr>)}</tbody></table></>}
      <p className="mt-3 text-[12px]">Đề nghị Bên B kiểm tra, xác nhận và gửi lại trong 07 ngày. Quá thời hạn trên nếu không có phản hồi, số liệu trên được coi là đúng.</p>
      <Sign cols={[['Đại diện Bên A', P?.director], ['Kế toán Bên A', P?.chiefAccountant], ['Đại diện Bên B'], ['Kế toán Bên B']]} /></> }
  }
  if (kind === 'bao-gia' && !onlyDriver) {
    const b = s.quotes.find((x) => x.id === id); if (!b) return null
    const cu = s.customers.find((c) => c.id === b.customerId), rc = routeCosting(s)
    return { title: `Bao gia ${b.code}`, code: b.code, node: <>
      <h1>BÁO GIÁ CƯỚC VẬN CHUYỂN</h1><p className="text-center">Ngày {viDate(b.date)} · Hiệu lực đến {viDate(b.validTo)}</p>
      <p className="mt-2">Kính gửi: <b>{cu?.name}</b><br />Địa chỉ: {cu?.address}<br />{P?.legalName} trân trọng gửi Quý khách bảng giá cước vận chuyển thép bằng đầu kéo + sơ mi rơ moóc như sau:</p>
      <table className="mt-2"><thead><tr><th>STT</th><th>Tuyến</th><th>Cự ly (km 1 chiều)</th><th>Tải trọng/chuyến</th><th>Đơn giá (đ/tấn)</th><th>Ghi chú</th></tr></thead><tbody>{b.lines.map((l, i) => { const r = s.routes.find((x) => x.id === l.routeId), c = rc.find((x) => x.r.id === l.routeId); return <tr key={i}><td>{i + 1}</td><td>{r?.from} → {r?.to}</td><td className="text-right">{num((r?.km ?? 0) / 2)}</td><td className="text-right">{num(r?.payloadTons ?? 0)} tấn</td><td className="text-right"><b>{num(l.unitPrice)}</b></td><td>{l.note ?? (c && l.unitPrice < c.minPrice ? '' : '')}</td></tr> })}</tbody></table>
      <p className="mt-2 text-[12.5px]">{b.note}</p><p className="text-[12.5px]">Giá đã gồm: nhiên liệu, phí cầu đường, lương lái xe, bảo hiểm hàng hoá trên đường theo quy định. Chưa gồm: bốc xếp tại kho, phí lưu bãi, phát sinh do thay đổi điểm giao.</p>
      <p className="text-right mt-3">{dateLine(s, b.date)}</p><Sign cols={[['Xác nhận của khách hàng'], ['Giám đốc', P?.director]]} /></> }
  }
  if (kind === 'kiem-ke' && !onlyDriver) {
    const c = s.cashCounts.find((x) => x.id === id); if (!c) return null
    const total = c.denoms.reduce((a, d) => a + d.value * d.qty, 0), f = s.funds.find((x) => x.id === c.fundId)
    return { title: `Bien ban kiem ke quy ${c.code}`, code: c.code, form: <><b>Mẫu số 08a - TT</b><br />(Ban hành theo Thông tư 133/2016/TT-BTC)</>, node: <>
      <h1>BIÊN BẢN KIỂM KÊ QUỸ</h1><p className="text-center">(Dùng cho VND) · {f?.name} · Hồi .... giờ .... ngày {viDate(c.date)}</p>
      <p className="mt-2">Ban kiểm kê gồm: {c.members.join('; ')}</p>
      <table className="mt-2"><thead><tr><th>STT</th><th>Diễn giải</th><th>Số lượng (tờ)</th><th>Số tiền</th></tr></thead><tbody>
        <tr><td>I</td><td><b>Số dư theo sổ quỹ</b></td><td /><td className="text-right"><b>{num(c.book)}</b></td></tr><tr><td>II</td><td><b>Số kiểm kê thực tế</b></td><td /><td className="text-right"><b>{num(total)}</b></td></tr>
        {c.denoms.filter((d) => d.qty).map((d, i) => <tr key={d.value}><td>{i + 1}</td><td>Loại {num(d.value)}</td><td className="text-right">{num(d.qty)}</td><td className="text-right">{num(d.value * d.qty)}</td></tr>)}
        <tr><td>III</td><td><b>Chênh lệch (III = II − I)</b></td><td /><td className="text-right"><b>{num(total - c.book)}</b></td></tr></tbody></table>
      <p className="mt-2">Lý do: {c.note || (total === c.book ? 'Khớp sổ' : '...................................')}<br />Kết luận sau khi kiểm kê quỹ: ......................................................................</p>
      <Sign cols={[['Kế toán trưởng', P?.chiefAccountant], ['Thủ quỹ', P?.cashier], ['Người chịu trách nhiệm kiểm kê quỹ']]} /></> }
  }
  if (kind === 'giao-nhan') {
    const h = s.handovers.find((x) => x.id === id); if (!h || (onlyDriver && h.driverId !== onlyDriver)) return null
    const v = veh(h.vehicleId), d = drv(h.driverId), fd = drv(h.fromDriverId), loss = h.lines.reduce((a, l) => a + (l.lossValue ?? 0), 0)
    return { title: `Bien ban giao nhan tai san ${h.code}`, code: h.code, node: <>
      <h1>BIÊN BẢN GIAO NHẬN TÀI SẢN THEO XE</h1><p className="text-center">{KIND[h.kind]} · {viDate(h.date)} {h.time} · Xe {v?.plate}</p>
      <p className="mt-2"><b>Bên giao:</b> {fd ? `${fd.name} (lái xe cũ)` : `${P?.legalName} – đại diện: ${h.createdBy}`}<br /><b>Bên nhận:</b> Lái xe {d?.name} – ĐT {d?.phone}</p>
      <table className="mt-2 text-[11.5px]"><thead><tr><th>STT</th><th>Tài sản</th><th>Nhóm</th><th>SL</th><th>Tình trạng</th><th>Ghi chú / serial</th><th>Giá trị thiếu/hỏng</th><th>Ảnh</th></tr></thead><tbody>{h.lines.map((l, i) => { const a = s.assets.find((x) => x.id === l.itemId); return <tr key={i}><td>{i + 1}</td><td>{a?.name}</td><td>{a ? GROUP[a.group] : ''}</td><td className="text-right">{l.qty}</td><td>{COND[l.condition].label}</td><td>{l.note ?? a?.serial ?? ''}</td><td className="text-right">{l.lossValue ? num(l.lossValue) : ''}</td><td className="w-[64px]">{l.photoIds[0] && <Photo id={l.photoIds[0]} className="w-[60px] h-[45px]" alt="" />}</td></tr> })}{loss > 0 && <tr><th colSpan={6} className="text-right">Tổng giá trị thiếu/hỏng/mất</th><th className="text-right">{num(loss)}</th><th /></tr>}</tbody></table>
      <p className="mt-2 text-[12px]">{h.note}{h.driverNote ? ` · Ý kiến lái xe: ${h.driverNote}` : ''}</p>
      <p className="text-[12px]">Bên nhận có trách nhiệm bảo quản tài sản trong thời gian sử dụng; mất/hỏng do lỗi chủ quan bồi thường theo giá trị ghi trên biên bản.</p>
      <p className="text-right mt-3">{dateLine(s, h.date)}</p>
      <div className="sign" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}><div><b>Bên giao</b><i>(Ký, họ tên)</i><span>{fd?.name ?? h.createdBy}</span></div><div><b>Bên nhận (lái xe)</b>{h.signature ? <img src={h.signature} alt="Chữ ký lái xe" className="h-[70px] mx-auto" /> : <i>(Ký, họ tên)</i>}<span>{d?.name}{h.confirmedAt ? ` · đã xác nhận ${new Date(h.confirmedAt).toLocaleString('vi-VN')}` : ''}</span></div></div></> }
  }
  if (kind === 'phieu-luong') {
    const m = q.get('m') ?? todayISO().slice(0, 7); if (onlyDriver && id !== onlyDriver) return null
    const d = drv(id); if (!d) return null
    const p = payslip(s, id, m)
    return { title: `Phieu luong T${m.slice(5)} ${d.name}`, code: `PL-${m.slice(2, 4)}${m.slice(5)}-${id.slice(-3)}`, node: <>
      <h1>PHIẾU LƯƠNG THÁNG {m.slice(5)}/{m.slice(0, 4)}</h1><p className="text-center">Lái xe: <b>{d.name}</b> · Xe {veh(d.vehicleId)?.plate ?? '—'}</p>
      <table className="mt-3"><tbody><tr><td>Số chuyến / km / tấn</td><td className="text-right">{p.trips.length} / {num(p.km)} / {num(p.tons, 1)}</td></tr><tr><td>Ngày chạy xe (tự ghi khi chạy xe)</td><td className="text-right">{p.days}</td></tr>
        <tr><td>(1) Lương chuyến</td><td className="text-right">{num(p.tripPay)}</td></tr><tr><td>(2) Phụ cấp, tăng ca</td><td className="text-right">{num(p.allowance)}</td></tr><tr><td>(3) Thưởng</td><td className="text-right">{num(p.bonus)}</td></tr>
        <tr><td>(4) Phạt</td><td className="text-right">{num(p.penalty)}</td></tr><tr><td>(5) Ứng lương</td><td className="text-right">{num(p.advance)}</td></tr><tr><td>(6) BHXH, BHYT, BHTN (10,5%)</td><td className="text-right">{num(p.ins)}</td></tr>
        <tr><th className="text-left">THỰC LĨNH = (1)+(2)+(3)−(4)−(5)−(6)</th><th className="text-right">{num(p.net)}</th></tr></tbody></table>
      <p><i>Bằng chữ: {docSo(p.net)}</i></p>
      {p.items.length > 0 && <table className="mt-2 text-[11.5px]"><thead><tr><th>Ngày</th><th>Khoản</th><th>Nội dung</th><th>Số tiền</th></tr></thead><tbody>{p.items.map((i) => <tr key={i.id}><td>{viDate(i.date)}</td><td>{PI_LABEL[i.type]}</td><td>{i.note}</td><td className="text-right">{num(i.amount)}</td></tr>)}</tbody></table>}
      {p.net > 0 && <div className="mt-3"><VietQR {...(() => { const b = payBank(s, d.id); return { bin: b?.bin, account: b?.account, holder: b?.holder } })()} amount={p.net} note={`Luong T${+m.slice(5)} ${d.name}`} /></div>}
      <Sign cols={[['Người lập', P?.chiefAccountant], ['Lái xe', d.name], ['Giám đốc', P?.director]]} /></> }
  }
  return null
}
