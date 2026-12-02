// Chấm công (TẦNG CHUNG): bảng công tháng (từ app nhân viên: giờ máy chủ + GPS), cờ muộn/sớm/xa xưởng/không GPS, sửa công.
import { useMemo, useState } from 'react'
import { CalendarCheck, ListChecks } from 'lucide-react'
import Hub from '../../ui/Hub'
import { DataTable, Field, Toolbar } from '../../ui/ops'
import { num, viDate } from '../../core/format'
import { Pill } from '../_shared/bits'
import { CrudTab, Live, Loader, monthNow, nameOf, today, useOpts, useSx, type Row } from '../_shared/crud'

const CO: Record<string, [string, string]> = { ok: ['Đúng', 'pill-ok'], muon: ['Muộn', 'pill-warn'], som: ['Về sớm', 'pill-warn'], xa: ['Xa xưởng', 'pill-bad'], 'khong-gps': ['Không GPS', 'pill-mute'] }
const Co = ({ v }: { v?: string | null }) => <>{String(v || '').split(',').filter(Boolean).map((c) => <Pill key={c} cls={CO[c]?.[1] ?? 'pill-mute'}>{CO[c]?.[0] ?? c}</Pill>)}</>
export default function ChamCongPage() {
  return <Hub base="/owner/cham-cong" label="Chấm công" sections={[
    { k: 'thang', label: 'Bảng công tháng', icon: CalendarCheck, el: () => <Thang /> },
    { k: 'chi-tiet', label: 'Chi tiết / sửa công', icon: ListChecks, el: () => <ChiTiet /> },
  ]} />
}
function Thang() {
  const [th, setTh] = useState(monthNow()), cc = useSx<Row>('cham-cong'), nv = useSx<Row>('nhan-vien')
  const rows = useMemo(() => nv.items.filter((n) => n.active).map((n) => { const d = cc.items.filter((c) => c.nhan_vien_id === n.id && String(c.ngay).startsWith(th)); return { ...n, ma: n.ma, ten: n.ten, cong: d.reduce((a, c) => a + (c.cong || 0), 0), ngay: d.length, muon: d.filter((c) => String(c.co_vao).includes('muon')).length, xa: d.filter((c) => /xa|khong-gps/.test(String(c.co_vao) + String(c.co_ra))).length } }), [nv.items, cc.items, th])
  return <><Live text="Giờ chấm lấy theo máy chủ (giờ Việt Nam), không theo điện thoại." /><Toolbar><Field label="Tháng"><input className="input" type="month" value={th} onChange={(e) => setTh(e.target.value)} /></Field></Toolbar>
    <Loader loading={cc.loading || nv.loading} err={cc.err || nv.err} reload={() => { cc.reload(); nv.reload() }}><DataTable foot rows={rows} empty="Chưa có nhân viên." cols={[
      { h: 'Nhân viên', r: (r) => <b>{r.ma} – {r.ten}</b>, f: 'Cộng' }, { h: 'Ngày có chấm', num: true, r: (r) => r.ngay }, { h: 'Số công', num: true, r: (r) => num(r.cong, 1), f: num(rows.reduce((a, r) => a + r.cong, 0), 1) },
      { h: 'Lần muộn', num: true, r: (r) => (r.muon ? <Pill cls="pill-warn">{r.muon}</Pill> : 0) }, { h: 'Xa xưởng / không GPS', num: true, r: (r) => (r.xa ? <Pill cls="pill-bad">{r.xa}</Pill> : 0) },
    ]} /></Loader></>
}
function ChiTiet() {
  const nv = useOpts('nhan-vien', (r) => `${r.ma} – ${r.ten}`), [ngay, setNgay] = useState(today())
  return <CrudTab table="cham-cong" title="Chấm công" addLabel="Chấm công tay" defaults={{ ngay }} filter={(r) => r.ngay === ngay} toolbar={<Field label="Ngày"><input className="input" type="date" value={ngay} onChange={(e) => setNgay(e.target.value)} /></Field>}
    note="Sửa giờ / số công khi nhân viên quên chấm. Tháng đã chốt lương thì không sửa được."
    cols={[{ h: 'Ngày', r: (r) => viDate(r.ngay) }, { h: 'Nhân viên', r: (r) => <b>{nameOf(nv, r.nhan_vien_id)}</b> }, { h: 'Vào', r: (r) => <>{r.vao ?? '—'} <Co v={r.co_vao} /></> }, { h: 'Ra', r: (r) => <>{r.ra ?? '—'} <Co v={r.co_ra} /></> }, { h: 'Cách xưởng', num: true, r: (r) => (r.vao_m != null ? `${num(r.vao_m)} m` : '—') }, { h: 'Công', num: true, r: (r) => num(r.cong ?? 0, 1) }, { h: 'Sửa bởi', r: (r) => (r.sua_boi ? 'Quản lý' : '') }]}
    fields={[{ k: 'nhan_vien_id', label: 'Nhân viên', type: 'select', opts: nv, req: true }, { k: 'ngay', label: 'Ngày', type: 'date', req: true }, { k: 'vao', label: 'Giờ vào', type: 'time' }, { k: 'ra', label: 'Giờ ra', type: 'time' }, { k: 'cong', label: 'Số công (để trống = tự tính)', type: 'number' }, { k: 'ghi_chu', label: 'Lý do sửa', full: true }]} />
}
