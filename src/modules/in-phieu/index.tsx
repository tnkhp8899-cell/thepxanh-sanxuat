// Mẫu in đợt 1 (khung): phiếu xuất kho kiêm biên bản giao hàng, phiếu nhập kho, phiếu trả hàng gia công.
// Thông tin công ty lấy từ Cài đặt › Thông tin công ty (không điền sẵn). Số liệu trên mẫu là DỮ LIỆU MẪU.
import { useParams, useNavigate } from 'react-router'
import { Printer, ArrowLeft } from 'lucide-react'
import { currentUser, getDB } from '../../core/store'
import { num, viDate } from '../../core/format'
import { PHIEU_DAY, GC_SO } from '../_shared/sample'

const TITLE: Record<string, string> = { 'xuat-kho': 'PHIẾU XUẤT KHO KIÊM BIÊN BẢN GIAO HÀNG', 'nhap-kho': 'PHIẾU NHẬP KHO', 'tra-gia-cong': 'PHIẾU TRẢ HÀNG GIA CÔNG' }
export default function PrintSx() {
  const { kind = '', id = '' } = useParams(), nav = useNavigate(), u = currentUser()
  const t = getDB().tenants.find((x) => x.id === u?.tenantId), p = t?.profile
  const rows: { ten: string; dvt: string; sl: number; kg?: number }[] =
    kind === 'nhap-kho' ? PHIEU_DAY.filter((x) => x.so === id).map((x) => ({ ten: `Dây ${x.ma_day}`, dvt: 'kg', sl: x.kg, kg: x.kg }))
    : kind === 'tra-gia-cong' ? [...new Set(GC_SO.filter((g) => g.khach === id).map((g) => g.ma_day))].map((m) => ({ ten: `Thành phẩm gia công từ dây ${m} (mẫu)`, dvt: 'cái', sl: 0 }))
    : [{ ten: 'Rọ đá 2×1×1 m, mắt 8×10, mạ kẽm (mẫu)', dvt: 'cái', sl: 150, kg: 1987.5 }]
  if (!TITLE[kind]) return <div className="p-6">Không có mẫu in này.</div>
  return <div className="print-page bg-white text-black min-h-full p-6 max-w-[800px] mx-auto text-[13.5px]">
    <div className="no-print flex gap-2 mb-4"><button type="button" className="btn-ghost btn-sm" onClick={() => nav(-1)}><ArrowLeft className="w-4 h-4" />Quay lại</button><button type="button" className="btn-primary btn-sm" onClick={() => print()}><Printer className="w-4 h-4" />In</button></div>
    <div className="flex justify-between"><div><b>{p?.legalName || t?.name || 'Tên công ty (nhập ở Cài đặt)'}</b><div>{p?.address || 'Địa chỉ: …'}</div><div>{p?.taxCode ? 'MST: ' + p.taxCode : 'MST: …'}</div></div><div className="text-right">Số: <b>{id}</b><div>Ngày: {viDate(new Date().toISOString().slice(0, 10))}</div></div></div>
    <h1 className="text-center text-[18px] font-bold my-4">{TITLE[kind]}</h1>
    <p className="text-center text-[12px] mb-3">(Bản mẫu khung – số liệu là DỮ LIỆU MẪU)</p>
    <div>{kind === 'nhap-kho' ? 'Nhà cung cấp / người giao' : 'Khách hàng / người nhận'}: ……………………………… {kind !== 'nhap-kho' && <>Xe / biển số: ………………</>}</div>
    <table className="w-full border-collapse mt-3 [&_td]:border [&_th]:border [&_td]:border-black [&_th]:border-black [&_td]:px-2 [&_th]:px-2 [&_td]:py-1">
      <thead><tr><th>STT</th><th>Tên hàng / quy cách</th><th>ĐVT</th><th>Số lượng</th><th>Kg cân</th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><td className="text-center">{i + 1}</td><td>{r.ten}</td><td>{r.dvt}</td><td className="text-right">{r.sl ? num(r.sl, 1) : ''}</td><td className="text-right">{r.kg ? num(r.kg, 1) : ''}</td></tr>)}</tbody>
    </table>
    <div className="grid grid-cols-4 text-center mt-8 gap-2">{(kind === 'nhap-kho' ? ['Người lập', 'Người giao', 'Thủ kho', 'Kế toán'] : ['Người lập', 'Thủ kho', 'Người vận chuyển', 'Người nhận hàng']).map((x) => <div key={x}><b>{x}</b><div className="text-[12px]">(Ký, ghi rõ họ tên)</div></div>)}</div>
  </div>
}
