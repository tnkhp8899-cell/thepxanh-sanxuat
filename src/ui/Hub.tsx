// Khung trang mục lớn (tầng 2): thanh mục con theo đường dẫn /owner/<mục>/<mục con>; mục đầu luôn là "Tổng quan".
// Mọi mục mới làm theo khung này để giao diện thống nhất: tab → StatRow (3–4 thẻ) → mô tả/banner → nút → bảng. Không nhãn số kiểu “01 / …”.
import { Suspense, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import type { LucideIcon } from 'lucide-react'
import { Tabs } from './ops'
import { ErrorBoundary } from './kit'
import { StatRow } from './StatRow'

export interface Section { k: string; label: string; icon?: LucideIcon; cnt?: number; hidden?: boolean; el: () => ReactNode }
export default function Hub({ base: goc, label, sections, detail }: { base: string; label: string; sections: Section[]; detail?: (id: string) => ReactNode }) {
  // Trang dùng lại dưới mục lớn khác (vd /owner/sale-don → trang đơn hàng): tab đi theo đường dẫn đang mở, thẻ số theo trang gốc.
  const path = useLocation().pathname, base = path === goc || path.startsWith(goc + '/') ? goc : path.split('/').slice(0, 3).join('/')
  const seg = (useParams()['*'] ?? '').split('/').filter(Boolean), nav = useNavigate(), [sp] = useSearchParams()
  const vis = sections.filter((s) => !s.hidden)
  const tab = sp.get('tab')
  if (!seg[0] && tab && vis.some((s) => s.k === tab)) return <Navigate to={`${base}/${tab}`} replace />
  if (seg[0] === 'chi-tiet' && seg[1] && detail) return <div className="py-2 hub-pane" key={seg[1]}><ErrorBoundary><Suspense fallback={<Loading />}>{detail(decodeURIComponent(seg[1]))}</Suspense></ErrorBoundary></div>
  const cur = vis.find((s) => s.k === seg[0]) ?? vis[0]
  return (
    <div className="py-2">
      <div className="hub-tabs"><Tabs v={cur.k} on={(k) => nav(`${base}/${k}`, { viewTransition: true })} label={label} tabs={vis.map((s) => ({ k: s.k, label: s.label, icon: s.icon, cnt: s.cnt }))} /></div>
      <div className="mt-3"><StatRow trang={goc.split('/').filter(Boolean).pop() || ''} tab={cur.k} /></div>
      <div className="hub-pane" key={cur.k}><ErrorBoundary key={cur.k}><Suspense fallback={<Loading />}>{cur.el()}</Suspense></ErrorBoundary></div>
    </div>
  )
}
const Loading = () => <div className="py-16 text-center text-muted text-sm" role="status">Đang tải…</div>
