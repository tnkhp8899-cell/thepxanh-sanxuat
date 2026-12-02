// Dây gia công của khách — dữ liệu thật: sổ theo khách (nhận / đã dùng / đã trả / còn lại), phiếu nhận – trả dây. Không cộng vào kho công ty.
import { useState } from 'react'
import { BookOpenCheck, ArrowLeftRight } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Toolbar } from '../../ui/ops'
import { viDate } from '../../core/format'
import { kg, Pill } from '../_shared/bits'
import { CrudTab, Live, Loader, nameOf, today, useOpts, useSx, type Row } from '../_shared/crud'

export default function GiaCongPage() {
  return <Hub base="/owner/gia-cong" label="Dây gia công" sections={[
    { k: 'so', label: 'Sổ theo khách', icon: BookOpenCheck, el: () => <So /> },
    { k: 'phieu', label: 'Nhận / trả dây', icon: ArrowLeftRight, el: () => <Phieu /> },
  ]} />
}
function So() {
  const kh = useOpts('khach'), [k, setK] = useState(''), { items, loading, err, reload } = useSx<Row>(k ? 'so-gc?khach=' + k : null)
  return <><Live text="“Đã dùng” tự ghi khi báo sản lượng lệnh gia công." /><Toolbar><select className="input max-w-sm" value={k} onChange={(e) => setK(e.target.value)}><option value="">— chọn khách gia công —</option>{kh.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Toolbar>
    {k ? <Loader loading={loading} err={err} reload={reload}><DataTable rows={items} empty="Khách này chưa có dây gia công." cols={[
      { h: 'Mã dây', r: (r) => <b>{r.ma_day}</b> }, { h: 'Đã nhận', num: true, r: (r) => kg(r.nhan) }, { h: 'Đã dùng', num: true, r: (r) => kg(r.da_dung) }, { h: 'Đã trả', num: true, r: (r) => kg(r.da_tra) }, { h: 'Còn lại', num: true, r: (r) => <b>{kg(r.con_lai)}</b> },
      { h: 'Cảnh báo', r: (r) => r.canh_bao === 'thieu' ? <Pill cls="pill-bad">Dùng quá dây nhận</Pill> : r.canh_bao === 'vuot' ? <Pill cls="pill-warn">Vượt định mức</Pill> : r.canh_bao === 'sap-het' ? <Pill cls="pill-warn">Sắp hết</Pill> : '' },
    ]} /></Loader> : <p className="text-muted text-[13.5px]">Chọn khách để xem sổ.</p>}</>
}
function Phieu() {
  const kh = useOpts('khach'), md = useOpts('ma-day')
  return <CrudTab table="gc-so" title="Phiếu dây gia công" addLabel="Ghi nhận / trả dây" defaults={{ ngay: today(), loai: 'nhan' }} cols={[
    { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Khách', r: (r) => <b>{nameOf(kh, r.khach_id)}</b> }, { h: 'Loại', r: (r) => ({ nhan: 'Nhận', tra: 'Trả', dung: 'Dùng (báo SL)' } as Record<string, string>)[r.loai] ?? r.loai }, { h: 'Mã dây', r: (r) => nameOf(md, r.ma_day_id) }, { h: 'Kg', num: true, r: (r) => kg(r.kg) }, { h: 'Số phiếu', r: (r) => r.so_phieu ?? '' },
  ]} fields={[{ k: 'khach_id', label: 'Khách', type: 'select', opts: kh, req: true }, { k: 'loai', label: 'Loại', type: 'select', req: true, opts: [{ v: 'nhan', l: 'Nhận dây của khách' }, { v: 'tra', l: 'Trả dây thừa cho khách' }] }, { k: 'ma_day_id', label: 'Mã dây', type: 'select', opts: md, req: true }, { k: 'kg', label: 'Số kg', type: 'number', req: true }, { k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'so_phieu', label: 'Số phiếu' }, { k: 'ghi_chu', label: 'Ghi chú', full: true }]} />
}
