// Tổng quan kinh doanh (dưới phần điều hành trực tiếp): bộ lọc kỳ/nhánh, KPI, biểu đồ tháng, việc cần xử lý, theo xe, khách nợ nhiều nhất.
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { BadgeDollarSign, Banknote, CircleDollarSign, HandCoins, Siren, Truck, ExternalLink, CheckCheck, Clock3 } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, Kpi, RangePicker, Select, Toolbar, pct, useRange } from '../../ui/ops'
import { BarLine } from '../../ui/charts'
import { num, todayISO, tr } from '../../core/format'
import { DEBT_LEVEL, debts, fundBalance, monthly, pnl } from '../finance/calc'
import { allAlerts, LEVELS, RANK, setAlertStatus } from '../alerts/rules'
import { toast } from '../../ui/kit'

export default function OpsOverview() {
  const { s } = useOwnerCtx()
  const nav = useNavigate()
  const r = useRange('m'), [branch, setBranch] = useState('')
  const f = branch ? { branch } : {}
  const P = useMemo(() => ({ norm: pnl(s, r.from, r.to, 'norm', f), act: pnl(s, r.from, r.to, 'actual', f) }), [s, r.from, r.to, branch]) // eslint-disable-line react-hooks/exhaustive-deps
  const mm = useMemo(() => monthly(s, todayISO().slice(0, 4), 'actual').filter((x) => x.p).map((x) => ({ m: x.m, revenue: x.p!.revenue, gross: x.p!.gross, plan: x.plan?.revenue })), [s])
  const dd = useMemo(() => debts(s, r.from, r.to).filter((d) => !branch || d.c.branch === branch || !d.c.branch), [s, r.from, r.to, branch])
  const recv = dd.reduce((a, d) => a + d.closing, 0)
  const cash = s.funds.filter((x) => x.kind === 'cash').reduce((a, x) => a + fundBalance(s, x.id), 0)
  const { open } = allAlerts(s), lv = (l: string) => open.filter((a) => a.level === l).length
  const veh = useMemo(() => s.vehicles.filter((v) => !branch || v.branch === branch).map((v) => { const p = pnl(s, r.from, r.to, 'actual', { vehicleId: v.id }); return { v, d: s.drivers.find((x) => x.id === v.driverId), p } }).sort((a, b) => b.p.gross - a.p.gross), [s, r.from, r.to, branch])
  const branches = s.tenant.profile?.branches ?? []
  return (
    <section className="mt-4" aria-label="Tổng quan kinh doanh">
      <div className="flex items-center gap-2 mt-2"><h2 className="text-[16px] font-bold text-ink">Kinh doanh trong kỳ</h2></div>
      <Toolbar><RangePicker from={r.from} to={r.to} on={r.set} />{branches.length > 0 && <Select label="Nhánh" value={branch} on={setBranch} all="Tất cả" opts={branches.map((b) => ({ v: b, l: b }))} />}</Toolbar>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <Kpi icon={CircleDollarSign} color="#1d6ff2" label="Doanh thu" value={tr(P.act.revenue)} sub={`${num(P.act.trips)} chuyến · ${num(P.act.tons)} tấn`} />
        <Kpi icon={BadgeDollarSign} color="#16a34a" label="LN gộp (định mức)" value={tr(P.norm.gross)} sub={`Thực tế ${tr(P.act.gross)} · ${pct(P.act.revenue ? P.act.gross / P.act.revenue : 0)}`} />
        <Kpi icon={Truck} color="#0891b2" label="ĐT bình quân/chuyến" value={tr(P.act.trips ? P.act.revenue / P.act.trips : 0)} sub={`${num(P.act.km)} km`} />
        <Kpi icon={HandCoins} color="#ea580c" label="Còn phải thu" value={tr(recv)} sub={`Quá hạn ${tr(dd.reduce((a, d) => a + d.overdue, 0))}`} onClick={() => nav('/owner/khach-hang/cong-no')} />
        <Kpi icon={Banknote} color="#7c3aed" label="Tồn quỹ TM hôm nay" value={tr(cash)} sub={`${s.funds.filter((x) => x.kind === 'cash').length} quỹ tiền mặt`} onClick={() => nav('/owner/bao-cao/so-quy')} />
        <Kpi icon={Siren} color="#dc2626" label="Cảnh báo" value={<span className="text-[15px]"><span className="text-[var(--bad)]">{lv('urgent')} khẩn</span> · <span className="text-[var(--warn)]">{lv('high')} cao</span> · {lv('todo') + lv('data')} thường</span>} onClick={() => nav('/owner/dieu-khien/canh-bao')} />
      </div>
      <div className="grid xl:grid-cols-[1.3fr_1fr] gap-3 mt-3">
        <div className="card p-3 min-w-0"><div className="font-semibold text-ink text-[14px] mb-1">Doanh thu & lãi gộp theo tháng ({todayISO().slice(0, 4)})</div>
          <BarLine data={mm} height={230} series={[{ key: 'revenue', label: 'Doanh thu', color: '#1d6ff2' }, { key: 'gross', label: 'Lãi gộp', color: '#16a34a' }, { key: 'plan', label: 'Kế hoạch DT', color: '#f59e0b', type: 'line' }]} xLabel={(d) => 'T' + +String(d.m).slice(5)} /></div>
        <div className="card min-w-0 flex flex-col"><div className="flex items-center px-3 pt-3 pb-1"><b className="text-[14px] text-ink">Việc cần xử lý</b><button type="button" className="ml-auto text-primary text-[13px] font-semibold hit" onClick={() => nav('/owner/dieu-khien/canh-bao')}>Tất cả ({open.length})</button></div>
          <ul className="divide-y divide-line">{open.sort((a, b) => RANK[a.level] - RANK[b.level]).slice(0, 6).map((a) => (
            <li key={a.key} className={`flex items-center gap-2 px-3 py-2 ${LEVELS[a.level].cls}`}><span className="lv-dot" /><span className="flex-1 min-w-0"><span className="block text-[13px] font-semibold text-ink truncate">{a.title}</span><span className="block text-[12px] text-muted truncate">{a.detail}</span></span>
              <button type="button" aria-label="Mở" className="icon-btn !w-9 !h-9" onClick={() => nav(a.to)}><ExternalLink className="w-4 h-4" /></button>
              <button type="button" aria-label="Đã xong" className="icon-btn !w-9 !h-9 text-[var(--ok)]" onClick={() => { setAlertStatus(s, a, 'done'); toast('Đã xong') }}><CheckCheck className="w-4 h-4" /></button>
              <button type="button" aria-label="Hoãn 3 ngày" className="icon-btn !w-9 !h-9" onClick={() => { setAlertStatus(s, a, 'snoozed'); toast('Hoãn 3 ngày') }}><Clock3 className="w-4 h-4" /></button></li>))}
            {!open.length && <li className="p-6 text-center text-muted text-sm">Không còn việc cần xử lý.</li>}</ul></div>
      </div>
      <div className="grid xl:grid-cols-2 gap-3 mt-3">
        <div className="min-w-0"><h3 className="font-semibold text-ink text-[14px] mb-1.5">Theo xe</h3>
          <DataTable rows={veh} maxH="360px" cols={[{ h: 'Xe', r: (x) => <b>{x.v.plate}</b> }, { h: 'Lái xe chính', r: (x) => x.d?.name ?? '—' }, { h: 'Chuyến', num: true, r: (x) => x.p.trips }, { h: 'Tấn', num: true, r: (x) => num(x.p.tons) }, { h: 'Doanh thu', num: true, r: (x) => tr(x.p.revenue) }, { h: 'Lãi gộp', num: true, r: (x) => <b className={x.p.gross < 0 ? 'text-[var(--bad)]' : 'text-[var(--ok)]'}>{tr(x.p.gross)}</b> }, { h: 'Tỷ suất', num: true, r: (x) => pct(x.p.revenue ? x.p.gross / x.p.revenue : 0) }]} /></div>
        <div className="min-w-0"><h3 className="font-semibold text-ink text-[14px] mb-1.5">Khách hàng nợ nhiều nhất</h3>
          <DataTable rows={[...dd].sort((a, b) => b.closing - a.closing).slice(0, 8)} maxH="360px" onRow={() => nav('/owner/khach-hang/cong-no')} cols={[{ h: 'Khách hàng', r: (d) => <b>{d.c.name}</b> }, { h: 'Còn nợ', num: true, r: (d) => tr(d.closing) }, { h: 'Nợ quá hạn', num: true, r: (d) => d.overdue ? <span className="text-[var(--bad)] font-semibold">{tr(d.overdue)}</span> : '—' }, { h: 'Đánh giá', r: (d) => <span className={`pill ${DEBT_LEVEL[d.level].cls}`}>{DEBT_LEVEL[d.level].label}</span> }]} /></div>
      </div>
    </section>
  )
}
