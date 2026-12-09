// Menu bên dạng accordion MỘT NHÓM: bấm mục lớn → xổ ô con, các nhóm khác tự thu gọn; bấm lại → thu gọn.
// Nhớ nhóm đang mở (localStorage), tự mở nhóm chứa trang hiện tại, tô sáng mục/ô đang mở. Thu hẹp (60px): bấm biểu tượng → về trang lưới của mục lớn.
import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { ChevronDown, House, type LucideIcon } from 'lucide-react'
import { areaOfPath, isAreaNavOn, matchPath, type Area, type AreaModule } from '../../areas'
import { sk } from '../../project'

const FILLED = new Set<LucideIcon>([House])
const KEY = sk('nav-open')
const read = (): string | null => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return typeof v === 'string' ? v : Array.isArray(v) ? (v[v.length - 1] ?? null) : null } catch { return null } }

export default function SideNav({ items, path, collapsed, canSee }: { items: Area[]; path: string; collapsed: boolean; canSee: (m: AreaModule) => boolean }) {
  const nav = useNavigate(), cur = areaOfPath(path)
  const [open, setOpen] = useState<string | null>(read)
  // Tự mở nhóm chứa trang hiện tại (đóng nhóm khác — chỉ 1 nhóm mở một lúc)
  useEffect(() => { if (cur?.modules?.length) setOpen(cur.id) }, [cur?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(open)) }, [open])
  const toggle = (id: string) => setOpen((o) => (o === id ? null : id))
  const row = (on: boolean) => `nav-row flex items-center gap-2.5 w-full min-h-11 lg:min-h-[36px] xl:min-h-[38px] rounded-lg text-[13.5px] xl:text-[14px] leading-tight text-left ${collapsed ? 'justify-center' : 'px-3 py-1'} ${on ? 'nav-row-on' : 'font-medium'}`
  const Icon = ({ i }: { i: LucideIcon }) => { const I = i; return <span className="relative shrink-0 nav-ico"><I className="w-[18px] h-[18px]" fill={FILLED.has(i) ? 'currentColor' : 'none'} fillOpacity={0.95} strokeWidth={FILLED.has(i) ? 1.5 : 2} /></span> }
  return <div className="space-y-[3px]">{items.map((a, i) => {
    // vạch ngăn giữa 7 nhóm theo file Excel và các mục chung còn lại
    const head = !collapsed && i > 0 && !a.mau && items[i - 1].mau ? <div className="mx-3 my-2 border-t border-line" role="separator" /> : null
    const mods = (a.modules ?? []).filter((m) => canSee(m)), on = isAreaNavOn(a, path) || (a.end && matchPath(a.to, path, true))
    if (!mods.length || collapsed) return <div key={a.id} style={{ ['--c' as string]: a.mau ?? '#1D4ED8' }}>{head}
      <NavLink viewTransition to={a.to} end={a.end} title={a.label} className={() => row(!!on)}><Icon i={a.icon} />{!collapsed && <span className="min-w-0 flex-1">{a.label}</span>}</NavLink></div>
    const isOpen = open === a.id, sid = 'nav-' + a.id
    return <div key={a.id} style={{ ['--c' as string]: a.mau ?? '#1D4ED8' }}>{head}
      <button type="button" aria-expanded={isOpen} aria-controls={sid} onClick={() => toggle(a.id)} onDoubleClick={() => nav(a.to, { viewTransition: true })} className={row(!!on && !isOpen)}>
        <Icon i={a.icon} /><span className={`min-w-0 flex-1 ${on ? 'font-semibold' : ''}`}>{a.label}</span>
        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {isOpen && <div id={sid} className="ml-[18px] pl-2 border-l border-line my-0.5 space-y-[2px]">
        <NavLink viewTransition to={a.to} end className={({ isActive }) => sub(isActive)}>Tổng quan nhóm</NavLink>
        {mods.map((m) => <NavLink viewTransition key={m.to} to={m.to} className={() => sub(matchPath(m.to, path))}><m.icon className="w-4 h-4 shrink-0 nav-ico" /><span className="min-w-0 flex-1 truncate">{m.label}</span></NavLink>)}
      </div>}
    </div>
  })}</div>
}
const sub = (on: boolean) => `flex items-center gap-2 min-h-10 lg:min-h-[32px] rounded-md px-2.5 text-[13px] leading-tight ${on ? 'nav-sub-on' : 'nav-sub'}`
