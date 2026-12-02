// Thông báo của chủ xe, gom theo ngày (Hôm nay / Hôm qua / ngày cụ thể).
import { AlertTriangle, CalendarClock, CircleCheck, Fuel, Siren, Truck, type LucideIcon } from 'lucide-react'
import { useNavigate } from 'react-router'
import type { Scoped } from '../core/store'
import type { Driver } from '../core/types'
import { addDays, todayISO, viDate } from '../core/format'
import { reminders } from '../modules/ai/reminders'
import { anomalies } from '../modules/ai/anomaly'
import { getPrefs } from '../core/prefs'
import { Photo, Sheet } from './kit'
import type { User } from '../core/types'
import { LEVEL } from '../core/notify'
import { allAlerts, RANK } from '../modules/alerts/rules'
import { toISO } from '../core/format'

/** Thông báo đã lưu gửi tới người dùng / vai trò / lái xe. */
export function noticeNotes(s: Scoped, u: User): Note[] {
  return s.notices.filter((n) => n.userId === u.id || (n.role && n.role === u.role) || (u.driverId && n.driverId === u.driverId) || (!n.userId && !n.role && !n.driverId && u.role === 'owner'))
    .map((n) => { const d = new Date(n.at); return { id: n.id, date: toISO(d), time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, icon: n.level === 'khan' ? Siren : n.level === 'cao' ? AlertTriangle : CircleCheck, color: LEVEL[n.level].color, title: n.title, detail: n.body, to: n.to ?? (u.role === 'driver' ? '/driver' : '/owner/dieu-khien/canh-bao'), read: n.read, photo: n.photoId } })
}
/** Cảnh báo tự động mức khẩn / cao đang mở. */
export function alertNotes(s: Scoped): Note[] {
  const t = todayISO()
  return allAlerts(s).open.filter((a) => a.level === 'urgent' || a.level === 'high').sort((a, b) => RANK[a.level] - RANK[b.level]).slice(0, 30)
    .map((a) => ({ id: a.key, date: t, icon: a.level === 'urgent' ? Siren : AlertTriangle, color: a.level === 'urgent' ? '#d9262c' : '#c2410c', title: a.title, detail: a.detail, to: a.to }))
}

export interface Note { id: string; date: string; time?: string; icon: LucideIcon; color: string; title: string; detail: string; to: string; read?: boolean; photo?: string }

export function buildNotes(s: Scoped, legacyAlerts = true): Note[] {
  const t = todayISO(), out: Note[] = []
  if (legacyAlerts) for (const r of reminders(s, getPrefs().remindDays)) if (r.level !== 'info') out.push({ id: r.id, date: t, icon: CalendarClock, color: r.level === 'danger' ? '#d9262c' : '#c2410c', title: r.title, detail: r.detail, to: '/owner/xe/sua-chua?tab=bao-duong' })
  if (legacyAlerts) for (const a of anomalies(s)) out.push({ id: a.id, date: t, icon: a.kind === 'fuel' ? Fuel : AlertTriangle, color: a.level === 'danger' ? '#d9262c' : '#c2410c', title: a.title, detail: a.detail, to: '/owner/xe/chi-phi' })
  for (const i of s.incidents) out.push({ id: i.id, date: i.date, time: i.time, icon: Siren, color: '#d9262c', title: `${i.kind} · ${s.vehicles.find((v) => v.id === i.vehicleId)?.plate ?? ''}`, detail: i.description, to: '/owner/xe/sua-chua?tab=bao-duong' })
  const from = addDays(t, -2)
  const done = s.trips.filter((x) => x.status === 'delivered' && x.date >= from && x.date <= t)
  for (const d of [...new Set(done.map((x) => x.date))]) {
    const day = done.filter((x) => x.date === d)
    out.push({ id: `done-${d}`, date: d, icon: CircleCheck, color: '#15803d', title: `${day.length} chuyến đã giao xong`, detail: day.slice(0, 3).map((x) => `${x.from} → ${x.to}`).join(' · ') + (day.length > 3 ? ' …' : ''), to: '/owner/dieu-khien/chuyen' })
  }
  return out.sort((a, b) => (a.date === b.date ? (b.time ?? '99').localeCompare(a.time ?? '99') : b.date.localeCompare(a.date)))
}
export function buildDriverNotes(s: Scoped, d: Driver): Note[] {
  const t = todayISO(), out: Note[] = []
  for (const r of reminders(s, 30)) if (r.kind === 'license' && r.id === `license-${d.id}`) out.push({ id: r.id, date: t, icon: CalendarClock, color: r.level === 'danger' ? '#d9262c' : '#c2410c', title: r.title, detail: r.detail, to: '/driver/toi' })
  for (const x of s.trips.filter((x) => x.driverId === d.id && x.date >= addDays(t, -2) && x.date <= t)) out.push({ id: x.id, date: x.date, time: x.departAt, icon: x.status === 'delivered' ? CircleCheck : Truck, color: x.status === 'delivered' ? '#15803d' : x.status === 'pending' ? '#c2410c' : '#1d5fe0', title: x.status === 'pending' ? `Chuyến mới: ${x.from} → ${x.to}` : x.status === 'delivered' ? `Đã giao: ${x.from} → ${x.to}` : `${x.from} → ${x.to}`, detail: `${x.code} · ${x.customer}`, to: x.status === 'running' ? `/driver/giao-hang/${x.id}` : '/driver' })
  for (const i of s.incidents.filter((i) => i.driverId === d.id)) out.push({ id: i.id, date: i.date, time: i.time, icon: Siren, color: '#d9262c', title: i.kind, detail: i.description, to: '/driver/su-co' })
  return out.sort((a, b) => (a.date === b.date ? (b.time ?? '99').localeCompare(a.time ?? '99') : b.date.localeCompare(a.date)))
}
const dayLabel = (d: string) => { const t = todayISO(); return d === t ? 'Hôm nay' : d === addDays(t, -1) ? 'Hôm qua' : viDate(d) }

export default function Notifications({ build, open, onClose }: { build: () => Note[]; open: boolean; onClose: () => void }) {
  const nav = useNavigate()
  const notes = open ? build() : []
  const days = [...new Set(notes.map((n) => n.date))]
  return (
    <Sheet open={open} onClose={onClose} title="Thông báo">
      {notes.length === 0 && <p className="text-muted text-[14px] py-6 text-center">Chưa có thông báo nào.</p>}
      {days.map((d) => (
        <section key={d} className="mt-3">
          <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-muted px-1 mb-1.5">{dayLabel(d)}</h3>
          <div className="card divide-y divide-line overflow-hidden">
            {notes.filter((n) => n.date === d).map((n) => (
              <button key={n.id} type="button" onClick={() => { onClose(); nav(n.to, { viewTransition: true }) }} className="row w-full text-left items-start">
                <span className="row-ic mt-0.5" style={{ background: n.color }}><n.icon className="w-[18px] h-[18px] text-white" /></span>
                <span className="flex-1 min-w-0"><span className="flex justify-between gap-2"><b className="text-[14px] text-ink font-semibold">{n.title}</b>{n.time && <span className="text-[12px] text-muted shrink-0">{n.time}</span>}</span><span className="block text-[13px] text-muted">{n.detail}</span></span>{n.photo && <Photo id={n.photo} className="w-12 h-12 rounded-lg shrink-0" alt="Ảnh hoá đơn" />}
              </button>
            ))}
          </div>
        </section>
      ))}
    </Sheet>
  )
}
