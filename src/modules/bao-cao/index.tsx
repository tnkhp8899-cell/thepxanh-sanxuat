// Báo cáo: tổng kết kỳ (PDF), giá thành thật theo SP / lệnh / hạng mục, ai làm gì, giá vốn & chênh lệch cuối tháng (số thật), tổng hợp tồn kho dây theo loại mạ (số thật).
import { lazy, useState } from 'react'
import { Calculator, FileDown, FileText, Scale, UsersRound } from 'lucide-react'
import { dacBiet } from '../../core/quyen'
import Hub from '../../ui/Hub'
import { DataTable, Field } from '../../ui/ops'
import { ErrorState } from '../../ui/kit'
import { num, vnd, todayISO } from '../../core/format'
import { kg } from '../_shared/bits'
import { Live, useOpts, useSx, nameOf } from '../_shared/crud'

const TongKet = lazy(() => import('./TongKet'))
const GiaThanh = lazy(() => import('./GiaThanh'))
const AiLamGi = lazy(() => import('./AiLamGi'))
export default function BaoCaoPage() {
  return <Hub base="/owner/bao-cao" label="Báo cáo" sections={[
    { k: 'tong-ket', label: 'Tổng kết kỳ (PDF)', icon: FileDown, el: () => <TongKet /> },
    { k: 'gia-thanh', label: 'Giá thành theo SP / lệnh', icon: Scale, el: () => <GiaThanh />, hidden: dacBiet('xem-gia-von') === false },
    { k: 'ai-lam-gi', label: 'Ai làm gì', icon: UsersRound, el: () => <AiLamGi /> },
    { k: 'chenh-lech', label: 'Giá vốn & chênh lệch tháng', icon: Calculator, el: () => <ChenhLech /> },
    { k: 'tong-hop', label: 'Tổng hợp kho dây', icon: FileText, el: () => <TongHop /> },
  ]} />
}
type Cl = { tong_kg: number; dm_luong: number; dm_dien: number; cl_luong: number; cl_dien: number; dong: { id: string; ma_sp: string; kg_tp: number; gia_von_dm: number; phan_bo_cl: number; gia_von_thuc: number }[] }
function ChenhLech() {
  const [th, setTh] = useState(todayISO().slice(0, 7)), { data, err, loading, reload } = useSx<never>('chenh-lech?thang=' + th), sp = useOpts('san-pham?nganh=tat-ca'), r = data as Cl | null
  return <><Live text="Hằng ngày: giá vốn = dây (kg × giá BQ) + lương & điện theo định mức đ/kg. Cuối tháng nhập lương + điện thực tế (Chi phí tháng) → chênh lệch phân bổ theo kg thành phẩm." />
    <div className="flex flex-wrap items-end gap-3 mb-3"><Field label="Tháng"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field></div>
    {err ? <ErrorState compact cause={err} onRetry={reload} /> : loading && !r ? <p className="text-muted text-sm" role="status">Đang tải…</p> : r && <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mb-3 text-[13.5px]">
        {[['Lương theo định mức', r.dm_luong], ['Chênh lệch lương', r.cl_luong], ['Điện theo định mức', r.dm_dien], ['Chênh lệch điện', r.cl_dien]].map(([l, v]) => <div key={l as string} className="card p-3"><span className="block text-[12.5px] text-muted">{l}</span><b className="text-[17px] tabular-nums">{vnd(v as number)}</b></div>)}
      </div>
      <DataTable foot rows={r.dong} cols={[{ h: 'Mã hàng', r: (d) => <b>{nameOf(sp, d.ma_sp)}</b>, f: 'Cộng' }, { h: 'Kg thành phẩm', num: true, r: (d) => kg(d.kg_tp), f: kg(r.tong_kg) },
        { h: 'Giá vốn định mức', num: true, r: (d) => vnd(d.gia_von_dm) }, { h: 'Phân bổ chênh lệch', num: true, r: (d) => vnd(d.phan_bo_cl) }, { h: 'Giá vốn thực tế', num: true, r: (d) => <b>{vnd(d.gia_von_thuc)}</b> }]} />
    </>}</>
}
function TongHop() {
  const { items, err, reload } = useSx<{ loai_ma: string; ton_kg: number; gia_tri?: number }>('ton-day?gop=loai-ma')
  if (err) return <ErrorState compact cause={err} onRetry={reload} />
  return <><Live text="Tồn kho dây của công ty gộp theo loại mạ (không gồm dây gia công của khách)." />
    <DataTable rows={items} cols={[{ h: 'Loại mạ', r: (g) => <b>{g.loai_ma}</b> }, { h: 'Tồn', num: true, r: (g) => kg(g.ton_kg) }, { h: 'Giá trị (giá BQ)', num: true, r: (g) => (g.gia_tri == null ? '—' : vnd(g.gia_tri)) }]} />
    <p className="text-[12px] text-muted mt-2">{items.length ? `${num(items.length)} loại mạ` : ''}</p></>
}
