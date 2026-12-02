// Khuôn trang module mới: chép thư mục này thành src/modules/<ten>/, sửa tên, gắn route trong OwnerApp.tsx (xem docs/MAP.md).
import { Boxes } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable } from '../../ui/ops'
import { SampleBanner } from '../_shared/bits'
import type { Mau } from './types'

const MAU: Mau[] = [{ id: '1', ten: 'Dòng mẫu' }]

export default function MauPage() {
  return <Hub base="/owner/mau" label="Mẫu" sections={[
    { k: 'danh-sach', label: 'Danh sách', icon: Boxes, el: () => <><SampleBanner extra="Thay dữ liệu mẫu bằng gọi api.list() khi nối máy chủ." /><DataTable rows={MAU} cols={[{ h: 'Tên', r: (x) => x.ten }]} /></> },
  ]} />
}
