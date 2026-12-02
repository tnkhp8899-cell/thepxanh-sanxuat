// Mẫu in đợt 1 (khung): phiếu xuất kho kiêm biên bản giao hàng, phiếu nhập kho, phiếu trả hàng gia công.
// Thông tin công ty lấy từ Cài đặt › Thông tin công ty. Số liệu lấy từ máy chủ (/api/sx).
import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router'
import { Printer, ArrowLeft } from 'lucide-react'
import { currentUser, getDB } from '../../core/store'
import { num, viDate } from '../../core/format'
import { sx } from '../../core/sx-api'
import { explainError } from '../../ui/kit'
import TemQr from './Tem'
import BaoGiaIn from './BaoGia'

const TITLE: Record<string, string> = { 'xuat-kho': 'PHIẾU XUẤT KHO KIÊM BIÊN BẢN GIAO HÀNG', 'nhap-kho': 'PHIẾU NHẬP KHO', 'tra-gia-cong': 'PHIẾU TRẢ HÀNG GIA CÔNG' }
type Dong = { ten: string; dvt: string; sl: number; kg?: number | null }
/** Lấy số liệu thật cho mẫu in: xuat-kho = id phiếu kho TP, nhap-kho = id phiếu kho dây, tra-gia-cong = id khách. */
async function taiPhieu(kind: string, id: string): Promise<{ so: string; ngay?: string; doiTac: string; xe?: string; rows: Dong[] }> {
  if (kind === 'xuat-kho') {
    const p = (await sx.get<any>('kho-tp', id)).item, sp = (await sx.get<any>('san-pham', p.san_pham_id)).item, k = p.khach_id ? (await sx.get<any>('khach', p.khach_id)).item : null
    return { so: p.so, ngay: p.ngay, doiTac: k ? `${k.ten}${k.dia_chi ? ' – ' + k.dia_chi : ''}` : (p.nguoi_nhan ?? ''), xe: p.xe ?? '', rows: [{ ten: `${sp.ma} – ${sp.ten}`, dvt: sp.dvt ?? '', sl: p.so_luong, kg: p.kg_can }] }
  }
  if (kind === 'nhap-kho') {
    const p = (await sx.get<any>('kho-day', id)).item, d = (await sx.get<any>('ma-day', p.ma_day_id)).item, n = p.ncc_id ? (await sx.get<any>('ncc', p.ncc_id)).item : null
    return { so: p.so, ngay: p.ngay, doiTac: n?.ten ?? '', rows: [{ ten: `Dây ${d.ma}${d.ten ? ' – ' + d.ten : ''}`, dvt: 'kg', sl: p.kg, kg: p.kg }] }
  }
  const k = (await sx.get<any>('khach', id)).item, so = (await sx.getPath<{ items: any[] }>('so-gc?khach=' + id)).items
  return { so: 'TGC-' + k.ma, doiTac: k.ten, rows: so.map((r) => ({ ten: `Dây ${r.ma_day} (nhận ${num(r.nhan, 1)} kg, đã dùng ${num(r.da_dung, 1)} kg)`, dvt: 'kg', sl: r.con_lai, kg: r.con_lai })) }
}
export default function PrintSx() {
  const { kind = '' } = useParams()
  return kind.startsWith('tem-') ? <TemQr /> : kind === 'bao-gia' || kind === 'hop-dong' ? <BaoGiaIn /> : <PhieuIn />
}
function PhieuIn() {
  const { kind = '', id = '' } = useParams(), nav = useNavigate(), u = currentUser()
  const t = getDB().tenants.find((x) => x.id === u?.tenantId), p = t?.profile
  const [d, setD] = useState<Awaited<ReturnType<typeof taiPhieu>> | null>(null), [err, setErr] = useState('')
  useEffect(() => { if (TITLE[kind]) taiPhieu(kind, id).then(setD, (e) => setErr(explainError(e))) }, [kind, id])
  const rows = d?.rows ?? []
  if (!TITLE[kind]) return <div className="p-6">Không có mẫu in này.</div>
  return <div className="print-page bg-white text-black min-h-full p-6 max-w-[800px] mx-auto text-[13.5px]">
    <div className="no-print flex gap-2 mb-4"><button type="button" className="btn-ghost btn-sm" onClick={() => nav(-1)}><ArrowLeft className="w-4 h-4" />Quay lại</button><button type="button" className="btn-primary btn-sm" onClick={() => print()}><Printer className="w-4 h-4" />In</button></div>
    <div className="flex justify-between"><div><b>{p?.legalName || t?.name || 'Tên công ty (nhập ở Cài đặt)'}</b><div>{p?.address || 'Địa chỉ: …'}</div><div>{p?.taxCode ? 'MST: ' + p.taxCode : 'MST: …'}</div></div><div className="text-right">Số: <b>{d?.so ?? '…'}</b><div>Ngày: {viDate(d?.ngay ?? new Date().toISOString().slice(0, 10))}</div></div></div>
    <h1 className="text-center text-[18px] font-bold my-4">{TITLE[kind]}</h1>
    {err && <p className="no-print text-center text-[#d9262c] mb-3" role="alert">Không tải được phiếu: {err}</p>}
    {!d && !err && <p className="no-print text-center mb-3">Đang tải…</p>}
    <div>{kind === 'nhap-kho' ? 'Nhà cung cấp / người giao' : 'Khách hàng / người nhận'}: <b>{d?.doiTac || '………………………………'}</b> {kind !== 'nhap-kho' && <>— Xe / biển số: {d?.xe || '………………'}</>}</div>
    <table className="w-full border-collapse mt-3 [&_td]:border [&_th]:border [&_td]:border-black [&_th]:border-black [&_td]:px-2 [&_th]:px-2 [&_td]:py-1">
      <thead><tr><th>STT</th><th>Tên hàng / quy cách</th><th>ĐVT</th><th>Số lượng</th><th>Kg cân</th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><td className="text-center">{i + 1}</td><td>{r.ten}</td><td>{r.dvt}</td><td className="text-right">{r.sl ? num(r.sl, 1) : ''}</td><td className="text-right">{r.kg ? num(r.kg, 1) : ''}</td></tr>)}</tbody>
    </table>
    <div className="grid grid-cols-4 text-center mt-8 gap-2">{(kind === 'nhap-kho' ? ['Người lập', 'Người giao', 'Thủ kho', 'Kế toán'] : ['Người lập', 'Thủ kho', 'Người vận chuyển', 'Người nhận hàng']).map((x) => <div key={x}><b>{x}</b><div className="text-[12px]">(Ký, ghi rõ họ tên)</div></div>)}</div>
  </div>
}
