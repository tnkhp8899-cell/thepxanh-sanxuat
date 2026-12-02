// Lái xe: kiểm tra xe trước chuyến. Mục "Không đạt" → 1 chạm tạo lệnh sửa chữa gửi điều độ.
import { useMemo, useState } from 'react'
import { CheckCheck, CheckCircle2, ClipboardCheck, Wrench, XCircle } from 'lucide-react'
import { useDriverCtx } from './ctx'
import { Header } from './parts'
import { addDays, num, todayISO, viDate } from '../../core/format'
import { toast } from '../../ui/kit'
import PhotoPicker from '../../ui/PhotoPicker'
import type { InspItem } from '../../core/types'
import { CHECKS, saveInspection, woFromItem, WO_STATUS } from '../../modules/inspect/service'

type Ans = { ok?: boolean; note: string; photos: string[] }
export default function InspectScreen() {
  const { s, driver, vehicle } = useDriverCtx(), t = todayISO()
  const todayIns = useMemo(() => s.inspections.filter((i) => i.driverId === driver.id && i.date === t).sort((a, b) => b.time.localeCompare(a.time))[0], [s, driver.id, t])
  const [redo, setRedo] = useState(false)
  const [ans, setAns] = useState<Record<string, Ans>>({}), [odo, setOdo] = useState(String(vehicle?.odometerKm ?? ''))
  const groups = [...new Set(CHECKS.map((c) => c.group))]
  const a = (k: string) => ans[k] ?? { note: '', photos: [] }
  const set = (k: string, p: Partial<Ans>) => setAns((x) => ({ ...x, [k]: { ...a(k), ...p } }))
  const answered = CHECKS.filter((c) => a(c.key).ok !== undefined).length
  const missingNote = CHECKS.some((c) => a(c.key).ok === false && !a(c.key).note.trim())
  const hist = s.inspections.filter((i) => i.driverId === driver.id && i.date >= addDays(t, -7)).sort((x, y) => (y.date + y.time).localeCompare(x.date + x.time))
  if (!vehicle) return <div><Header title="Kiểm tra xe" back /><p className="p-4 text-muted">Bạn chưa được giao xe.</p></div>
  const submit = () => {
    if (answered < CHECKS.length) return toast(`Còn ${CHECKS.length - answered} mục chưa đánh giá`, 'err')
    if (missingNote) return toast('Ghi rõ lỗi cho mục "Không đạt"', 'err')
    const items: InspItem[] = CHECKS.map((c) => ({ key: c.key, ok: !!a(c.key).ok, note: a(c.key).note.trim() || undefined, photoId: a(c.key).photos[0] }))
    const r = saveInspection(s, { vehicleId: vehicle.id, driverId: driver.id, odo: Number(odo.replace(/\D/g, '')) || vehicle.odometerKm, items })
    setAns({}); setRedo(false); toast(r.passed ? 'Xe đạt – chúc thượng lộ bình an' : 'Đã gửi điều độ. Tạo lệnh sửa cho mục không đạt bên dưới.')
  }
  const show = todayIns && !redo
  return (<div><Header title="Kiểm tra xe trước chuyến" back /><div className="px-3.5 pb-28">
    <div className="card p-3 mt-1 text-[14px] flex items-center gap-3"><ClipboardCheck className="w-6 h-6 text-primary shrink-0" /><span className="min-w-0">Xe <b>{vehicle.plate}</b>{vehicle.trailerId && <> · moóc <b>{s.trailers.find((r) => r.id === vehicle.trailerId)?.plate}</b></>}<span className="block text-[12.5px] text-muted">{CHECKS.length} mục · bắt buộc trước khi nhận lệnh</span></span></div>
    {show ? <>
      <div className={`card p-3 mt-3 ${todayIns.passed ? '' : 'lv-khan'}`}>
        <p className="font-bold text-ink flex items-center gap-2">{todayIns.passed ? <CheckCircle2 className="w-5 h-5 text-[#16a34a]" /> : <XCircle className="w-5 h-5 text-[#dc2626]" />}{todayIns.passed ? 'Đạt' : `Không đạt ${todayIns.items.filter((i) => !i.ok).length} mục`} · {todayIns.code} lúc {todayIns.time}</p>
        <div className="mt-2 space-y-2">{todayIns.items.filter((i) => !i.ok).map((i) => { const c = CHECKS.find((x) => x.key === i.key)!, w = s.workOrders.find((x) => x.id === i.woId); return (
          <div key={i.key} className="flex flex-wrap items-center gap-2 text-[14px]"><span className="flex-1 min-w-[160px]"><b className="text-ink">{c.short}</b>{i.note && <span className="block text-muted text-[13px]">{i.note}</span>}</span>
            {w ? <span className={`pill ${WO_STATUS[w.status].pill}`}>{w.code} · {WO_STATUS[w.status].label}</span>
              : <button type="button" className="btn-accent btn-md" onClick={() => { const x = woFromItem(s, todayIns, i.key, driver.name); toast(`Đã tạo lệnh sửa ${x.code}, điều độ đã nhận`) }}><Wrench className="w-4 h-4" />Tạo lệnh sửa</button>}
          </div>) })}</div>
      </div>
      <button type="button" className="btn-ghost btn-md w-full mt-3" onClick={() => { setRedo(true); setOdo(String(vehicle.odometerKm)) }}>Kiểm tra lại</button>
    </> : <>
      <div className="flex gap-2 mt-3 items-end"><label className="field flex-1">ODO hiện tại (km)<input className="input" inputMode="numeric" value={odo} onChange={(e) => setOdo(e.target.value)} /></label>
        <button type="button" className="btn-ghost btn-md" onClick={() => setAns(Object.fromEntries(CHECKS.map((c) => [c.key, { ...a(c.key), ok: a(c.key).ok ?? true }])))}><CheckCheck className="w-4 h-4" />Còn lại đều đạt</button></div>
      {groups.map((g) => <section key={g}><h2 className="text-[13px] font-bold uppercase tracking-wide text-muted mt-4 mb-1.5">{g}</h2><div className="card divide-y divide-line">{CHECKS.filter((c) => c.group === g).map((c) => { const x = a(c.key); return (
        <div key={c.key} className="p-2.5">
          <div className="flex items-center gap-2"><span className="flex-1 min-w-0 text-[14.5px] text-ink">{c.label}{c.critical && <span className="pill pill-bad ml-1.5 align-middle">An toàn</span>}</span></div>
          <div className="grid grid-cols-2 gap-2 mt-2" role="radiogroup" aria-label={c.label}>
            <button type="button" role="radio" aria-checked={x.ok === true} className={`insp-opt ${x.ok === true ? 'is-ok' : ''}`} onClick={() => set(c.key, { ok: true })}><CheckCircle2 className="w-4 h-4" />Đạt</button>
            <button type="button" role="radio" aria-checked={x.ok === false} className={`insp-opt ${x.ok === false ? 'is-bad' : ''}`} onClick={() => set(c.key, { ok: false })}><XCircle className="w-4 h-4" />Không đạt</button>
          </div>
          {x.ok === false && <div className="mt-2 space-y-2"><input className="input" aria-label={`Mô tả lỗi: ${c.label}`} placeholder="Mô tả lỗi (bắt buộc)" value={x.note} onChange={(e) => set(c.key, { note: e.target.value })} /><PhotoPicker ids={x.photos} onChange={(p) => set(c.key, { photos: p })} max={1} label="Chụp ảnh lỗi" /></div>}
        </div>) })}</div></section>)}
      <div className="fixed left-1/2 -translate-x-1/2 w-full max-w-[440px] bottom-[calc(env(safe-area-inset-bottom)+58px)] px-3.5 pt-4 pb-2 z-30 bg-[linear-gradient(to_top,var(--surface)_60%,transparent)]"><button type="button" className="btn-primary btn-md w-full shadow-lg" onClick={submit}><ClipboardCheck className="w-4 h-4" />Gửi kết quả ({answered}/{CHECKS.length})</button></div>
    </>}
    {hist.length > 0 && <section><h2 className="text-[13px] font-bold uppercase tracking-wide text-muted mt-5 mb-1.5">7 ngày gần đây</h2><div className="card divide-y divide-line">{hist.map((i) => <div key={i.id} className="flex items-center gap-2 p-2.5 text-[13.5px]"><span className="flex-1">{viDate(i.date)} {i.time} · ODO {num(i.odo)}</span><span className={`pill ${i.passed ? 'pill-ok' : 'pill-bad'}`}>{i.passed ? 'Đạt' : `Lỗi ${i.items.filter((x) => !x.ok).length}`}</span></div>)}</div></section>}
  </div></div>)
}
