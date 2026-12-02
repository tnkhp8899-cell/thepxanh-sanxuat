// OEE theo máy = Sẵn sàng (chạy / kế hoạch) × Hiệu suất (SL thực / SL chuẩn theo năng suất công đoạn) × Chất lượng (đạt / tổng), từ báo sản lượng + andon.
import { DataTable, RangePicker, Toolbar, useRange, pct } from '../../ui/ops'
import { num } from '../../core/format'
import { Loader, useSx, type Row } from '../_shared/crud'
import { Note } from '../../ui/Note'

const mau = (v: number | null) => (v == null ? 'text-muted' : v >= 0.75 ? 'text-[var(--ok)]' : v >= 0.55 ? 'text-[var(--warn)]' : 'text-[var(--bad)] font-semibold')
const P = ({ v }: { v: number | null }) => <span className={mau(v)}>{v == null ? '—' : pct(v, 0)}</span>
function Bar({ rows, k, nhan, don }: { rows: Row[]; k: string; nhan: string; don: (r: Row) => string }) {
  const max = Math.max(1, ...rows.map((r) => r[k] || 0))
  return <ul className="text-[12.5px] space-y-1">{rows.slice(0, 8).map((r, i) => <li key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] items-center gap-2"><span className="truncate">{r[nhan]}</span><span className="h-2 rounded bg-[var(--line,#e5e7eb)]"><span className="block h-2 rounded bg-[var(--bad)]" style={{ width: `${((r[k] || 0) / max) * 100}%` }} /></span><span className="num">{don(r)}</span></li>)}{!rows.length && <li className="text-muted">Chưa có dữ liệu.</li>}</ul>
}
export default function Oee() {
  const { from, to, set } = useRange('m'), { data, loading, err, reload } = useSx<Row>(`oee?tu=${from}&den=${to}`), d = data as unknown as Row | null
  return <>
    <Toolbar><RangePicker from={from} to={to} on={set} />{d?.tong && <span className="text-[13px] ml-auto">OEE chung <b className={mau(d.tong.oee)}>{d.tong.oee == null ? '—' : pct(d.tong.oee, 0)}</b> · sẵn sàng <P v={d.tong.A} /> · chất lượng <P v={d.tong.Q} /></span>}</Toolbar>
    <Note>Cần: báo sản lượng có chọn máy + giờ làm; năng suất chuẩn/giờ ở Công đoạn; dừng máy báo qua Andon. Thiếu giờ làm → ước {d?.gio_ca ?? 8} giờ/ngày có sản lượng. Xanh ≥ 75%, vàng ≥ 55%.</Note>
    <Loader loading={loading} err={err} reload={reload}>
      <DataTable rows={(d?.items ?? []) as Row[]} empty="Chưa có sản lượng gắn máy trong kỳ." cols={[
        { h: 'Máy', r: (r) => <b>{r.ma}</b> }, { h: 'Công đoạn', r: (r) => r.cong_doan ?? '' }, { h: 'Giờ KH', num: true, r: (r) => num(r.gio_kh, 1) }, { h: 'Dừng', num: true, r: (r) => (r.gio_dung ? <span className="text-[var(--bad)]">{num(r.gio_dung, 1)} ({r.lan_dung} lần)</span> : '0') },
        { h: 'SL đạt / lỗi', num: true, r: (r) => `${num(r.sl_dat)} / ${num(r.sl_loi)}` }, { h: 'Sẵn sàng', num: true, r: (r) => <P v={r.A} /> }, { h: 'Hiệu suất', num: true, r: (r) => <P v={r.P} /> }, { h: 'Chất lượng', num: true, r: (r) => <P v={r.Q} /> },
        { h: 'OEE', num: true, r: (r) => <b><P v={r.oee} /></b> }, { h: '', r: (r) => (r.thieu?.length ? <span className="text-[12px] text-muted">thiếu {r.thieu.join(', ')}</span> : null) },
      ]} />
      <div className="grid lg:grid-cols-2 gap-3 mt-3">
        <section className="card px-3 py-2"><b className="text-[13px]">Lý do dừng máy (giờ)</b><div className="mt-1"><Bar rows={(d?.pareto_dung ?? []) as Row[]} k="gio" nhan="ly_do" don={(r) => `${num(r.gio, 1)} h · ${r.lan} lần`} /></div></section>
        <section className="card px-3 py-2"><b className="text-[13px]">Lỗi QC theo loại</b><div className="mt-1"><Bar rows={(d?.pareto_loi ?? []) as Row[]} k="sl_loi" nhan="loai_loi" don={(r) => `${num(r.sl_loi)}${r.sl_kiem ? ' / ' + num(r.sl_kiem) : ''}`} /></div></section>
      </div>
    </Loader>
  </>
}
