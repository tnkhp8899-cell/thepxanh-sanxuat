// Thẻ chỉ số thật (GET /api/sx/chi-so?nhom=…): xanh / vàng / đỏ, bấm đi thẳng tới trang chi tiết. Dùng cho Tổng quan + trang chủ mọi nhóm.
// GỌN (3/12): tối đa 4 thẻ chính — thẻ đỏ rồi vàng luôn lên đầu (anh Phong 04:11), sau đó theo thứ tự máy chủ; còn lại + "Cần xử lý" gom vào nút Xem thêm.
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react'
import { useSx } from '../modules/_shared/crud'
import { ErrorState } from './kit'

export type The = { k: string; nhan: string; so: string | number; phu?: string; mau: 'xanh' | 'vang' | 'do' | 'xam'; canh?: string; to?: string }
const MAU: Record<The['mau'], [string, string]> = { xanh: ['#16a34a', 'Ổn'], vang: ['#d97706', 'Cần chú ý'], do: ['#dc2626', 'Cần xử lý'], xam: ['#94a3b8', 'Chưa có số liệu'] }
export const CHINH = 4
const UU: Record<string, number> = { do: 0, vang: 1 }
/** Đỏ → vàng → còn lại (giữ thứ tự máy chủ trong cùng mức); 4 thẻ đầu là thẻ chính, phần còn lại gom vào "Xem thêm". */
export function chiaThe<T extends { mau?: string }>(items: T[], n = CHINH): [T[], T[]] {
  const xep = items.map((t, i) => [t, i] as const).sort((a, b) => (UU[a[0].mau ?? ''] ?? 2) - (UU[b[0].mau ?? ''] ?? 2) || a[1] - b[1]).map((x) => x[0])
  return [xep.slice(0, n), xep.slice(n)]
}

export function ChiSoGrid({ nhom }: { nhom: string }) {
  const nav = useNavigate(), { items, loading, err, reload } = useSx<The & { id: string }>('chi-so?nhom=' + nhom), [mo, setMo] = useState(false)
  if (err) return <ErrorState compact cause={err} onRetry={reload} />
  const canh = items.filter((t) => t.canh), [chinh, phu] = chiaThe(items)
  const Card = ({ t }: { t: The }) => { const [c, lbl] = MAU[t.mau] ?? MAU.xam; return (
    <button type="button" disabled={!t.to} onClick={() => t.to && nav(t.to, { viewTransition: true })}
      className="card text-left px-2.5 py-2 flex flex-col gap-0.5 min-w-0 hover:shadow-md transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      style={{ borderLeft: `3px solid ${c}` }} aria-label={`${t.nhan}: ${t.so}. ${lbl}`}>
      <span className="flex items-center gap-1.5 text-[12px] text-muted leading-tight truncate"><i className="w-2 h-2 rounded-full shrink-0" style={{ background: c }} aria-hidden />{t.nhan}</span>
      <span className="text-[17px] sm:text-[19px] font-bold text-ink leading-tight tabular-nums truncate">{t.so}</span>
      {t.phu && <span className="text-[11.5px] text-muted leading-snug truncate" title={t.phu}>{t.phu}</span>}
    </button>) }
  return <section aria-label="Tổng quan số liệu" className="mb-3">
    {loading && !items.length && <p className="text-[12px] text-muted" role="status">Đang tải số liệu…</p>}
    {!loading && !items.length && <p className="text-[12.5px] text-muted">Chưa có chỉ số nào bạn được xem ở nhóm này.</p>}
    <div data-testid="stat-row" className="grid grid-cols-2 xl:grid-cols-4 gap-2">{chinh.map((t) => <Card key={t.k} t={t} />)}</div>
    {(phu.length > 0 || canh.length > 0) && <button type="button" className={`btn-ghost btn-sm mt-2 ${!mo && phu.some((t) => t.mau === 'do') ? '!text-[var(--bad)] !border-[var(--bad)]' : ''}`} aria-expanded={mo} onClick={() => setMo(!mo)}>
      <ChevronDown className={`transition ${mo ? 'rotate-180' : ''}`} />{mo ? 'Thu gọn' : `Xem thêm${phu.length ? ` ${phu.length} chỉ số` : ''}${canh.length ? ` · ${canh.length} việc cần xử lý` : ''}`}</button>}
    {mo && <>
      {phu.length > 0 && <div className="grid grid-cols-2 xl:grid-cols-4 gap-2 mt-2">{phu.map((t) => <Card key={t.k} t={t} />)}</div>}
      {canh.length > 0 && <div className="card mt-2 px-2.5 py-2"><h3 className="flex items-center gap-1.5 font-semibold text-[13px] mb-1"><AlertTriangle className="w-4 h-4 text-[var(--warn)]" />Cần xử lý</h3>
        <ul>{canh.map((t) => <li key={t.k}><button type="button" className="w-full flex items-center gap-2 min-h-8 text-left text-[12.5px] hover:text-primary" onClick={() => t.to && nav(t.to)}><i className="w-2 h-2 rounded-full shrink-0" style={{ background: (MAU[t.mau] ?? MAU.xam)[0] }} /><span className="truncate">{t.nhan}: {t.canh}</span><ChevronRight className="w-4 h-4 ml-auto opacity-60 shrink-0" /></button></li>)}</ul></div>}
    </>}
  </section>
}
