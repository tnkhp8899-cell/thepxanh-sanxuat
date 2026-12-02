// Ngăn thông báo: chỉ tin đã lưu gửi tới người dùng / vai trò (không còn quy tắc cảnh báo của app xe).
import { AlertTriangle, CircleCheck, Siren } from 'lucide-react'
import { useNavigate } from 'react-router'
import type { User } from '../core/types'
import { toISO } from '../core/format'
import { Photo, Sheet } from './kit'
import { LEVEL } from '../core/notify'
import type { Scoped } from '../core/store'

export interface Note { id: string; date: string; time: string; icon: typeof Siren; color: string; title: string; detail?: string; to?: string; read?: boolean; photo?: string }

export function noticeNotes(s: Scoped, u: User): Note[] {
  return s.notices.filter((n) => n.userId === u.id || (n.role && n.role === u.role) || (u.driverId && n.driverId === u.driverId) || (!n.userId && !n.role && !n.driverId && u.role === 'owner'))
    .map((n) => { const d = new Date(n.at); return { id: n.id, date: toISO(d), time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, icon: n.level === 'khan' ? Siren : n.level === 'cao' ? AlertTriangle : CircleCheck, color: LEVEL[n.level].color, title: n.title, detail: n.body, to: n.to, read: n.read, photo: n.photoId } })
}

export default function Notifications({ build, open, onClose }: { build: () => Note[]; open: boolean; onClose: () => void }) {
  const nav = useNavigate(), list = build()
  return <Sheet open={open} onClose={onClose} title="Thông báo">
    {!list.length ? <p className="text-muted text-[13.5px] py-6 text-center">Chưa có thông báo.</p> :
      <ul className="divide-y divide-line -mx-1">{list.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).map((n) => (
        <li key={n.id}><button type="button" className="w-full text-left flex gap-3 px-2 py-2.5 hover:bg-bg rounded-xl" onClick={() => { onClose(); if (n.to) nav(n.to, { viewTransition: true }) }}>
          <span className="w-9 h-9 rounded-full grid place-items-center shrink-0 text-white" style={{ background: n.color }}><n.icon className="w-4 h-4" /></span>
          <span className="min-w-0 flex-1"><span className="block font-semibold text-[13.5px] text-ink truncate">{n.title}</span>{n.detail && <span className="block text-[12.5px] text-muted truncate">{n.detail}</span>}<span className="block text-[11px] text-muted">{n.date} {n.time}</span></span>
          {n.photo && <Photo id={n.photo} className="w-10 h-10 rounded-lg object-cover shrink-0" />}
        </button></li>
      ))}</ul>}
  </Sheet>
}
