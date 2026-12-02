// Doanh số (mua) + công nợ từng khách / NCC theo HẠNG MỤC – khách chung công ty, số tách theo hạng mục. Sale chỉ thấy hạng mục mình (máy chủ lọc).
import { useState } from 'react'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num } from '../../core/format'
import { MANG_OPTS, tenMang } from '../../core/mang'
import { Live, Loader, monthNow, useSx, type Row } from './crud'

const dauThang = () => monthNow() + '-01'
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
export function DoiTacHm({ loai }: { loai: 'khach' | 'ncc' }) {
  const [tu, setTu] = useState(dauThang()), [den, setDen] = useState(homNay()), [hm, setHm] = useState('')
  const { data, loading, err, reload } = useSx<Row>(`doi-tac-hm?loai=${loai}&tu=${tu}&den=${den}${hm ? '&hang_muc=' + hm : ''}`)
  const items = (data?.items ?? []) as Row[], t = (data?.tong ?? {}) as Row, kh = loai === 'khach'
  return <><Live text={kh ? 'Doanh số = xuất bán + gia công trong kỳ; công nợ = luỹ kế đến ngày cuối kỳ. Một khách mua nhiều hạng mục hiện nhiều dòng.' : 'Mua = nhập dây + mua hàng về bán trong kỳ; công nợ phải trả luỹ kế đến ngày cuối kỳ.'} />
    <Toolbar>
      <Field label="Từ ngày"><input className="input" type="date" value={tu} onChange={(e) => setTu(e.target.value)} /></Field>
      <Field label="Đến ngày"><input className="input" type="date" value={den} onChange={(e) => setDen(e.target.value)} /></Field>
      <Field label="Hạng mục"><select className="input" value={hm} onChange={(e) => setHm(e.target.value)}><option value="">Tất cả hạng mục được xem</option>{MANG_OPTS.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}</select></Field>
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}>
      <DataTable rows={items} empty="Chưa có phát sinh." cols={[
        { h: kh ? 'Khách' : 'Nhà cung cấp', r: (r) => <><b>{r.ma}</b> {r.ten}</> }, { h: 'Hạng mục', r: (r) => tenMang(r.nganh_id) },
        { h: kh ? 'Doanh số kỳ' : 'Mua trong kỳ', num: true, r: (r) => num(r.phat_sinh_ky) }, { h: kh ? 'Đã thu kỳ' : 'Đã trả kỳ', num: true, r: (r) => num(r.tra_ky) },
        { h: 'Công nợ cuối kỳ', num: true, r: (r) => <b className={r.no > 0 ? 'text-warn' : ''}>{num(r.no)}</b> },
      ]} />
      {items.length > 0 && <p className="text-[13px] mt-2"><b>Tổng {data?.so_doi_tac} {kh ? 'khách' : 'NCC'}:</b> {kh ? 'doanh số' : 'mua'} {num(t.phat_sinh_ky)} đ · {kh ? 'đã thu' : 'đã trả'} {num(t.tra_ky)} đ · công nợ {num(t.no)} đ</p>}
    </Loader></>
}
