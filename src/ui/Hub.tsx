// Khung trang mục lớn (tầng 2): thanh mục con theo đường dẫn /owner/<mục>/<mục con>; mục đầu luôn là "Tổng quan".
// Mọi mục mới làm theo khung này để giao diện thống nhất.
import { Suspense, type ReactNode } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { legacyTo } from '../apps/owner/legacy'
import type { LucideIcon } from 'lucide-react'
import { Tabs } from './ops'
import { ErrorBoundary } from './kit'

export interface Section { k: string; label: string; icon?: LucideIcon; cnt?: number; hidden?: boolean; el: () => ReactNode }
export default function Hub({ base, label, sections, detail }: { base: string; label: string; sections: Section[]; detail?: (id: string) => ReactNode }) {
  const seg = (useParams()['*'] ?? '').split('/').filter(Boolean), nav = useNavigate(), [sp] = useSearchParams()
  const vis = sections.filter((s) => !s.hidden)
  // Liên kết cũ dạng /owner/xe?tab=dau → mục con mới
  const old = !seg[0] && sp.get('tab') ? legacyTo(`${base}?tab=${sp.get('tab')}`) : null
  if (old && old !== `${base}?tab=${sp.get('tab')}`) return <Navigate to={old} replace />
  if (seg[0] === 'chi-tiet' && seg[1] && detail) return <div className="py-2 hub-pane" key={seg[1]}><ErrorBoundary><Suspense fallback={<Loading />}>{detail(decodeURIComponent(seg[1]))}</Suspense></ErrorBoundary></div>
  const cur = vis.find((s) => s.k === seg[0]) ?? vis[0]
  return (
    <div className="py-2">
      <div className="hub-tabs"><Tabs v={cur.k} on={(k) => nav(`${base}/${k}`, { viewTransition: true })} label={label} tabs={vis.map((s) => ({ k: s.k, label: s.label, icon: s.icon, cnt: s.cnt }))} /></div>
      <div className="eyebrow hub-eyebrow">{String(vis.indexOf(cur) + 1).padStart(2, '0')} / {cur.label}</div>
      <div className="mt-2 hub-pane" key={cur.k}><ErrorBoundary key={cur.k}><Suspense fallback={<Loading />}>{cur.el()}</Suspense></ErrorBoundary></div>
    </div>
  )
}
const Loading = () => <div className="py-16 text-center text-muted text-sm" role="status">Đang tải…</div>
