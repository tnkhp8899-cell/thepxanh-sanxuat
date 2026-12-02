// Chủ xe: báo cáo giờ lái (liên tục / ngày / tuần, vi phạm) và điểm lái an toàn (trọng số, bậc thưởng, chốt vào lương).
import { useMemo, useState } from 'react'
import { Gauge, TriangleAlert, Timer, CalendarClock, Award, Settings2, Lock, X } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DataTable, ExportBtn, exportXlsx, Field, Kpi, Toolbar } from '../../ui/ops'
import { HoldButton, Sheet, toast } from '../../ui/kit'
import { num, todayISO, viDate, vnd } from '../../core/format'
import { driveStats, fmtH, H, LIMIT, perDay, violations } from './hours'
import { DEFAULT_SCORE, grade, lockScores, SCORE_LABEL, saveScoreCfg, scoreCfg, scoreDriver } from './score'
import type { ScoreKey } from '../../core/types'
import { can } from '../../core/perm'

const mRange = (m: string) => [new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).getTime(), new Date(+m.slice(0, 4), +m.slice(5, 7), 1).getTime()] as const
const warn = (v: number, max: number) => v > max ? 'pill pill-bad' : v >= max * 0.9 ? 'pill pill-warn' : ''

export function DriveHours() {
  const { s } = useOwnerCtx()
  const [m, setM] = useState(todayISO().slice(0, 7)), [sel, setSel] = useState<string | null>(null)
  const now = Date.now(), [a, b] = mRange(m)
  const rows = useMemo(() => s.drivers.map((d) => { const st = driveStats(s.driveLogs, d.id, now), v = violations(s.driveLogs, d.id, a, Math.min(b, now + 1), now); return { d, st, v, plate: s.vehicles.find((x) => x.id === d.vehicleId)?.plate ?? '—' } }), [s, m]) // eslint-disable-line react-hooks/exhaustive-deps
  const cur = sel ? rows.find((x) => x.d.id === sel) : null
  const days = cur ? perDay(s.driveLogs, cur.d.id, now - 13 * H * 24, 14, now).reverse() : []
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-3">
        <Kpi icon={Gauge} color="#16a34a" label="Đang lái" value={`${rows.filter((x) => x.st.driving).length}/${rows.length}`} sub="lái xe" />
        <Kpi icon={Timer} color="#ea580c" label="Sắp quá 4g liên tục" value={rows.filter((x) => x.st.cont >= 3.5 * H).length} sub="cần nhắc nghỉ" />
        <Kpi icon={CalendarClock} color="#7c3aed" label="Hôm nay ≥ 9g" value={rows.filter((x) => x.st.today >= 9 * H).length} />
        <Kpi icon={TriangleAlert} color="#dc2626" label={`Vi phạm T${+m.slice(5)}`} value={rows.reduce((x, r) => x + r.v.length, 0)} sub="lần" />
      </div>
      <Toolbar><Field label="Tháng"><input type="month" className="input" value={m} onChange={(e) => e.target.value && setM(e.target.value)} /></Field>
        <div className="ml-auto"><ExportBtn onClick={() => exportXlsx(`Gio-lai_${m}`, [{ name: 'Giờ lái', rows: [['Lái xe', 'Xe', 'Liên tục hiện tại', 'Hôm nay', 'Tuần này', 'Số vi phạm tháng', 'Chi tiết'], ...rows.map((x) => [x.d.name, x.plate, fmtH(x.st.cont), fmtH(x.st.today), fmtH(x.st.week), x.v.length, x.v.map((v) => v.label).join('; ')])] }])} /></div></Toolbar>
      <DataTable rows={rows} onRow={(x) => setSel(x.d.id)} empty="Chưa có lái xe" cols={[
        { h: 'Lái xe', r: (x) => <b>{x.d.name}</b> }, { h: 'Xe', r: (x) => x.plate },
        { h: 'Trạng thái', r: (x) => <span className={`pill ${x.st.driving ? 'pill-ok' : 'pill-mute'}`}>{x.st.driving ? 'Đang lái' : 'Nghỉ'}</span> },
        { h: 'Liên tục', num: true, r: (x) => <span className={warn(x.st.cont, LIMIT.cont)}>{fmtH(x.st.cont)}</span> },
        { h: 'Hôm nay', num: true, r: (x) => <span className={warn(x.st.today, LIMIT.day)}>{fmtH(x.st.today)}</span> },
        { h: 'Tuần này', num: true, r: (x) => <span className={warn(x.st.week, LIMIT.week)}>{fmtH(x.st.week)}</span> },
        { h: 'Vi phạm tháng', num: true, r: (x) => x.v.length ? <span className="pill pill-bad">{x.v.length}</span> : '—' },
      ]} />
      <p className="text-[12.5px] text-muted mt-2">Quy định: lái liên tục ≤ 4 giờ, ≤ 10 giờ/ngày, ≤ 48 giờ/tuần (nghỉ ≥ 15 phút thì tính lại giờ liên tục). Giờ lái tính từ lúc lái xe nhận chuyến đến khi giao xong, cộng các lần bấm Tạm nghỉ/Lái tiếp trên app lái xe.</p>
      <Sheet open={!!cur} onClose={() => setSel(null)} title={cur ? `Giờ lái · ${cur.d.name}` : ''}>{cur && <div className="space-y-3 text-[13.5px]">
        <div className="grid grid-cols-3 gap-2">{[['Liên tục', cur.st.cont, LIMIT.cont], ['Hôm nay', cur.st.today, LIMIT.day], ['Tuần', cur.st.week, LIMIT.week]].map(([l, v, mx]) => <div key={l as string} className="card p-2.5"><div className="text-[12px] text-muted">{l as string}</div><b className={`text-[17px] ${(v as number) > (mx as number) ? 'text-[var(--bad)]' : 'text-ink'}`}>{fmtH(v as number)}</b></div>)}</div>
        <div><b className="text-ink">Vi phạm tháng {+m.slice(5)}</b>{cur.v.length ? <ul className="mt-1 space-y-1">{cur.v.map((v, i) => <li key={i} className="flex gap-1.5"><TriangleAlert className="w-4 h-4 text-[var(--bad)] shrink-0 mt-0.5" />{v.label}</li>)}</ul> : <p className="text-muted mt-1">Không có.</p>}</div>
        <div><b className="text-ink">14 ngày gần nhất</b><div className="mt-1 divide-y divide-line">{days.map((d) => <div key={d.day} className="flex items-center gap-3 py-1.5"><span className="w-12 text-muted tabular-nums">{viDate(d.day).slice(0, 5)}</span><span className="flex-1 h-2 rounded-full bg-[var(--color-line)] overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, (d.total / (12 * H)) * 100)}%`, background: d.total > LIMIT.day ? 'var(--bad)' : 'var(--color-primary)' }} /></span><b className="w-14 text-right tabular-nums">{d.total ? fmtH(d.total) : '—'}</b><span className={`w-16 text-right text-[12px] ${d.maxCont > LIMIT.cont ? 'text-[var(--bad)] font-semibold' : 'text-muted'}`}>{d.maxCont ? `LT ${fmtH(d.maxCont)}` : ''}</span></div>)}</div></div>
      </div>}</Sheet>
    </>
  )
}

export function Scores() {
  const { s, user } = useOwnerCtx()
  const [m, setM] = useState(todayISO().slice(0, 7)), [cfgOpen, setCfgOpen] = useState(false), [sel, setSel] = useState<string | null>(null)
  const cfg = scoreCfg(s), admin = user.role === 'owner' || user.role === 'manager', canLock = can(s.tenant, user, 'a:payroll')
  const rows = useMemo(() => s.drivers.map((d) => ({ d, r: scoreDriver(s, d.id, m, cfg), locked: s.driverScores.find((x) => x.driverId === d.id && x.month === m) })), [s, m]) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = (Object.keys(SCORE_LABEL) as ScoreKey[]).filter((k) => (cfg.weights[k] ?? 0) > 0)
  const scored = rows.filter((x) => x.r.score != null), avg = scored.length ? Math.round(scored.reduce((a, x) => a + (x.r.score as number), 0) / scored.length) : null
  const cur = sel ? rows.find((x) => x.d.id === sel) : null
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-3">
        <Kpi icon={Award} color="#ca8a04" label="Điểm trung bình" value={avg ?? '—'} sub={`${scored.length} lái xe có điểm`} />
        <Kpi icon={Gauge} color="#16a34a" label="Đạt bậc thưởng" value={rows.filter((x) => x.r.bonus > 0).length} />
        <Kpi icon={TriangleAlert} color="#dc2626" label="Dưới 70 điểm" value={scored.filter((x) => (x.r.score as number) < 70).length} />
        <Kpi icon={Lock} color="#1d6ff2" label="Tổng thưởng dự kiến" value={vnd(rows.reduce((a, x) => a + x.r.bonus, 0))} sub={rows.some((x) => x.locked) ? 'đã chốt' : 'chưa chốt'} />
      </div>
      <Toolbar><Field label="Tháng"><input type="month" className="input" value={m} onChange={(e) => e.target.value && setM(e.target.value)} /></Field>
        {admin && <button type="button" className="btn-ghost btn-md" onClick={() => setCfgOpen(true)}><Settings2 className="w-4 h-4" />Trọng số & bậc thưởng</button>}
        {canLock && <HoldButton label="Giữ để chốt điểm" className="btn-primary btn-md" onConfirm={() => { const r = lockScores(s, m, user.name); toast(`Đã chốt điểm ${r.length} lái xe, thưởng đã vào phiếu lương T${+m.slice(5)}`) }}>Chốt điểm & đưa thưởng vào lương</HoldButton>}
        <div className="ml-auto"><ExportBtn onClick={() => exportXlsx(`Diem-lai-an-toan_${m}`, [{ name: 'Điểm', rows: [['Lái xe', 'Chuyến', ...keys.map((k) => `${SCORE_LABEL[k].label} (${cfg.weights[k]}%)`), 'Điểm', 'Xếp loại', 'Thưởng'], ...rows.map((x) => [x.d.name, x.r.trips, ...keys.map((k) => x.r.parts.find((p) => p.k === k)?.v ?? ''), x.r.score ?? '', grade(x.r.score).label, x.r.bonus])] }])} /></div></Toolbar>
      <DataTable rows={rows} onRow={(x) => setSel(x.d.id)} empty="Chưa có lái xe" cols={[
        { h: 'Lái xe', r: (x) => <b>{x.d.name}</b> }, { h: 'Chuyến', num: true, r: (x) => x.r.trips },
        ...keys.map((k) => ({ h: `${SCORE_LABEL[k].label} ${cfg.weights[k]}%`, num: true, r: (x: typeof rows[number]) => { const v = x.r.parts.find((p) => p.k === k)?.v; return v == null ? <span className="text-muted">—</span> : <span className={v < 70 ? 'text-[var(--bad)] font-semibold' : ''}>{v}</span> } })),
        { h: 'Điểm', num: true, r: (x) => <b className="text-[15px]">{x.r.score ?? '—'}</b> }, { h: 'Xếp loại', r: (x) => <span className={`pill ${grade(x.r.score).cls}`}>{grade(x.r.score).label}</span> },
        { h: 'Thưởng', num: true, r: (x) => x.r.bonus ? <b className="text-[var(--ok)]">{num(x.r.bonus)}</b> : x.r.score != null && !x.r.enough ? <span className="text-muted text-[12px]">chưa đủ chuyến</span> : '—' },
        { h: 'Chốt', r: (x) => x.locked ? <span className="pill pill-ok" title={`${x.locked.lockedBy}`}>{x.locked.score} điểm</span> : <span className="text-muted">—</span> },
      ]} />
      <p className="text-[12.5px] text-muted mt-2">Tiêu chí chưa có dữ liệu trong tháng (—) không tính, trọng số chia lại cho các tiêu chí còn lại. Tốc độ & phanh gấp cần dữ liệu hộp đen nên tạm chưa tính. Xét thưởng khi có tối thiểu {cfg.minTrips} chuyến giao xong.</p>
      <Sheet open={!!cur} onClose={() => setSel(null)} title={cur ? `${cur.d.name} · T${+m.slice(5)}: ${cur.r.score ?? '—'} điểm` : ''}>{cur && <div className="divide-y divide-line text-[13.5px]">{cur.r.parts.map((p) => <div key={p.k} className="py-2"><div className="flex gap-2"><b className="flex-1 text-ink">{SCORE_LABEL[p.k].label}</b><span className="text-muted">{p.w}%</span><b className="w-10 text-right">{p.v ?? '—'}</b></div><div className="text-[12px] text-muted">{p.note} · {SCORE_LABEL[p.k].hint}</div></div>)}</div>}</Sheet>
      {admin && <CfgSheet open={cfgOpen} onClose={() => setCfgOpen(false)} />}
    </>
  )
}
function CfgSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s } = useOwnerCtx(), cfg = scoreCfg(s)
  const [w, setW] = useState<Record<string, string>>(() => Object.fromEntries((Object.keys(SCORE_LABEL) as ScoreKey[]).map((k) => [k, String(cfg.weights[k] ?? 0)])))
  const [t, setT] = useState(() => [...cfg.tiers].sort((a, b) => b.min - a.min).map((x) => ({ min: String(x.min), amount: num(x.amount) })))
  const [mt, setMt] = useState(String(cfg.minTrips ?? 0))
  const total = Object.values(w).reduce((a, x) => a + (Number(x) || 0), 0)
  const save = () => {
    const tiers = t.map((x) => ({ min: Math.max(0, Math.min(100, Number(x.min) || 0)), amount: Number(x.amount.replace(/\D/g, '')) || 0 })).filter((x) => x.min > 0 && x.amount > 0)
    if (!total) return toast('Tổng trọng số phải lớn hơn 0', 'err')
    saveScoreCfg(s, { weights: Object.fromEntries(Object.entries(w).map(([k, v]) => [k, Math.max(0, Number(v) || 0)])), tiers, minTrips: Math.max(0, Number(mt) || 0) }); toast('Đã lưu trọng số & bậc thưởng'); onClose()
  }
  return <Sheet open={open} onClose={onClose} title="Trọng số & bậc thưởng">
    <div className="space-y-3">
      <p className="text-[12.5px] text-muted">Trọng số là phần trăm đóng góp vào điểm 100. Tổng hiện tại: <b className={total === 100 ? 'text-[var(--ok)]' : 'text-[var(--warn)]'}>{total}%</b>{total !== 100 && ' (sẽ tự quy đổi về 100)'}.</p>
      <div className="divide-y divide-line">{(Object.keys(SCORE_LABEL) as ScoreKey[]).map((k) => <label key={k} className="flex items-center gap-3 py-2"><span className="flex-1 min-w-0"><b className="block text-[13.5px] text-ink">{SCORE_LABEL[k].label}</b><span className="block text-[12px] text-muted">{SCORE_LABEL[k].hint}</span></span><span className="flex items-center gap-1"><input className="input !w-[72px] text-right" inputMode="numeric" value={w[k]} onChange={(e) => setW({ ...w, [k]: e.target.value.replace(/\D/g, '').slice(0, 3) })} aria-label={`Trọng số ${SCORE_LABEL[k].label}`} />%</span></label>)}</div>
      <div><b className="text-[13.5px] text-ink">Bậc thưởng</b><div className="space-y-2 mt-1.5">{t.map((x, i) => <div key={i} className="grid grid-cols-[auto_72px_auto_1fr_auto] items-center gap-2 text-[13px]"><span className="text-muted">Từ</span><input className="input text-right" inputMode="numeric" value={x.min} onChange={(e) => setT(t.map((y, j) => j === i ? { ...y, min: e.target.value.replace(/\D/g, '').slice(0, 3) } : y))} aria-label="Điểm tối thiểu" /><span className="text-muted">điểm →</span><input className="input text-right" inputMode="numeric" value={x.amount} onChange={(e) => setT(t.map((y, j) => j === i ? { ...y, amount: num(Number(e.target.value.replace(/\D/g, '')) || 0) } : y))} aria-label="Tiền thưởng" /><button type="button" className="icon-btn !w-10 !h-10 text-muted" aria-label="Bỏ bậc" onClick={() => setT(t.filter((_, j) => j !== i))}><X className="w-5 h-5" /></button></div>)}</div>
        <button type="button" className="btn-ghost btn-sm mt-2" onClick={() => setT([...t, { min: '60', amount: '200.000' }])}>+ Thêm bậc</button></div>
      <Field label="Số chuyến tối thiểu để xét thưởng"><input className="input" inputMode="numeric" value={mt} onChange={(e) => setMt(e.target.value.replace(/\D/g, '').slice(0, 3))} /></Field>
      <div className="flex flex-wrap gap-2"><button type="button" className="btn-primary btn-md flex-1" onClick={save}>Lưu</button><button type="button" className="btn-ghost btn-md" onClick={() => { setW(Object.fromEntries(Object.entries(DEFAULT_SCORE.weights).map(([k, v]) => [k, String(v)]))); setT(DEFAULT_SCORE.tiers.map((x) => ({ min: String(x.min), amount: num(x.amount) }))); setMt(String(DEFAULT_SCORE.minTrips)) }}>Mặc định</button></div>
    </div></Sheet>
}
