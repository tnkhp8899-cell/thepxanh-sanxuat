// Lãi gộp trong kỳ theo mặt hàng / nhóm hàng / hạng mục / nguồn hàng (tự SX, nhập khẩu, mua về bán lại). Lãi gộp từng công ty: Công ty › Hợp nhất.
import { useState } from 'react'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num, todayISO } from '../../core/format'
import { Live, Loader, useSx, type Row } from '../_shared/crud'

const THEO = [{ v: 'mat-hang', l: 'Mặt hàng' }, { v: 'nhom', l: 'Nhóm hàng' }, { v: 'hang-muc', l: 'Hạng mục' }, { v: 'nguon', l: 'Nguồn hàng' }]
export default function LaiGop() {
  const [tu, setTu] = useState(todayISO().slice(0, 8) + '01'), [den, setDen] = useState(todayISO()), [theo, setTheo] = useState('mat-hang')
  const { data, loading, err, reload } = useSx<Row>(`lai-gop?tu=${tu}&den=${den}&theo=${theo}`)
  const t = data?.tong, rows = (data?.items ?? []).map((r: Row) => ({ ...r, id: r.key }))
  return <><Live text="Doanh thu = phiếu xuất giao trong kỳ. Giá vốn: hàng tự SX theo định mức, hàng nhập theo lô, hàng mua theo giá mua bình quân." />
    <Toolbar>
      <Field label="Từ ngày"><input className="input" type="date" value={tu} max={den} onChange={(e) => setTu(e.target.value)} /></Field>
      <Field label="Đến ngày"><input className="input" type="date" value={den} min={tu} onChange={(e) => setDen(e.target.value)} /></Field>
      <Field label="Xem theo"><select className="input" value={theo} onChange={(e) => setTheo(e.target.value)}>{THEO.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select></Field>
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}>
      <DataTable rows={rows} foot empty="Chưa có phiếu xuất bán trong kỳ." cols={[
        { h: THEO.find((x) => x.v === theo)!.l, r: (r) => <b>{r.ten}</b> }, ...(theo === 'mat-hang' ? [{ h: 'SL', num: true, r: (r: Row) => `${num(r.sl)} ${r.dvt ?? ''}` }] : []),
        { h: 'Doanh thu', num: true, r: (r) => num(r.dt) + ' đ' }, { h: 'Giá vốn', num: true, r: (r) => (r.thieu_gv ? <span title="Có mã chưa có giá vốn">{num(r.gia_von)} đ *</span> : num(r.gia_von) + ' đ') },
        { h: 'Lãi gộp', num: true, r: (r) => <b className={r.lai_gop < 0 ? 'text-[#d9262c]' : ''}>{num(r.lai_gop)} đ</b> }, { h: 'Biên', num: true, r: (r) => r.bien + '%' },
      ]} />
      {t && <p className="text-[13px] mt-2"><b>Tổng:</b> doanh thu {num(t.dt)} đ · giá vốn {num(t.gia_von)} đ · lãi gộp <b>{num(t.lai_gop)} đ</b> ({t.bien}%)</p>}
      {!!data?.thieu_gia_von?.length && <p className="text-[12.5px] text-muted mt-1">* Chưa có giá vốn: {data.thieu_gia_von.join(', ')} — nhập giá vốn tham khảo ở Danh mục mã hàng hoặc phiếu nhập có giá mua.</p>}
    </Loader></>
}
