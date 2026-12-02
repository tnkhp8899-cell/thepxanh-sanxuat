// Giá thành THẬT theo lệnh / sản phẩm / hạng mục so với định mức (xanh ≤ 3%, vàng ≤ 10%, đỏ > 10%). Số: GET /sx/gia-thanh?thang&theo.
// Lương quy vào lệnh theo báo sản lượng có gán người + giờ làm; điện thực tế chia theo kg; máy = giờ × chi phí/giờ.
import { useState } from 'react'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num, todayISO } from '../../core/format'
import { kg } from '../_shared/bits'
import { Live, Loader, useSx, type Row } from '../_shared/crud'

const THEO = [{ v: 'lenh', l: 'Lệnh sản xuất' }, { v: 'san-pham', l: 'Sản phẩm' }, { v: 'hang-muc', l: 'Hạng mục' }]
const MAU: Record<string, string> = { xanh: 'pill-ok', vang: 'pill-warn', do: 'pill-bad', xam: 'pill-mute' }
const d = (v: number) => num(v) + ' đ'
export default function GiaThanh() {
  const [th, setTh] = useState(todayISO().slice(0, 7)), [theo, setTheo] = useState('lenh'), [mo, setMo] = useState<string | null>(null)
  const { data, loading, err, reload } = useSx<Row>(`gia-thanh?thang=${th}&theo=${theo}`)
  const rows = ((data?.items ?? []) as Row[]).map((r) => ({ ...r, id: r.key }) as Row)
  const ct = rows.find((r) => r.id === mo)
  return <><Live text="Thực tế = dây xuất theo phiếu + lương theo người làm thật + điện + máy + chi phí khác; so với định mức đ/kg của nhóm sản phẩm. Bấm 1 dòng để xem chi tiết." />
    <Toolbar>
      <Field label="Tháng"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field>
      <Field label="Xem theo"><select className="input" value={theo} onChange={(e) => { setTheo(e.target.value); setMo(null) }}>{THEO.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select></Field>
    </Toolbar>
    <Loader loading={loading} err={err} reload={reload}>
      <DataTable rows={rows} empty="Chưa có báo sản lượng trong tháng." onRow={(r) => setMo(mo === r.id ? null : r.id)} cols={[
        { h: THEO.find((x) => x.v === theo)!.l, r: (r) => <b>{r.ten}</b> }, ...(theo !== 'lenh' ? [{ h: 'Số lệnh', num: true, r: (r: Row) => num(r.so_lenh) }] : []),
        { h: 'SL đạt', num: true, r: (r) => num(r.sl) }, { h: 'Kg', num: true, r: (r) => kg(r.kg) }, { h: 'Người', num: true, r: (r) => num(r.nguoi) }, { h: 'Giờ', num: true, r: (r) => num(r.gio, 1) },
        { h: 'Định mức', num: true, r: (r) => d(r.dinh_muc) }, { h: 'Thực tế', num: true, r: (r) => <b>{d(r.thuc_te)}</b> },
        { h: 'Lệch', num: true, r: (r) => <span className={`pill ${MAU[r.mau]}`}>{r.lech_pct == null ? '—' : `${r.lech_pct > 0 ? '+' : ''}${r.lech_pct}%`}</span> },
        { h: 'Giá / đơn vị', num: true, r: (r) => (r.gia_dv ? d(r.gia_dv) : '—') }, { h: 'Giá / kg', num: true, r: (r) => (r.gia_kg ? d(r.gia_kg) : '—') },
      ]} />
      {ct && <div className="card p-3 mt-3 text-[13.5px]" data-testid="gia-thanh-chi-tiet"><b>{ct.ten}</b>
        <table className="w-full mt-2 tabular-nums"><thead><tr className="text-muted text-left"><th>Khoản</th><th className="text-right">Định mức</th><th className="text-right">Thực tế</th></tr></thead><tbody>
          {([['Dây / vật tư', 'day'], ['Lương', 'luong'], ['Điện', 'dien'], ['Máy', 'may'], ['Chi phí khác', 'khac']] as const).map(([t, k]) => <tr key={k} className="border-t border-line"><td>{t}</td><td className="text-right">{k === 'may' ? '—' : d(ct['dm_' + k])}</td><td className="text-right">{d(ct['tt_' + k])}</td></tr>)}
        </tbody></table></div>}
      {(data?.ghi_chu ?? []).map((g: string) => <p key={g} className="text-[12.5px] text-muted mt-1">• {g}</p>)}
    </Loader></>
}
