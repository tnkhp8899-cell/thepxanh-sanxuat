// Ai làm gì: từng lần báo sản lượng theo ngày/tháng — người, lệnh, sản phẩm, công đoạn, máy, SL, kg, giờ. Không có số tiền. GET /sx/ai-lam-gi.
import { useState } from 'react'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num, todayISO, viDate } from '../../core/format'
import { kg } from '../_shared/bits'
import { Live, Loader, useOpts, useSx, type Row } from '../_shared/crud'

export default function AiLamGi() {
  const hom = todayISO(), [tu, setTu] = useState(hom), [den, setDen] = useState(hom), [nv, setNv] = useState(''), nvs = useOpts('nhan-vien')
  const { data, loading, err, reload } = useSx<Row>(`ai-lam-gi?tu=${tu}&den=${den}${nv ? '&nv=' + nv : ''}`)
  const nhanh = (k: 'ngay' | 'thang') => { setDen(hom); setTu(k === 'ngay' ? hom : hom.slice(0, 8) + '01') }
  return <><Live text="Công nhân báo sản lượng trên app (chọn lệnh, công đoạn, máy, giờ làm) hoặc quản lý báo thay và gán người. Số này dùng để tính giá thành thật." />
    <Toolbar>
      <Field label="Từ ngày"><input className="input" type="date" value={tu} max={den} onChange={(e) => setTu(e.target.value)} /></Field>
      <Field label="Đến ngày"><input className="input" type="date" value={den} min={tu} onChange={(e) => setDen(e.target.value)} /></Field>
      <Field label="Nhân viên"><select className="input" value={nv} onChange={(e) => setNv(e.target.value)}><option value="">Mọi người</option>{nvs.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
      <button type="button" className="btn-ghost btn-sm" onClick={() => nhanh('ngay')}>Hôm nay</button><button type="button" className="btn-ghost btn-sm" onClick={() => nhanh('thang')}>Tháng này</button>
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}>
      <h3 className="text-[14px] font-semibold mb-1.5">Theo người</h3>
      <DataTable rows={((data?.theo_nguoi ?? []) as Row[]).map((r) => ({ ...r, id: r.key }) as Row)} empty="Chưa có ai báo việc trong kỳ." cols={[
        { h: 'Người làm', r: (r) => <b>{r.ten}</b> }, { h: 'Số ngày', num: true, r: (r) => num(r.ngay) }, { h: 'Số lệnh', num: true, r: (r) => num(r.lenh) }, { h: 'Lần báo', num: true, r: (r) => num(r.lan) },
        { h: 'SL đạt', num: true, r: (r) => num(r.sl) }, { h: 'Kg', num: true, r: (r) => kg(r.kg) }, { h: 'Giờ', num: true, r: (r) => num(r.gio, 1) },
      ]} />
      <h3 className="text-[14px] font-semibold mt-4 mb-1.5">Chi tiết từng lần báo</h3>
      <DataTable rows={(data?.items ?? []) as Row[]} empty="Không có." cols={[
        { h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Người', r: (r) => (r.nv_ma ? `${r.nv_ma} – ${r.nv_ten}` : <span className="pill pill-warn">Chưa gán</span>) }, { h: 'Lệnh', r: (r) => <b>{r.lenh}</b> },
        { h: 'Sản phẩm', r: (r) => (r.sp_ma ? `${r.sp_ma} – ${r.sp_ten}` : '—') }, { h: 'Công đoạn', r: (r) => r.cong_doan ?? '—' }, { h: 'Máy', r: (r) => r.may ?? '—' },
        { h: 'SL đạt', num: true, r: (r) => num(r.sl_dat) }, { h: 'Lỗi', num: true, r: (r) => num(r.sl_loi) }, { h: 'Kg', num: true, r: (r) => (r.kg_can != null ? kg(r.kg_can) : '—') }, { h: 'Giờ', num: true, r: (r) => (r.gio_lam ? num(r.gio_lam, 1) : '—') },
      ]} />
    </Loader></>
}
