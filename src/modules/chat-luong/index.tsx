import { ShieldCheck } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable } from '../../ui/ops'
import { viDate } from '../../core/format'
import { Pill, SampleBanner } from '../_shared/bits'
import { QC } from '../_shared/sample'
export default function QcPage() {
  return <Hub base="/owner/chat-luong" label="Chất lượng" sections={[{ k: 'phieu', label: 'Phiếu kiểm tra', icon: ShieldCheck, el: () => <><SampleBanner extra="Chỉ tiêu kiểm tra (mắt lưới, đường kính dây, lớp mạ / PVC, kích thước) sẽ lấy theo quy cách." />
    <DataTable rows={QC} cols={[{ h: 'Ngày', r: (q) => viDate(q.ngay) }, { h: 'Lệnh', r: (q) => <b>{q.lenh}</b> }, { h: 'Chỉ tiêu', r: (q) => q.chi_tieu }, { h: 'Kiểm', num: true, r: (q) => q.kiem }, { h: 'Lỗi', num: true, r: (q) => q.loi }, { h: 'Kết quả', r: (q) => q.kq === 'dat' ? <Pill cls="pill-ok">Đạt</Pill> : <Pill cls="pill-bad">Không đạt</Pill> }]} /></> }]} />
}
