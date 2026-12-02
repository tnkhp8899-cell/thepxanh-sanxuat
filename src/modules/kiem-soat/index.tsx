// GIÁM SÁT (đợt giám sát): duyệt nhiều cấp, cảnh báo nhập liệu, nhật ký thao tác (chỉ đọc), cài đặt ngưỡng duyệt. Màn chỉ huy = trang mục lớn /owner/giam-sat.
import { lazy } from 'react'
import { AlertTriangle, CheckCheck, History, SlidersHorizontal } from 'lucide-react'
import Hub from '../../ui/Hub'
import { laChu, quyenMuc } from '../../core/quyen'
const Duyet = lazy(() => import('./Duyet')), CanhBao = lazy(() => import('./CanhBao')), NhatKy = lazy(() => import('./NhatKy')), CaiDat = lazy(() => import('./CaiDatDuyet'))

export default function KiemSoatPage() {
  return <Hub base="/owner/kiem-soat" label="Giám sát" sections={[
    { k: 'duyet', label: 'Duyệt nhiều cấp', icon: CheckCheck, el: () => <Duyet /> },
    { k: 'canh-bao', label: 'Cảnh báo nhập liệu', icon: AlertTriangle, el: () => <CanhBao />, hidden: quyenMuc('giam-sat') === false },
    { k: 'nhat-ky', label: 'Nhật ký thao tác', icon: History, el: () => <NhatKy />, hidden: quyenMuc('nhat-ky') === false },
    { k: 'cai-dat', label: 'Ngưỡng duyệt', icon: SlidersHorizontal, el: () => <CaiDat />, hidden: !laChu() && quyenMuc('tham-so', 's') !== true },
  ]} />
}
