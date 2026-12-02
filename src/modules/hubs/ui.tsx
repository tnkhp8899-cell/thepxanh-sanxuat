// Mảnh giao diện dùng chung cho trang chi tiết (tầng 2): đầu trang có nút quay lại, tab chi tiết, danh sách gọn.
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ArrowLeft, type LucideIcon } from 'lucide-react'
import { Tabs, useTab } from '../../ui/ops'

export function DetailHead({ back, backLabel, title, sub, badge, actions, color = '#1d6ff2', icon: I }: { back: string; backLabel: string; title: ReactNode; sub?: ReactNode; badge?: ReactNode; actions?: ReactNode; color?: string; icon?: LucideIcon }) {
  const nav = useNavigate()
  return (
    <div className="card p-3 lg:p-4 flex flex-wrap items-center gap-3">
      <button type="button" className="icon-btn !w-10 !h-10 shrink-0" onClick={() => nav(back, { viewTransition: true })} aria-label={`Quay lại ${backLabel}`} title={`Quay lại ${backLabel}`}><ArrowLeft className="w-5 h-5" /></button>
      {I && <span className="w-11 h-11 rounded-2xl grid place-items-center text-white shrink-0" style={{ background: color }}><I className="w-6 h-6" /></span>}
      <div className="min-w-0 flex-1"><h2 className="text-[18px] lg:text-[20px] font-bold text-ink leading-tight flex flex-wrap items-center gap-2">{title}{badge}</h2>{sub && <div className="text-[12.5px] text-muted mt-0.5">{sub}</div>}</div>
      {actions && <div className="flex flex-wrap gap-2 w-full sm:w-auto">{actions}</div>}
    </div>
  )
}
export function DetailTabs<K extends string>({ tabs, label, render }: { tabs: { k: K; label: string; cnt?: number; icon?: LucideIcon }[]; label: string; render: (k: K) => ReactNode }) {
  const [tab, setTab] = useTab<K>(tabs[0].k, tabs.map((t) => t.k))
  return <><div className="mt-3"><Tabs v={tab} on={setTab} label={label} tabs={tabs} /></div><div className="mt-3">{render(tab)}</div></>
}
export const Info = ({ rows }: { rows: [string, ReactNode][] }) => (
  <dl className="grid sm:grid-cols-2 gap-x-4 gap-y-2 text-[13.5px]">{rows.map(([k, v]) => <div key={k} className="flex gap-2 min-w-0 border-b border-line/60 pb-1.5"><dt className="text-muted w-[42%] shrink-0">{k}</dt><dd className="min-w-0 font-medium text-ink break-words">{v || '—'}</dd></div>)}</dl>
)
export const Note = ({ children }: { children: ReactNode }) => <p className="text-[12.5px] text-muted">{children}</p>
