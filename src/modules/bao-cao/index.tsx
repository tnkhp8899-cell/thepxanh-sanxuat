import { Calculator, FileText } from 'lucide-react'
import Hub from '../../ui/Hub'
import { Card } from '../../ui/owner'
import { DataTable } from '../../ui/ops'
import { num } from '../../core/format'
import { chenhLechCuoiThang } from '../../../shared/sx-logic.js'
import { kg, SampleBanner, useLocal } from '../_shared/bits'
import { PHIEU_DAY } from '../_shared/sample'
import { tonTheoLoaiMa } from '../_shared/calc'

const SL = [
  { ma_sp: 'RD-2x1x1-8x10-MK', kg_tp: 18500, gia_von_dm: 18500 * 24900 },
  { ma_sp: 'TD-6x2x0.3-6x8-PVC', kg_tp: 6200, gia_von_dm: 6200 * 31800 },
  { ma_sp: 'LH-4.0-100x100-ĐP', kg_tp: 9300, gia_von_dm: 9300 * 20600 },
]
export default function BaoCaoPage() {
  return <Hub base="/owner/bao-cao" label="Báo cáo" sections={[
    { k: 'chenh-lech', label: 'Giá vốn & chênh lệch tháng', icon: Calculator, el: () => <ChenhLech /> },
    { k: 'tong-hop', label: 'Tổng hợp kho', icon: FileText, el: () => <TongHop /> },
  ]} />
}
function ChenhLech() {
  const r = chenhLechCuoiThang(SL, { luong: 98_000_000, dien: 41_500_000 }, { luong_dkg: 2600, dien_dkg: 1150 })
  return <><SampleBanner extra="Hằng ngày: giá vốn = dây (kg × giá BQ mã dây) + lương & điện theo định mức đ/kg. Cuối tháng nhập lương + điện thực tế → chênh lệch phân bổ theo kg thành phẩm (đối chiếu lại với cách tính trong Excel)." />
    <div className="grid sm:grid-cols-4 gap-2.5 mb-3 text-[13.5px]">
      <Card title="Lương theo định mức"><div className="px-3.5 pb-3">{num(r.dm_luong)} đ</div></Card>
      <Card title="Chênh lệch lương"><div className="px-3.5 pb-3">{num(r.cl_luong)} đ</div></Card>
      <Card title="Điện theo định mức"><div className="px-3.5 pb-3">{num(r.dm_dien)} đ</div></Card>
      <Card title="Chênh lệch điện"><div className="px-3.5 pb-3">{num(r.cl_dien)} đ</div></Card>
    </div>
    <DataTable foot rows={r.dong} cols={[{ h: 'Mã hàng', r: (d) => <b>{d.ma_sp}</b>, f: 'Cộng' }, { h: 'Kg thành phẩm', num: true, r: (d) => kg(d.kg_tp), f: kg(r.tong_kg) }, { h: 'Giá vốn định mức', num: true, r: (d) => `${num(d.gia_von_dm)} đ` }, { h: 'Phân bổ chênh lệch', num: true, r: (d) => `${num(d.phan_bo_cl)} đ` }, { h: 'Giá vốn thực tế', num: true, r: (d) => `${num(d.gia_von_thuc)} đ` }, { h: 'Đ/kg thực tế', num: true, r: (d) => num(d.gia_von_thuc / d.kg_tp) }]} /></>
}
function TongHop() {
  const [p] = useLocal('phieu-day', PHIEU_DAY)
  return <><SampleBanner /><DataTable rows={tonTheoLoaiMa(p)} cols={[{ h: 'Loại mạ', r: (g) => <b>{g.loai_ma}</b> }, { h: 'Tồn', num: true, r: (g) => kg(g.ton_kg) }, { h: 'Giá trị', num: true, r: (g) => `${num(g.gia_tri)} đ` }]} /></>
}
