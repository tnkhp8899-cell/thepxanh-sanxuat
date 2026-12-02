// Giờ lái của tôi: liên tục / hôm nay / tuần, nút Tạm nghỉ – Lái tiếp, lịch sử 14 ngày và vi phạm trong tháng.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Coffee, Gauge, Play, ChevronRight, TriangleAlert } from 'lucide-react'
import { useDriverCtx } from './ctx'
import { Header } from './parts'
import { driveStats, fmtH, H, LIMIT, perDay, startDrive, stopDrive, violations } from '../../modules/drive/hours'
import { toast } from '../../ui/kit'
import { grade, SCORE_LABEL, scoreCfg, scoreDriver } from '../../modules/drive/score'
import { todayISO, vnd } from '../../core/format'

function useTick(ms = 30_000) { const [n, setN] = useState(Date.now()); useEffect(() => { const t = setInterval(() => setN(Date.now()), ms); return () => clearInterval(t) }, [ms]); return n }
function Bar({ v, max, label, sub }: { v: number; max: number; label: string; sub: string }) {
  const p = Math.min(100, (v / max) * 100), c = v >= max ? 'var(--bad)' : v >= max * 0.9 ? 'var(--warn)' : 'var(--ok)'
  return <div className="min-w-0"><div className="flex items-baseline justify-between gap-1 text-[12.5px] whitespace-nowrap"><span className="text-muted truncate">{label}</span><b className="text-ink tabular-nums" style={{ color: v >= max * 0.9 ? c : undefined }}>{fmtH(v)}</b></div>
    <div className="h-2 rounded-full bg-[var(--color-line)] mt-1 overflow-hidden" role="progressbar" aria-label={label} aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full" style={{ width: `${p}%`, background: c }} /></div>
    <div className="text-[11.5px] text-muted mt-0.5">{sub}</div></div>
}
/** Thẻ giờ lái trên màn hình Chuyến hôm nay. */
export function DriveCard({ detail = true }: { detail?: boolean }) {
  const { s, driver, vehicle, tenantId } = useDriverCtx(), now = useTick(), nav = useNavigate()
  const st = driveStats(s.driveLogs, driver.id, now)
  const toggle = () => { if (st.driving) { stopDrive(driver.id); toast('Đã ghi tạm nghỉ. Nghỉ ≥ 15 phút sẽ tính lại giờ lái liên tục.') } else { startDrive({ tenantId, driverId: driver.id, vehicleId: vehicle?.id, source: 'manual' }); toast('Đã bắt đầu tính giờ lái') } }
  return <div className={`card mt-3 p-3 ${st.cont >= LIMIT.cont || st.today >= LIMIT.day ? 'lv-khan' : ''}`}>
    <div className="flex items-center gap-2"><Gauge className="w-5 h-5 text-primary shrink-0" /><b className="flex-1 text-ink text-[15px]">Giờ lái</b>
      <span className={`pill ${st.driving ? 'pill-ok' : 'pill-mute'}`}>{st.driving ? 'Đang lái' : st.restSince ? `Nghỉ ${fmtH(st.restSince)}` : 'Chưa lái'}</span></div>
    <div className="grid grid-cols-3 gap-2.5 mt-2.5">
      <Bar v={st.cont} max={LIMIT.cont} label="Liên tục" sub="tối đa 4g" /><Bar v={st.today} max={LIMIT.day} label="Ngày" sub="tối đa 10g" /><Bar v={st.week} max={LIMIT.week} label="Tuần" sub="tối đa 48g" />
    </div>
    <div className={`grid ${detail ? 'grid-cols-[1fr_auto]' : ''} gap-2 mt-3`}>
      <button type="button" className={`${st.driving ? 'btn-ghost' : 'btn-primary'} btn-md`} onClick={toggle}>{st.driving ? <><Coffee className="w-4 h-4" />Tạm nghỉ</> : <><Play className="w-4 h-4" />Lái tiếp</>}</button>
      {detail && <button type="button" className="btn-ghost btn-md" onClick={() => nav('/driver/gio-lai')} aria-label="Chi tiết giờ lái">Chi tiết<ChevronRight className="w-4 h-4" /></button>}
    </div>
  </div>
}
export default function DriveScreen() {
  const { s, driver } = useDriverCtx(), now = useTick()
  const days = perDay(s.driveLogs, driver.id, now - 13 * 24 * H, 14, now).reverse()
  const m0 = new Date(now); m0.setDate(1); m0.setHours(0, 0, 0, 0)
  const vio = violations(s.driveLogs, driver.id, m0.getTime(), now + 1, now)
  return <div><Header title="Giờ lái của tôi" back /><div className="px-3.5 pb-4">
    <DriveCard detail={false} />
    <h2 className="text-[13px] font-bold uppercase tracking-wide text-muted mt-5 mb-1.5">Vi phạm tháng này ({vio.length})</h2>
    <div className="card divide-y divide-line">{vio.length ? vio.map((v, i) => <div key={i} className="flex gap-2 p-2.5 text-[13.5px] text-ink"><TriangleAlert className="w-4 h-4 text-[var(--bad)] mt-0.5 shrink-0" />{v.label}</div>) : <p className="p-4 text-center text-muted text-[13.5px]">Không có vi phạm giờ lái. Giữ vững nhé!</p>}</div>
    <h2 className="text-[13px] font-bold uppercase tracking-wide text-muted mt-5 mb-1.5">14 ngày gần nhất</h2>
    <div className="card divide-y divide-line">{days.map((d) => <div key={d.day} className="flex items-center gap-3 px-3 py-2 text-[13.5px]">
      <span className="w-12 text-muted tabular-nums">{d.day.slice(8)}/{d.day.slice(5, 7)}</span>
      <span className="flex-1 h-2 rounded-full bg-[var(--color-line)] overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, (d.total / (12 * H)) * 100)}%`, background: d.total > LIMIT.day ? 'var(--bad)' : 'var(--color-primary)' }} /></span>
      <b className={`w-14 text-right tabular-nums ${d.total > LIMIT.day ? 'text-[var(--bad)]' : 'text-ink'}`}>{d.total ? fmtH(d.total) : '—'}</b>
      <span className={`w-16 text-right text-[12px] tabular-nums ${d.maxCont > LIMIT.cont ? 'text-[var(--bad)] font-semibold' : 'text-muted'}`}>{d.maxCont ? `LT ${fmtH(d.maxCont)}` : ''}</span></div>)}</div>
    <p className="text-[12px] text-muted mt-3">Giờ lái tính từ lúc nhận chuyến đến khi giao xong, cộng các lần bấm "Lái tiếp". Nghỉ từ 15 phút trở lên thì tính lại giờ lái liên tục. Quy định: liên tục ≤ 4 giờ, ≤ 10 giờ/ngày, ≤ 48 giờ/tuần.</p>
  </div></div>
}

/** Điểm lái an toàn của tôi (tạm tính tháng này + các tháng đã chốt). */
export function ScoreScreen() {
  const { s, driver } = useDriverCtx(), m = todayISO().slice(0, 7)
  const r = scoreDriver(s, driver.id, m), cfg = scoreCfg(s), g = grade(r.score)
  const hist = s.driverScores.filter((x) => x.driverId === driver.id).sort((a, b) => b.month.localeCompare(a.month))
  return <div><Header title="Điểm lái an toàn" back /><div className="px-3.5 pb-4">
    <div className="card p-4 flex items-center gap-4"><span className="w-[72px] h-[72px] rounded-full grid place-items-center border-[6px] shrink-0" style={{ borderColor: r.score == null ? 'var(--color-line)' : r.score >= 80 ? 'var(--ok)' : r.score >= 70 ? 'var(--warn)' : 'var(--bad)' }}><b className="text-[24px] text-ink tabular-nums">{r.score ?? '—'}</b></span>
      <div className="min-w-0"><b className="block text-ink text-[15px]">Tạm tính tháng {+m.slice(5)}</b><span className={`pill ${g.cls} mt-1`}>{g.label}</span>
        <span className="block text-[12.5px] text-muted mt-1">{r.bonus ? `Dự kiến thưởng ${vnd(r.bonus)}` : !r.enough ? `Cần tối thiểu ${cfg.minTrips} chuyến để xét thưởng (đang có ${r.trips})` : 'Chưa đạt bậc thưởng'}</span></div></div>
    <h2 className="text-[13px] font-bold uppercase tracking-wide text-muted mt-5 mb-1.5">Chi tiết tiêu chí</h2>
    <div className="card divide-y divide-line">{r.parts.filter((p) => p.w > 0 || p.k === 'speed').map((p) => <div key={p.k} className="p-2.5 text-[13.5px]">
      <div className="flex items-center gap-2"><span className="flex-1 min-w-0 text-ink font-semibold">{SCORE_LABEL[p.k].label}</span><span className="text-[12px] text-muted whitespace-nowrap">{p.w ? `${p.w}%` : 'chưa tính'}</span><b className="w-10 text-right tabular-nums text-ink">{p.v ?? '—'}</b></div>
      <div className="text-[12px] text-muted mt-0.5">{p.note}</div></div>)}</div>
    <h2 className="text-[13px] font-bold uppercase tracking-wide text-muted mt-5 mb-1.5">Bậc thưởng</h2>
    <div className="card p-3 text-[13.5px] text-ink flex flex-wrap gap-x-4 gap-y-1">{[...cfg.tiers].sort((a, b) => b.min - a.min).map((t) => <span key={t.min}>≥ {t.min} điểm: <b>{vnd(t.amount)}</b></span>)}</div>
    <h2 className="text-[13px] font-bold uppercase tracking-wide text-muted mt-5 mb-1.5">Các tháng đã chốt</h2>
    <div className="card divide-y divide-line">{hist.length ? hist.map((h) => <div key={h.id} className="flex items-center gap-2 p-2.5 text-[13.5px]"><span className="flex-1 text-ink">Tháng {+h.month.slice(5)}/{h.month.slice(0, 4)}</span><b className="tabular-nums">{h.score} điểm</b><span className="w-28 text-right text-muted">{h.bonus ? vnd(h.bonus) : '—'}</span></div>) : <p className="p-4 text-center text-muted text-[13.5px]">Chưa có tháng nào được chốt điểm.</p>}</div>
  </div></div>
}
