// Hàng thống kê đầu trang (quy tắc giao diện mục 1–2): 3–4 thẻ số thật ngay dưới tab, trước mô tả / banner / nút thao tác.
// Số liệu: GET /api/sx/trang-so?trang=<khoá> (server/trang-so.js), tự lọc theo công ty + hạng mục + quyền.
import { useNavigate } from 'react-router'
import { Banknote, Boxes, CircleAlert, CircleCheck, Hash, Users, Wallet, type LucideIcon } from 'lucide-react'
import { useSx } from '../modules/_shared/crud'
import { chiaThe } from './ChiSo'

export type StatCard = { k: string; nhan: string; so: string | number; phu?: string; icon?: string; mau?: 'xanh' | 'vang' | 'do' | 'xam'; to?: string }
const ICON: Record<string, [LucideIcon, string]> = {
  xanh: [Banknote, '#16a34a'], lam: [Hash, '#2563eb'], cam: [Wallet, '#ea580c'], do: [CircleAlert, '#dc2626'], xam: [Boxes, '#64748b'], nguoi: [Users, '#2563eb'], ok: [CircleCheck, '#16a34a'],
}
const VIEN: Record<string, string> = { do: '#dc2626', vang: '#d97706' }

export function StatRow({ trang, tab }: { trang: string; tab?: string }) {
  const { items, loading } = useSx<StatCard & { id: string }>('trang-so?trang=' + encodeURIComponent(trang) + (tab ? '&tab=' + encodeURIComponent(tab) : ''))
  if (!loading && !items.length) return null
  const ds = chiaThe(items)[0], n = Math.max(3, Math.min(4, ds.length || 3))   // tối đa 4 thẻ (ưu tiên đỏ/vàng)
  return <section data-testid="stat-row" aria-label="Thống kê" aria-busy={loading} className={`grid grid-cols-2 ${n === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-2 mb-2`}>
    {(ds.length ? ds : [0, 1, 2].map((i) => ({ k: 'x' + i, nhan: 'Đang tải…', so: '—' } as StatCard))).map((t) => <Card key={t.k} t={t} />)}
  </section>
}
function Card({ t }: { t: StatCard }) {
  const nav = useNavigate(), [I, c] = ICON[t.icon || 'lam'] ?? ICON.lam, vien = t.mau ? VIEN[t.mau] : undefined
  const body = <>
    <span className="w-7 h-7 rounded-lg hidden sm:grid place-items-center shrink-0" style={{ background: c + '1a', color: c }} aria-hidden><I className="w-4 h-4" /></span>
    <span className="min-w-0 flex-1">
      <span className="block text-[12px] text-muted leading-tight truncate">{t.nhan}</span>
      <span className="block text-[17px] sm:text-[18px] font-bold text-ink leading-tight tabular-nums truncate">{t.so}</span>
      {t.phu && <span className="block text-[11.5px] text-muted leading-snug truncate" title={t.phu}>{t.phu}</span>}
    </span></>
  const cls = 'card flex items-start gap-2 px-2.5 py-2 min-w-0 text-left'
  const st = vien ? { borderLeft: `3px solid ${vien}` } : undefined
  return t.to
    ? <button type="button" data-tone={t.mau} className={cls + ' hover:shadow-md active:scale-[0.99] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'} style={st} onClick={() => nav(t.to!, { viewTransition: true })}>{body}</button>
    : <div data-tone={t.mau} className={cls} style={st}>{body}</div>
}
