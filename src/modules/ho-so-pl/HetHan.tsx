// Hạn sắp đến (chỉ đọc): gom hạn của MỌI module — hồ sơ pháp lý, kiểm định máy, nối đất xưởng, HĐLĐ, khám SK, huấn luyện, thay BHLĐ — + BHXH báo tăng / giảm.
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { DataTable } from '../../ui/ops'
import { viDate } from '../../core/format'
import { Pill } from '../_shared/bits'
import { Loader, useSx, type Row } from '../_shared/crud'

const NGUON: Record<string, string> = { pccc: 'PCCC', 'giay-to': 'Giấy tờ', 'moi-truong': 'Môi trường', may: 'Máy móc', xuong: 'Xưởng', 'nhan-vien': 'Nhân viên', bhld: 'BHLĐ' }
export default function HetHan() {
  const [all, setAll] = useState(false), nav = useNavigate(), { data, loading, err, reload } = useSx<Row>('het-han' + (all ? '?tat_ca=1' : ''))
  const items = (data?.items ?? []) as Row[], bh = (data?.bhxh ?? { tang: [], giam: [] }) as { tang: Row[]; giam: Row[] }
  return <>
    <div className="tb flex items-center gap-2"><label className="flex items-center gap-1.5 text-[12.5px]"><input type="checkbox" className="w-4 h-4" checked={all} onChange={(e) => setAll(e.target.checked)} />Cả hạn còn xa</label><span className="text-[12px] text-muted ml-auto">{items.length} mục</span></div>
    <Loader loading={loading} err={err} reload={reload}>
      <DataTable rows={items} onRow={(r) => nav(r.to)} empty="Không có hạn nào sắp đến. Nhập ngày hết hạn ở PCCC / Giấy tờ / Môi trường, Máy móc (kiểm định), Xưởng (nối đất), An toàn lao động."
        cols={[
          { h: 'Hạn', r: (r) => <Pill cls={r.muc === 'qua-han' ? 'pill-bad' : r.muc === 'sap-het' ? 'pill-warn' : 'pill-ok'}>{viDate(r.han)}</Pill> },
          { h: 'Còn', num: true, r: (r) => (r.con < 0 ? <b className="text-[var(--bad)]">quá {-r.con} ngày</b> : `${r.con} ngày`) },
          { h: 'Nguồn', r: (r) => NGUON[r.nguon] ?? r.nguon }, { h: 'Loại', r: (r) => r.nhom }, { h: 'Tên', r: (r) => <b>{r.ten}</b> }, { h: 'Phụ trách', r: (r) => r.phu_trach ?? '' },
        ]} />
      {(bh.tang.length > 0 || bh.giam.length > 0) && <div className="grid sm:grid-cols-2 gap-2 mt-2">
        <section className="card px-3 py-2"><b className="text-[13px]">Cần báo tăng BHXH ({bh.tang.length})</b><ul className="text-[12.5px] mt-1">{bh.tang.map((r) => <li key={r.id}>{r.ma} – {r.ten}{r.ngay_vao ? ` · vào ${viDate(r.ngay_vao)}` : ''} · chưa có số sổ</li>)}</ul></section>
        <section className="card px-3 py-2"><b className="text-[13px]">Cần báo giảm BHXH ({bh.giam.length})</b><ul className="text-[12.5px] mt-1">{bh.giam.map((r) => <li key={r.id}>{r.ma} – {r.ten} · nghỉ {viDate(r.ngay_nghi)} · sổ {r.so_bhxh}</li>)}</ul></section>
      </div>}
    </Loader>
  </>
}
