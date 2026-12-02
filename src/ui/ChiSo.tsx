// Thẻ chỉ số thật (GET /api/sx/chi-so?nhom=…): xanh / vàng / đỏ, bấm đi thẳng tới trang chi tiết. Dùng cho Tổng quan + trang chủ mọi nhóm.
import { useNavigate } from 'react-router'
import { AlertTriangle, ChevronRight } from 'lucide-react'
import { useSx } from '../modules/_shared/crud'
import { ErrorState } from './kit'

export type The = { k: string; nhan: string; so: string | number; phu?: string; mau: 'xanh' | 'vang' | 'do' | 'xam'; canh?: string; to?: string }
const MAU: Record<The['mau'], [string, string]> = { xanh: ['#16a34a', 'Ổn'], vang: ['#d97706', 'Cần chú ý'], do: ['#dc2626', 'Cần xử lý'], xam: ['#94a3b8', 'Chưa có số liệu'] }

export function ChiSoGrid({ nhom }: { nhom: string }) {
  const nav = useNavigate(), { items, loading, err, reload } = useSx<The & { id: string }>('chi-so?nhom=' + nhom)
  if (err) return <ErrorState compact cause={err} onRetry={reload} />
  const canh = items.filter((t) => t.canh)
  return <section aria-label="Tổng quan số liệu" className="mb-4">
    {loading && !items.length && <p className="text-[12.5px] text-muted" role="status">Đang tải số liệu…</p>}
    {!loading && !items.length && <p className="text-[13px] text-muted">Chưa có chỉ số nào bạn được xem ở nhóm này.</p>}
    <div data-testid="stat-row" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
      {items.map((t) => { const [c, lbl] = MAU[t.mau] ?? MAU.xam; return (
        <button key={t.k} type="button" disabled={!t.to} onClick={() => t.to && nav(t.to, { viewTransition: true })}
          className="card text-left p-3 min-h-[96px] flex flex-col gap-1 hover:shadow-md active:scale-[0.99] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          style={{ borderLeft: `5px solid ${c}` }} aria-label={`${t.nhan}: ${t.so}. ${lbl}`}>
          <span className="flex items-center gap-1.5 text-[12.5px] text-muted leading-tight"><i className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c }} aria-hidden />{t.nhan}</span>
          <span className="text-[20px] sm:text-[22px] font-bold text-ink leading-tight tabular-nums">{t.so}</span>
          {t.phu && <span className="text-[12px] text-muted leading-snug">{t.phu}</span>}
        </button>) })}
    </div>
    {canh.length > 0 && <div className="card mt-3 p-3"><h3 className="flex items-center gap-1.5 font-semibold text-[14px] mb-1.5"><AlertTriangle className="w-4 h-4 text-[var(--warn)]" />Cần xử lý</h3>
      <ul className="space-y-1">{canh.map((t) => <li key={t.k}><button type="button" className="w-full flex items-center gap-2 min-h-10 text-left text-[13.5px] hover:text-primary" onClick={() => t.to && nav(t.to)}><i className="w-2 h-2 rounded-full shrink-0" style={{ background: (MAU[t.mau] ?? MAU.xam)[0] }} />{t.nhan}: {t.canh}<ChevronRight className="w-4 h-4 ml-auto opacity-60" /></button></li>)}</ul></div>}
  </section>
}
