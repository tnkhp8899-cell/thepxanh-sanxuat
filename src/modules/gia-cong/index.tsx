import { BookUser, Printer } from 'lucide-react'
import { useNavigate } from 'react-router'
import Hub from '../../ui/Hub'
import { Card } from '../../ui/owner'
import { DataTable } from '../../ui/ops'
import { kg, Pill, SampleBanner } from '../_shared/bits'
import { soGc } from '../_shared/calc'

const CB: Record<string, [string, string]> = { thieu: ['Thiếu – dùng quá lượng nhận', 'pill-bad'], vuot: ['Vượt định mức', 'pill-bad'], 'sap-het': ['Sắp hết', 'pill-warn'] }
export default function GiaCongPage() {
  return <Hub base="/owner/gia-cong" label="Dây gia công" sections={[{ k: 'so', label: 'Sổ dây theo khách', icon: BookUser, el: () => <So /> }]} />
}
function So() {
  const nav = useNavigate()
  return <><SampleBanner extra="Dây khách gửi gia công tách riêng từng khách, theo mã dây (nhận / đã dùng / còn lại). KHÔNG tính vào giá trị kho công ty." />
    {soGc().map((k) => <Card key={k.khach} title={k.khach} className="mb-3" right={<button type="button" className="btn-ghost btn-sm mr-2" onClick={() => nav(`/in/tra-gia-cong/${encodeURIComponent(k.khach)}`)}><Printer className="w-4 h-4" />Phiếu trả hàng gia công</button>}>
      <DataTable rows={k.dong} cols={[{ h: 'Mã dây', r: (d) => <b>{d.ma_day}</b> }, { h: 'Đã nhận', num: true, r: (d) => kg(d.nhan) }, { h: 'Đã dùng', num: true, r: (d) => kg(d.da_dung) }, { h: 'Đã trả', num: true, r: (d) => kg(d.da_tra) }, { h: 'Còn lại', num: true, r: (d) => <b>{kg(d.con_lai)}</b> }, { h: 'Cảnh báo', r: (d) => d.canh_bao ? <Pill cls={CB[d.canh_bao][1]}>{CB[d.canh_bao][0]}</Pill> : '—' }]} />
    </Card>)}</>
}
