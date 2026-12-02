import { Download, Package, Printer, Truck } from 'lucide-react'
import { useNavigate } from 'react-router'
import Hub from '../../ui/Hub'
import { DataTable, Toolbar } from '../../ui/ops'
import { num, viDate } from '../../core/format'
import { kg, SampleBanner } from '../_shared/bits'
import { TP } from '../_shared/sample'

const GIAO = [
  { so: 'PX-2612-001', ngay: '2026-12-02', khach: 'Khách hàng mẫu 01', hang: 'RD-2x1x1-8x10-MK', sl: 150, kg: 1987.5, xe: 'Xe giao mẫu' },
  { so: 'PX-2612-002', ngay: '2026-12-02', khach: 'Khách hàng mẫu 02', hang: 'LH-4.0-100x100-ĐP', sl: 820, kg: 820, xe: 'Khách tự lấy' },
]
export default function ThanhPhamPage() {
  return <Hub base="/owner/thanh-pham" label="Thành phẩm" sections={[
    { k: 'ton', label: 'Tồn thành phẩm', icon: Package, el: () => <><SampleBanner /><DataTable rows={TP} cols={[{ h: 'Mã hàng', r: (t) => <b>{t.ma}</b> }, { h: 'Tên', r: (t) => t.ten }, { h: 'ĐVT', r: (t) => t.dvt }, { h: 'Tồn', num: true, r: (t) => num(t.ton) }, { h: 'Khối lượng', num: true, r: (t) => kg(t.kg) }]} /></> },
    { k: 'giao-hang', label: 'Xuất kho / giao hàng', icon: Truck, el: () => <Giao /> },
  ]} />
}
function Giao() {
  const nav = useNavigate()
  const csv = () => {
    const head = ['so', 'ngay', 'khach', 'ma_hang', 'so_luong', 'kg_can'], esc = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s }
    const body = '\ufeff' + [head.join(','), ...GIAO.map((g) => [g.so, g.ngay, g.khach, g.hang, g.sl, g.kg].map(esc).join(','))].join('\r\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv' })); a.download = 'xuat-hoa-don-mau.csv'; a.click(); URL.revokeObjectURL(a.href)
  }
  return <><SampleBanner extra="Kg nhập tay theo cân. File xuất để đẩy sang phần mềm hoá đơn (định dạng cột chốt khi biết phần mềm hoá đơn đang dùng)." />
    <Toolbar><button type="button" className="btn-ghost btn-md" onClick={csv}><Download className="w-4 h-4" />Xuất file cho phần mềm hoá đơn</button></Toolbar>
    <DataTable rows={GIAO} cols={[{ h: 'Số phiếu', r: (g) => <b>{g.so}</b> }, { h: 'Ngày', r: (g) => viDate(g.ngay) }, { h: 'Khách', r: (g) => g.khach }, { h: 'Mã hàng', r: (g) => g.hang }, { h: 'SL', num: true, r: (g) => num(g.sl) }, { h: 'Kg cân', num: true, r: (g) => kg(g.kg) }, { h: 'Xe', r: (g) => g.xe },
      { h: '', r: (g) => <button type="button" className="icon-btn" aria-label="In phiếu xuất kho kiêm biên bản giao hàng" onClick={() => nav(`/in/xuat-kho/${g.so}`)}><Printer className="w-4 h-4" /></button> }]} /></>
}
