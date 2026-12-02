// Bảo dưỡng & lốp theo km: odo ước tính (nhập tay + GPS), lịch theo km cho từng xe, bấm "Đã làm" để ghi nhận và tính mốc mới.
import { useState } from 'react'
import { Gauge, Plus, Trash2, Wrench } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { update } from '../../core/store'
import { num, todayISO, uid } from '../../core/format'
import { toast } from '../../ui/kit'
import { estOdo, gpsKmAfter, planOf, PRESETS, useGpsKm } from '../gps/odo'
import type { MaintItem, Vehicle } from '../../core/types'

const tone = (left: number) => (left <= 0 ? 'text-[#d9262c] font-bold' : left <= 500 ? 'text-[#c25e0c] font-semibold' : left <= 1000 ? 'text-[#b45309]' : 'text-[#15803d]')
export default function KmPlan() {
  const { s, tenantId } = useOwnerCtx(); useGpsKm()
  const [vid, setVid] = useState(s.vehicles[0]?.id ?? ''), [odoIn, setOdoIn] = useState(''), [preset, setPreset] = useState('0')
  const v = s.vehicles.find((x) => x.id === vid) ?? s.vehicles[0]
  if (!v) return <div className="card p-4 text-muted text-[13px]" data-testid="km-plan">Chưa có xe.</div>
  const odo = estOdo(v), gps = Math.round(gpsKmAfter(v.id, v.odoAt)), items = planOf(v), real = !!v.maintPlan?.length
  const setPlan = (f: (p: MaintItem[]) => MaintItem[]) => update((d) => { const x = d.vehicles.find((y) => y.id === v.id) as Vehicle | undefined; if (x) { x.maintPlan = f(x.maintPlan?.length ? x.maintPlan : items.filter((i) => i.id !== 'next' || !real).map(({ dueKm: _d, ...i }) => ({ ...i, id: i.id === 'next' ? uid('mp') : i.id }))); x.updatedAt = Date.now(); x.synced = false } })
  const saveOdo = () => { const n = Number(odoIn.replace(/\D/g, '')); if (!n) return toast('Nhập số km trên đồng hồ', 'err'); update((d) => { const x = d.vehicles.find((y) => y.id === v.id); if (x) { x.odometerKm = n; x.odoAt = Date.now(); x.updatedAt = Date.now(); x.synced = false } }); setOdoIn(''); toast('Đã cập nhật odo') }
  const done = (it: MaintItem) => {
    setPlan((p) => p.map((x) => (x.id === it.id || (it.id === 'next' && x.label === it.label) ? { ...x, lastKm: odo } : x)))
    update((d) => { d.maintenance.push({ id: uid('m'), tenantId, vehicleId: v.id, kind: it.label, cost: 0, odometerKm: odo, date: todayISO(), note: 'Ghi từ lịch theo km', updatedAt: Date.now(), synced: false }); const x = d.vehicles.find((y) => y.id === v.id); if (x && (it.kind === 'major' || it.kind === 'oil') && /bảo dưỡng|dầu máy/i.test(it.label)) x.nextServiceKm = odo + it.everyKm })
    toast(`Đã ghi "${it.label}" ở ${num(odo)} km – mốc tiếp theo ${num(odo + it.everyKm)} km`)
  }
  return (
    <div className="card" data-testid="km-plan">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-3.5 pb-2"><Wrench className="w-4 h-4 text-primary" /><b className="text-[15px]">Bảo dưỡng & lốp theo km</b>
        <select aria-label="Chọn xe" className="input !h-9 !w-auto ml-auto" value={v.id} onChange={(e) => setVid(e.target.value)}>{s.vehicles.map((x) => <option key={x.id} value={x.id}>{x.plate}</option>)}</select></div>
      <div className="px-4 pb-3 grid sm:grid-cols-[1fr_auto] gap-2 items-end">
        <div className="rounded-xl bg-[#f2f6fd] px-3 py-2.5" data-testid="km-odo"><div className="text-[12px] text-muted flex items-center gap-1"><Gauge className="w-3.5 h-3.5" />Odo ước tính</div>
          <b className="text-[20px]">{num(odo)} km</b><div className="text-[12px] text-muted">= nhập tay {num(v.odometerKm)} km{v.odoAt ? ` (${new Date(v.odoAt).toLocaleDateString('vi-VN')})` : ''} + GPS {num(gps)} km</div></div>
        <div className="flex gap-1.5"><input aria-label="Odo trên đồng hồ" className="input !w-36" inputMode="numeric" placeholder="Odo đồng hồ" value={odoIn} onChange={(e) => setOdoIn(e.target.value)} /><button type="button" className="btn-ghost btn-sm" data-testid="km-odo-save" onClick={saveOdo}>Cập nhật odo</button></div>
      </div>
      <div className="overflow-x-auto"><table className="w-full text-[13px] min-w-[560px]"><thead><tr className="text-left text-muted border-y border-line"><th className="px-4 py-2 font-medium">Hạng mục</th><th className="font-medium">Chu kỳ (km)</th><th className="font-medium">Làm lần cuối</th><th className="font-medium">Mốc tới</th><th className="font-medium">Còn lại</th><th /></tr></thead>
        <tbody>{items.map((it) => { const left = Math.round(it.dueKm - odo); return <tr key={it.id} className="border-b border-line" data-testid="km-item">
          <td className="px-4 py-2">{it.label}{it.kind === 'tyre' ? <span className="pill pill-mute ml-1.5">lốp</span> : null}</td>
          <td><input aria-label={`Chu kỳ ${it.label}`} className="input !h-9 !w-28" inputMode="numeric" defaultValue={it.everyKm} onBlur={(e) => { const n = Number(e.target.value.replace(/\D/g, '')); if (n > 0 && n !== it.everyKm) setPlan((p) => p.map((x) => (x.label === it.label ? { ...x, everyKm: n } : x))) }} /></td>
          <td>{num(it.lastKm)}</td><td>{num(it.dueKm)}</td>
          <td className={tone(left)} data-testid="km-left">{left <= 0 ? `Quá ${num(-left)} km` : `${num(left)} km`}</td>
          <td className="pr-3 whitespace-nowrap text-right"><button type="button" className="btn-primary btn-sm" data-testid="km-done" onClick={() => done(it)}>Đã làm</button>{real && <button type="button" aria-label={`Xoá ${it.label}`} className="hit ml-1 text-muted" onClick={() => setPlan((p) => p.filter((x) => x.id !== it.id))}><Trash2 className="w-4 h-4" /></button>}</td>
        </tr> })}{!items.length && <tr><td colSpan={6} className="px-4 py-3 text-muted">Chưa có lịch – thêm hạng mục bên dưới.</td></tr>}</tbody></table></div>
      <div className="px-4 py-3 flex flex-wrap gap-2 items-center"><select aria-label="Hạng mục mẫu" className="input !h-9 !w-auto" value={preset} onChange={(e) => setPreset(e.target.value)}>{PRESETS.map((p, i) => <option key={i} value={i}>{p.label} – {num(p.everyKm)} km</option>)}</select>
        <button type="button" className="btn-ghost btn-sm flex items-center gap-1" data-testid="km-add" onClick={() => { const p = PRESETS[+preset]; setPlan((pl) => [...pl.filter((x) => x.label !== p.label), { ...p, id: uid('mp'), lastKm: odo }]); toast(`Đã thêm "${p.label}" – mốc ${num(odo + p.everyKm)} km`) }}><Plus className="w-4 h-4" />Thêm hạng mục</button>
        <span className="text-[11.5px] text-muted">Còn ≤ 1.000 km hiện ở Nhắc hạn & Tổng quan; còn ≤ 500 km gửi thông báo đẩy mỗi sáng 8:00.</span></div>
    </div>
  )
}
