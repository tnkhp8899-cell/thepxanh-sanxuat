import { lazy, Suspense, useState } from 'react'
import { HoldButton, toast } from '../../ui/kit'
import { Plus, XCircle } from 'lucide-react'
import { Tabs, useTab } from '../../ui/ops'
import { TripLog, OrderSheet, Schedule } from './TripLog'
const DispatchBoard = lazy(() => import('./DispatchBoard'))
import { can } from '../../core/perm'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { Card, Money, Table } from '../../ui/owner'
import { cancelTrip, tripPnL, tripsToday, TRIP_STATUS } from './service'
import { num, todayISO } from '../../core/format'
import type { Trip } from '../../core/types'

const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
const H0 = 5, H1 = 22
const BAR = { pending: 'bg-[#c2410c]', running: 'bg-[#1d5fe0]', delivered: 'bg-[#15803d]', cancelled: 'bg-[#6b7280]' }

const tMin = (x: string) => { const [h, m] = (x || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0) }
const span = (t: { departAt: string; etaAt: string }) => { const a = tMin(t.departAt), e = tMin(t.etaAt); return Math.max(a + 30, e < a ? e + 1440 : e) }
/** Xếp chuyến trùng giờ của cùng 1 xe thành nhiều làn (không chồng lên nhau). */
function lanes(trips: { id: string; departAt: string; etaAt: string }[]) {
  const end: number[] = [], of = new Map<string, number>()
  for (const t of [...trips].sort((x, y) => tMin(x.departAt) - tMin(y.departAt))) { const a = tMin(t.departAt); let k = end.findIndex((e) => e <= a); if (k < 0) { k = end.length; end.push(0) } end[k] = span(t); of.set(t.id, k) }
  return { n: end.length, of }
}
export default function TripsPage() {
  const { s, user } = useOwnerCtx()
  const [tab, setTab] = useTab('timeline', ['timeline', 'bang', 'list', 'nhat-ky', 'lich'] as const), [open, setOpen] = useState(false), [date, setDate] = useState(todayISO())
  const onLeave = (driverId?: string) => s.leaves.find((l) => l.driverId === driverId && l.status === 'duyet' && l.from <= date && l.to >= date)
  const trips = date === todayISO() ? tripsToday(s) : s.trips.filter((t) => t.date === date)
  const byVehicle = s.vehicles.map((v) => ({ v, trips: trips.filter((t) => t.vehicleId === v.id) })).filter((x) => x.trips.length || x.v.status !== 'offline')
  const sum = trips.reduce((a, t) => { const p = tripPnL(s, t); return { r: a.r + p.revenue, c: a.c + p.cost } }, { r: 0, c: 0 })
  const [nowMin] = useState(() => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() })
  return (
    <div className="space-y-3 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs v={tab} on={setTab} label="Chuyến" tabs={[{ k: 'timeline', label: 'Điều phối trong ngày' }, { k: 'bang', label: 'Bảng điều xe (kéo thả)' }, { k: 'list', label: 'Danh sách & lãi lỗ' }, { k: 'nhat-ky', label: 'Nhật ký chuyến' }, { k: 'lich', label: 'Lịch xe & nghỉ phép' }]} />
        {can(s.tenant, user, 'a:trip') && <button type="button" onClick={() => setOpen(true)} className="ml-auto btn-primary btn-md"><Plus className="w-4 h-4" />Lệnh điều xe</button>}
      </div>
      {(tab === 'timeline' || tab === 'list') && <div className="flex flex-wrap items-center gap-2">
        <input type="date" aria-label="Ngày" className="input !w-auto" value={date} onChange={(e) => setDate(e.target.value)} />
        <span className="text-[13px] text-muted">{trips.length} chuyến · Doanh thu <b className="text-ink">{num(sum.r)}đ</b> · Lãi chuyến <b className="text-[var(--ok)]">{num(sum.r - sum.c)}đ</b></span>
      </div>}
      {tab === 'bang' ? <Suspense fallback={<div className="card h-40 animate-pulse" />}><DispatchBoard /></Suspense> : tab === 'nhat-ky' ? <TripLog /> : tab === 'lich' ? <Schedule /> : tab === 'timeline' ? (
        <Card>
          <div className="overflow-auto scroll-thin">
            <div className="min-w-[900px]">
              <div className="flex border-b border-line text-[11px] text-muted sticky top-0 bg-white z-10"><div className="w-[150px] shrink-0 px-3 py-2 font-semibold text-ink text-[12px]">Xe / tài xế</div><div className="flex-1 relative h-8">{Array.from({ length: H1 - H0 + 1 }, (_, i) => <span key={i} className="absolute top-2 -translate-x-1/2" style={{ left: `${(i / (H1 - H0)) * 100}%` }}>{H0 + i}h</span>)}</div></div>
              {byVehicle.map(({ v, trips }) => { const L = lanes(trips); return (
                <div key={v.id} className="flex border-b border-line hover:bg-[#fafbfd]">
                  <div className="w-[150px] shrink-0 px-3 py-1.5 leading-tight"><div className="text-[13px] font-semibold">{v.plate}</div><div className="text-[11px] text-muted truncate">{s.drivers.find((d) => d.id === v.driverId)?.name}</div>{onLeave(v.driverId) && <span className="pill pill-warn !text-[10.5px] !px-1.5 mt-0.5">Lái xe nghỉ {onLeave(v.driverId)!.type === 'om' ? 'ốm' : 'phép'}</span>}</div>
                  <div className="flex-1 relative" style={{ height: 14 + Math.max(1, L.n) * 32 }}>
                    {Array.from({ length: H1 - H0 }, (_, i) => <span key={i} className="absolute top-0 bottom-0 border-l border-[#f0f2f6]" style={{ left: `${(i / (H1 - H0)) * 100}%` }} />)}
                    {date === todayISO() && nowMin >= H0 * 60 && nowMin <= H1 * 60 && <span className="absolute top-0 bottom-0 border-l-2 border-[#e0262d]/70 z-[1]" style={{ left: `${((nowMin - H0 * 60) / ((H1 - H0) * 60)) * 100}%` }} />}
                    {onLeave(v.driverId) && <div className="absolute inset-y-[7px] inset-x-0 rounded-md text-[11px] font-semibold flex items-center justify-center text-[var(--warn)]" style={{ background: 'repeating-linear-gradient(135deg, color-mix(in srgb, #f59e0b 16%, transparent) 0 8px, transparent 8px 16px)' }}>Nghỉ {onLeave(v.driverId)!.type === 'om' ? 'ốm' : 'phép'}: {onLeave(v.driverId)!.reason}</div>}
                    {trips.map((t) => { const a = toMin(t.departAt), b = span(t); return <div key={t.id} title={`${t.code} · ${t.from} → ${t.to} · ${t.departAt}-${t.etaAt} · ${TRIP_STATUS[t.status].label}`} className={`absolute h-7 rounded-md text-white text-[11px] leading-7 px-1.5 truncate ${BAR[t.status]} ${t.status === 'cancelled' ? 'line-through opacity-70' : ''}`} style={{ top: 7 + (L.of.get(t.id) ?? 0) * 32, left: `${((a - H0 * 60) / ((H1 - H0) * 60)) * 100}%`, width: `${((b - a) / ((H1 - H0) * 60)) * 100}%` }}>{t.from} → {t.to}</div> })}
                  </div>
                </div>
              ) })}
            </div>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 px-4 py-2.5 text-[12px] whitespace-nowrap">{(['pending', 'running', 'delivered', 'cancelled'] as const).map((k) => <span key={k} className="flex items-center gap-1.5"><span className={`w-3 h-3 rounded ${BAR[k]}`} />{TRIP_STATUS[k].label}</span>)}<span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-[#e0262d]" />Hiện tại</span></div>
        </Card>
      ) : (
        <Card><Table className="max-h-[calc(100vh-200px)]" head={['Mã đơn', 'Tuyến', 'Xe', 'Tài xế', 'Giờ', 'KL (tấn)', 'Trạng thái', 'Doanh thu', 'Chi phí', 'Lãi/Lỗ', '']} rows={trips.sort((a, b) => a.departAt.localeCompare(b.departAt)).map((t: Trip) => { const p = tripPnL(s, t); return [t.code, `${t.from} → ${t.to}`, s.vehicles.find((v) => v.id === t.vehicleId)?.plate, s.drivers.find((d) => d.id === t.driverId)?.name, `${t.departAt}–${t.etaAt}`, num(t.weightTons, 1), <span key="st" className={`text-[11.5px] px-2 py-0.5 rounded whitespace-nowrap ${TRIP_STATUS[t.status].cls}`}>{TRIP_STATUS[t.status].label}</span>, <Money key="r" v={p.revenue} />, <Money key="c" v={p.cost} />, <Money key="p" v={p.profit} sign />, t.status === 'pending' || t.status === 'running' ? <HoldButton key="x" className="btn-danger !min-h-9 !px-3 text-[12.5px]" label={`Huỷ chuyến ${t.code}`} onConfirm={() => { const e = cancelTrip(t.id); toast(e ?? `Đã huỷ chuyến ${t.code}`, e ? 'err' : 'ok') }}><XCircle className="w-4 h-4" />Huỷ chuyến</HoldButton> : ''] })} /></Card>
      )}
      <OrderSheet open={open} onClose={() => setOpen(false)} date={date} />
    </div>
  )
}

