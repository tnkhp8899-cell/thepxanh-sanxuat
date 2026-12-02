// HỒ SƠ PHÁP LÝ (đợt pháp lý): hạn sắp đến (gom mọi module, chỉ đọc), PCCC, giấy tờ công ty, môi trường, nhóm hồ sơ. File đính kèm: ảnh / PDF.
import { lazy } from 'react'
import { CalendarClock, FileBadge, FlameKindling, Leaf, ListTree } from 'lucide-react'
import Hub from '../../ui/Hub'
import { num, viDate } from '../../core/format'
import { HanPill } from '../_shared/han'
import { CrudTab, nameOf, useOpts, useSx, type Row } from '../_shared/crud'
import { TepDinhKem } from '../_shared/tep'
const HetHan = lazy(() => import('./HetHan'))

export const LOAI = [{ v: 'pccc', l: 'PCCC' }, { v: 'giay-to', l: 'Giấy tờ công ty' }, { v: 'moi-truong', l: 'Môi trường' }]
export default function HoSoPlPage() {
  return <Hub base="/owner/ho-so-pl" label="Hồ sơ pháp lý" sections={[
    { k: 'het-han', label: 'Hạn sắp đến', icon: CalendarClock, el: () => <HetHan /> },
    { k: 'pccc', label: 'PCCC', icon: FlameKindling, el: () => <HoSo loai="pccc" /> },
    { k: 'giay-to', label: 'Giấy tờ công ty', icon: FileBadge, el: () => <HoSo loai="giay-to" /> },
    { k: 'moi-truong', label: 'Môi trường', icon: Leaf, el: () => <HoSo loai="moi-truong" /> },
    { k: 'nhom', label: 'Nhóm hồ sơ', icon: ListTree, el: () => <Nhom /> },
  ]} />
}
function HoSo({ loai }: { loai: string }) {
  const nhom = useSx<Row>('ho-so-nhom'), nv = useOpts('nhan-vien'), opts = nhom.items.filter((n) => n.loai === loai).map((n) => ({ v: n.id, l: n.ten }))
  const ids = new Set(opts.map((o) => o.v)), pccc = loai === 'pccc'
  return <CrudTab table="ho-so" title={LOAI.find((l) => l.v === loai)!.l} addLabel="Thêm hồ sơ" filter={(r) => ids.has(r.nhom_id)} defaults={{ nhom_id: opts[0]?.v }}
    note="Nhắc trên chuông trước hạn (mặc định 30 ngày). Mở 1 dòng để đính kèm ảnh / PDF."
    extra={(r) => <TepDinhKem bang="ho-so" id={r.id} />}
    cols={[
      { h: 'Nhóm', r: (r) => nameOf(opts, r.nhom_id) }, { h: 'Tên', r: (r) => <b>{r.ten}</b> }, { h: 'Số hiệu', r: (r) => r.so_hieu ?? '' },
      ...(pccc ? [{ h: 'SL', num: true, r: (r: Row) => (r.so_luong != null ? num(r.so_luong) : '') }, { h: 'Vị trí', r: (r: Row) => r.vi_tri ?? '' }] : [{ h: 'Cơ quan cấp', r: (r: Row) => r.co_quan ?? '' }]),
      { h: 'Ngày cấp', r: (r) => viDate(r.ngay_cap) }, { h: 'Hết hạn', r: (r) => <HanPill han={r.ngay_het_han} nhac={r.nhac_truoc} /> }, { h: 'Phụ trách', r: (r) => nameOf(nv, r.nhan_vien_id) },
    ]}
    fields={[
      { k: 'nhom_id', label: 'Nhóm', type: 'select', opts, req: true }, { k: 'ten', label: pccc ? 'Tên (phương án, đội, bình, đợt diễn tập…)' : 'Tên giấy tờ', req: true },
      { k: 'so_hieu', label: 'Số hiệu / số văn bản' }, { k: 'co_quan', label: 'Cơ quan cấp / đơn vị thực hiện' },
      { k: 'ngay_cap', label: pccc ? 'Ngày lập / kiểm tra / diễn tập' : 'Ngày cấp', type: 'date' }, { k: 'ngay_het_han', label: pccc ? 'Hạn (nạp bình, diễn tập lại…)' : 'Ngày hết hạn', type: 'date' },
      { k: 'nhac_truoc', label: 'Nhắc trước (ngày)', type: 'number', hint: 'Trống = 30 ngày' }, { k: 'nhan_vien_id', label: 'Người phụ trách', type: 'select', opts: nv },
      ...(pccc ? [{ k: 'so_luong', label: 'Số lượng (bình, thiết bị, người trong đội)', type: 'number' as const }, { k: 'vi_tri', label: 'Vị trí đặt' }] : []),
      { k: 'ghi_chu', label: 'Ghi chú', type: 'area' },
    ]} />
}
function Nhom() {
  return <CrudTab table="ho-so-nhom" title="Nhóm hồ sơ" addLabel="Thêm nhóm" defaults={{ loai: 'pccc' }}
    cols={[{ h: 'Loại', r: (r) => LOAI.find((l) => l.v === r.loai)?.l ?? r.loai }, { h: 'Nhóm', r: (r) => <b>{r.ten}</b> }, { h: 'Thứ tự', num: true, r: (r) => r.thu_tu }]}
    fields={[{ k: 'loai', label: 'Loại', type: 'select', opts: LOAI, req: true }, { k: 'ten', label: 'Tên nhóm', req: true }, { k: 'thu_tu', label: 'Thứ tự', type: 'number' }]} />
}
