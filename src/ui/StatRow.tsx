// Hàng thống kê đầu trang (quy tắc giao diện mục 1–2): 3–4 thẻ số thật ngay dưới tab, trước mô tả / banner / nút thao tác.
// Số liệu: GET /api/sx/trang-so?trang=<khoá> (server/trang-so.js), tự lọc theo công ty + hạng mục + quyền.
import { useNavigate } from 'react-router'
import { Banknote, Boxes, CircleAlert, CircleCheck, Hash, Users, Wallet, type LucideIcon } from 'lucide-react'
import { useSx } from '../modules/_shared/crud'

export type StatCard = { k: string; nhan: string; so: string | number; phu?: string; icon?: string; mau?: 'xanh' | 'vang' | 'do' | 'xam'; to?: string }
const ICON: Record<string, [LucideIcon, string]> = {
  xanh: [Banknote, '#16a34a'], lam: [Hash, '#2563eb'], cam: [Wallet, '#ea580c'], do: [CircleAlert, '#dc2626'], xam: [Boxes, '#64748b'], nguoi: [Users, '#2563eb'], ok: [CircleCheck, '#16a34a'],
}
const VIEN: Record<string, string> = { do: '#dc2626', vang: '#d97706' }

export function StatRow({ trang, tab }: { trang: string; tab?: string }) {
  const { items, loading } = useSx<StatCard & { id: string }>('trang-so?trang=' + encodeURIComponent(trang) + (tab ? '&tab=' + encodeURIComponent(tab) : ''))
  if (!loading && !items.length) return null
  const n = Math.max(3, Math.min(4, items.length || 3))
  return <section data-testid="stat-row" aria-label="Thống kê" aria-busy={loading} className={`grid grid-cols-1 sm:grid-cols-2 ${n === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-2.5 mb-3`}>
    {(items.length ? items : [0, 1, 2].map((i) => ({ k: 'x' + i, nhan: 'Đang tải…', so: '—' } as StatCard))).map((t) => <Card key={t.k} t={t} />)}
  </section>
}
function Card({ t }: { t: StatCard }) {
  const nav = useNavigate(), [I, c] = ICON[t.icon || 'lam'] ?? ICON.lam, vien = t.mau ? VIEN[t.mau] : undefined
  const body = <>
    <span className="w-10 h-10 rounded-xl grid place-items-center shrink-0" style={{ background: c + '1a', color: c }} aria-hidden><I className="w-5 h-5" /></span>
    <span className="min-w-0 flex-1">
      <span className="block text-[12.5px] text-muted leading-tight">{t.nhan}</span>
      <span className="block text-[20px] font-bold text-ink leading-tight tabular-nums mt-0.5 break-words">{t.so}</span>
      {t.phu && <span className="block text-[12px] text-muted leading-snug mt-0.5">{t.phu}</span>}
    </span></>
  const cls = 'card flex items-start gap-3 p-3 min-h-[84px] text-left'
  const st = vien ? { borderLeft: `5px solid ${vien}` } : undefined
  return t.to
    ? <button type="button" data-tone={t.mau} className={cls + ' hover:shadow-md active:scale-[0.99] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'} style={st} onClick={() => nav(t.to!, { viewTransition: true })}>{body}</button>
    : <div data-tone={t.mau} className={cls} style={st}>{body}</div>
}
