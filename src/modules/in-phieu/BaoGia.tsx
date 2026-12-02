// Mẫu in BÁO GIÁ và HỢP ĐỒNG MUA BÁN từ đơn hàng (/in/bao-gia/<id>, /in/hop-dong/<id>) → In / Lưu PDF bằng trình duyệt.
// Số liệu: đơn + dòng hàng + khách (máy chủ), thông tin công ty (Cài đặt › Thông tin công ty), thuế suất (Tham số › Hoá đơn).
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, Printer } from 'lucide-react'
import { currentUser, getDB } from '../../core/store'
import { num, viDate } from '../../core/format'
import { setNganh, sx } from '../../core/sx-api'
import { explainError } from '../../ui/kit'

type D = { don: any; dong: any[]; sp: Record<string, any>; khach: any; vat: number | null }
async function tai(id: string): Promise<D> {
  const don = (await sx.get<any>('don-hang', id)).item, dong = (await sx.list<any>('don-hang-dong')).items.filter((d) => d.don_id === id)
  const sp = Object.fromEntries((await sx.list<any>('san-pham?nganh=tat-ca')).items.map((s) => [s.id, s])), khach = (await sx.get<any>('khach', don.khach_id)).item
  let vat: number | null = null
  try { const c = await sx.getPath<Record<string, any>>('cau-hinh'), n = parseFloat(String(c['hoa-don']?.thueSuat ?? '')); vat = Number.isFinite(n) ? n : null } catch { /* không có quyền đọc cấu hình → ghi "chưa gồm VAT" */ }
  return { don, dong, sp, khach, vat }
}
export default function BaoGiaIn() {
  const { kind = '', id = '' } = useParams(), [sp] = useSearchParams(), nav = useNavigate(), u = currentUser(), hd = kind === 'hop-dong'
  const t = getDB().tenants.find((x) => x.id === u?.tenantId), p = t?.profile
  const [d, setD] = useState<D | null>(null), [err, setErr] = useState('')
  useEffect(() => { const n = sp.get('nganh'); if (n) setNganh(n); tai(id).then(setD, (e) => setErr(explainError(e))) }, [id, sp])
  const tien = (d?.dong ?? []).reduce((a, r) => a + Math.round((r.don_gia ?? 0) * r.so_luong), 0), thue = d?.vat != null ? Math.round(tien * d.vat / 100) : 0
  const k = d?.khach, don = d?.don, so = hd ? don?.so_hop_dong || don?.so : don?.so
  const cty = p?.legalName || t?.name || 'Tên công ty (nhập ở Cài đặt)'
  return <div className="print-page bg-white text-black min-h-full p-6 max-w-[800px] mx-auto text-[13.5px]">
    <div className="no-print flex gap-2 mb-4"><button type="button" className="btn-ghost btn-sm" onClick={() => nav(-1)}><ArrowLeft className="w-4 h-4" />Quay lại</button><button type="button" className="btn-primary btn-sm" onClick={() => print()}><Printer className="w-4 h-4" />In / Lưu PDF</button></div>
    {err && <p className="no-print text-center text-[#d9262c] mb-3" role="alert">Không tải được: {err}</p>}
    {!d && !err && <p className="no-print text-center mb-3">Đang tải…</p>}
    {hd ? <div className="text-center"><b>CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><div>Độc lập – Tự do – Hạnh phúc</div><div className="mt-1">———————</div></div>
      : <div className="flex justify-between"><div><b>{cty}</b><div>{p?.address || 'Địa chỉ: …'}</div><div>{p?.taxCode ? 'MST: ' + p.taxCode : ''}{p?.phone ? ' · ĐT: ' + p.phone : ''}</div></div><div className="text-right">Số: <b>{so ?? '…'}</b><div>Ngày: {viDate(don?.ngay ?? new Date().toISOString().slice(0, 10))}</div></div></div>}
    <h1 className="text-center text-[18px] font-bold my-4">{hd ? 'HỢP ĐỒNG MUA BÁN' : 'BẢNG BÁO GIÁ'}</h1>
    {hd && <p className="text-center -mt-3 mb-3">Số: {so ?? '…'} · Ngày {viDate(don?.ngay_chot || don?.ngay || new Date().toISOString().slice(0, 10))}</p>}
    {hd ? <div className="space-y-1">
      <p><b>BÊN BÁN (Bên A): {cty}</b><br />Địa chỉ: {p?.address || '…'} · MST: {p?.taxCode || '…'}<br />Đại diện: {p?.director || '…'} · Tài khoản: {p?.bankAccount || '…'} {p?.bankName || ''}</p>
      <p><b>BÊN MUA (Bên B): {k?.ten || '…'}</b><br />Địa chỉ: {k?.dia_chi || '…'} · MST: {k?.mst || '…'} · ĐT: {k?.dien_thoai || '…'}</p>
      <p className="mt-2"><b>Điều 1. Hàng hoá, số lượng, giá</b></p>
    </div> : <p>Kính gửi: <b>{k?.ten || '…'}</b>{k?.dia_chi ? ' – ' + k.dia_chi : ''}<br />{cty} trân trọng báo giá như sau:</p>}
    <table className="w-full border-collapse mt-2 [&_td]:border [&_th]:border [&_td]:border-black [&_th]:border-black [&_td]:px-2 [&_th]:px-2 [&_td]:py-1">
      <thead><tr><th>STT</th><th>Tên hàng / quy cách</th><th>ĐVT</th><th>Số lượng</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead>
      <tbody>{(d?.dong ?? []).map((r, i) => { const s = d!.sp[r.san_pham_id]; return <tr key={r.id}><td className="text-center">{i + 1}</td><td>{s ? `${s.ma} – ${s.ten}` : r.san_pham_id}</td><td>{s?.dvt ?? ''}</td><td className="text-right">{num(r.so_luong, 1)}</td><td className="text-right">{num(r.don_gia ?? 0)}</td><td className="text-right">{num(Math.round((r.don_gia ?? 0) * r.so_luong))}</td></tr> })}</tbody>
      <tfoot>
        <tr><td colSpan={5} className="text-right">Cộng tiền hàng</td><td className="text-right"><b>{num(tien)}</b></td></tr>
        {d?.vat != null ? <><tr><td colSpan={5} className="text-right">Thuế GTGT {d.vat}%</td><td className="text-right">{num(thue)}</td></tr><tr><td colSpan={5} className="text-right"><b>Tổng thanh toán</b></td><td className="text-right"><b>{num(tien + thue)}</b></td></tr></>
          : <tr><td colSpan={6} className="text-right italic">Giá chưa gồm thuế GTGT</td></tr>}
      </tfoot>
    </table>
    {hd ? <div className="space-y-1 mt-3">
      <p><b>Điều 2. Giao hàng, thanh toán và các thoả thuận khác</b></p><p className="whitespace-pre-line">{don?.dieu_khoan || 'Theo thoả thuận của hai bên.'}</p>
      <p><b>Điều 3. Trách nhiệm chung</b></p><p>Hai bên cam kết thực hiện đúng các điều khoản. Tranh chấp (nếu có) được giải quyết bằng thương lượng; không thương lượng được thì đưa ra Toà án có thẩm quyền. Hợp đồng lập thành 02 bản, mỗi bên giữ 01 bản, có giá trị như nhau.</p>
    </div> : <div className="mt-3 space-y-1">
      {don?.dieu_khoan && <div><b>Điều kiện:</b><p className="whitespace-pre-line">{don.dieu_khoan}</p></div>}
      <p>Báo giá có hiệu lực đến: <b>{don?.han_bao_gia ? viDate(don.han_bao_gia) : '…'}</b></p>
    </div>}
    <div className="grid grid-cols-2 text-center mt-8 gap-2">{(hd ? ['ĐẠI DIỆN BÊN A', 'ĐẠI DIỆN BÊN B'] : ['Xác nhận của khách hàng', 'Người báo giá']).map((x) => <div key={x}><b>{x}</b><div className="text-[12px]">(Ký, ghi rõ họ tên{hd ? ', đóng dấu' : ''})</div></div>)}</div>
  </div>
}
