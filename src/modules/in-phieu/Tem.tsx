// Tem QR: tem-lenh (lệnh sản xuất) · tem-cuon (cuộn dây = phiếu nhập dây). ?so=N in N tem giống nhau. Khổ ~70×45 mm, nhiều tem / trang A4.
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, Printer } from 'lucide-react'
import { currentUser, getDB } from '../../core/store'
import { num, viDate } from '../../core/format'
import { sx } from '../../core/sx-api'
import { explainError } from '../../ui/kit'
import { QrSvg, linkQr } from '../_shared/qr'

type Tem = { tieuDe: string; so: string; dong: [string, string][]; link: string }
async function tai(kind: string, id: string): Promise<Tem> {
  if (kind === 'tem-lenh') {
    const l = (await sx.get<any>('lenh', id)).item, sp = l.san_pham_id ? (await sx.get<any>('san-pham', l.san_pham_id)).item : null, qc = !sp && l.quy_cach_id ? (await sx.get<any>('quy-cach', l.quy_cach_id)).item : null
    return { tieuDe: 'LỆNH SẢN XUẤT', so: l.so, link: linkQr('lenh', l.id), dong: [['Hàng', sp ? `${sp.ma} – ${sp.ten}` : qc ? `${qc.ma} – ${qc.ten}` : '—'], ['Số lượng', `${num(l.so_luong)} ${l.dvt ?? ''}`], ['Bắt đầu', viDate(l.ngay_bat_dau)], ['Hạn', viDate(l.han_hoan_thanh)]] }
  }
  const p = (await sx.get<any>('kho-day', id)).item, d = (await sx.get<any>('ma-day', p.ma_day_id)).item, n = p.ncc_id ? (await sx.get<any>('ncc', p.ncc_id)).item : null
  return { tieuDe: 'CUỘN DÂY', so: d.ma, link: linkQr('cuon', p.id), dong: [['Khối lượng', `${num(p.kg, 1)} kg`], ['Phiếu nhập', `${p.so} · ${viDate(p.ngay)}`], ['NCC', n?.ten ?? '—'], ['Dây', d.ten || (d.duong_kinh_mm ? `Ø${num(d.duong_kinh_mm, 1)} mm` : '')]] }
}
export default function TemQr() {
  const { kind = '', id = '' } = useParams(), [q] = useSearchParams(), nav = useNavigate(), n = Math.max(1, Math.min(40, Number(q.get('so')) || 1))
  const u = currentUser(), t = getDB().tenants.find((x) => x.id === u?.tenantId), ct = t?.profile?.shortName || t?.name || ''
  const [d, setD] = useState<Tem | null>(null), [err, setErr] = useState('')
  useEffect(() => { tai(kind, id).then(setD, (e) => setErr(explainError(e))) }, [kind, id])
  return <div className="print-page bg-white text-black min-h-full p-4 max-w-[800px] mx-auto">
    <div className="no-print flex gap-2 mb-3"><button type="button" className="btn-ghost btn-sm" onClick={() => nav(-1)}><ArrowLeft className="w-4 h-4" />Quay lại</button><button type="button" className="btn-primary btn-sm" disabled={!d} onClick={() => print()}><Printer className="w-4 h-4" />In tem</button><span className="text-[12px] text-muted self-center">Quét bằng camera điện thoại là mở thẳng {kind === 'tem-lenh' ? 'lệnh trên Kanban' : 'cuộn trong Kho dây'}.</span></div>
    {err && <p className="text-[#d9262c]" role="alert">Không tải được: {err}</p>}
    {d && <div className="grid grid-cols-2 gap-2">{Array.from({ length: n }, (_, i) => <div key={i} className="border border-black rounded p-2 flex gap-2 break-inside-avoid" style={{ minHeight: '45mm' }}>
      <QrSvg text={d.link} size={120} />
      <div className="text-[11.5px] leading-tight min-w-0"><div className="text-[10px]">{ct} · {d.tieuDe}</div><div className="text-[20px] font-bold my-0.5 break-all">{d.so}</div>
        {d.dong.map(([k, v]) => <div key={k}><span className="text-[10px]">{k}: </span><b>{v}</b></div>)}</div>
    </div>)}</div>}
  </div>
}
