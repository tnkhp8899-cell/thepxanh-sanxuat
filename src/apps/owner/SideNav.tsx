// Menu bên dạng accordion: bấm mục lớn → xổ ô con ngay dưới, bấm lại → thu gọn. Nhớ nhóm đang mở (localStorage),
// tự mở nhóm chứa trang hiện tại, tô sáng mục/ô đang mở. Thu hẹp (60px): bấm biểu tượng → về trang lưới của mục lớn.
import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { ChevronDown, House, type LucideIcon } from 'lucide-react'
import { areaOfPath, isAreaNavOn, matchPath, type Area } from '../../areas'
import { sk } from '../../project'

const FILLED = new Set<LucideIcon>([House])
const KEY = sk('nav-open')
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }

export default function SideNav({ items, path, collapsed, canSee }: { items: Area[]; path: string; collapsed: boolean; canSee: (perm: string[]) => boolean }) {
  const nav = useNavigate(), cur = areaOfPath(path)
  const [open, setOpen] = useState<string[]>(read)
  // Tự mở nhóm chứa trang hiện tại (không đóng nhóm khác người dùng đã mở)
  useEffect(() => { if (cur?.modules?.length) setOpen((o) => (o.includes(cur.id) ? o : [...o, cur.id])) }, [cur?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(open)) }, [open])
  const toggle = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  const row = (on: boolean) => `flex items-center gap-2.5 w-full min-h-11 lg:min-h-[36px] xl:min-h-[38px] rounded-lg text-[13.5px] xl:text-[14px] leading-tight text-left ${collapsed ? 'justify-center' : 'px-3 py-1'} ${on ? 'nav-on font-semibold' : 'text-white/90 hover:bg-white/8'}`
  const Icon = ({ i }: { i: LucideIcon }) => { const I = i; return <span className="relative shrink-0"><I className="w-[18px] h-[18px]" fill={FILLED.has(i) ? 'currentColor' : 'none'} fillOpacity={0.95} strokeWidth={FILLED.has(i) ? 1.5 : 2} /></span> }
  let lastTang: string | undefined
  return <div className="space-y-[3px]">{items.map((a) => {
    const head = !collapsed && a.tang === 'chung' && lastTang !== 'chung' ? <div key={a.id + '-h'} className="px-3 pt-3 pb-1 text-[10.5px] font-semibold tracking-wider uppercase text-white/50">Toàn công ty</div> : null
    lastTang = a.tang
    const mods = (a.modules ?? []).filter((m) => canSee(m.perm)), on = isAreaNavOn(a, path) || (a.end && matchPath(a.to, path, true))
    if (!mods.length || collapsed) return <div key={a.id}>{head}
      <NavLink viewTransition to={a.to} end={a.end} title={a.label} className={() => row(!!on)}><Icon i={a.icon} />{!collapsed && <span className="min-w-0 flex-1">{a.label}</span>}</NavLink></div>
    const isOpen = open.includes(a.id), sid = 'nav-' + a.id
    return <div key={a.id}>{head}
      <button type="button" aria-expanded={isOpen} aria-controls={sid} onClick={() => toggle(a.id)} onDoubleClick={() => nav(a.to, { viewTransition: true })} className={row(!!on && !isOpen)}>
        <Icon i={a.icon} /><span className={`min-w-0 flex-1 ${on ? 'font-semibold' : ''}`}>{a.label}</span>
        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {isOpen && <div id={sid} className="ml-[18px] pl-2 border-l border-white/15 my-0.5 space-y-[2px]">
        <NavLink viewTransition to={a.to} end className={({ isActive }) => sub(isActive)}>Tất cả mục</NavLink>
        {mods.map((m) => <NavLink viewTransition key={m.to} to={m.to} className={() => sub(matchPath(m.to, path))}><m.icon className="w-4 h-4 shrink-0 opacity-85" /><span className="min-w-0 flex-1 truncate">{m.label}</span></NavLink>)}
      </div>}
    </div>
  })}</div>
}
const sub = (on: boolean) => `flex items-center gap-2 min-h-10 lg:min-h-[32px] rounded-md px-2.5 text-[13px] leading-tight ${on ? 'bg-white/16 text-white font-semibold shadow-[inset_3px_0_0_#60a5fa]' : 'text-white/80 hover:bg-white/8'}`
