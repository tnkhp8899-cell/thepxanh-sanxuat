// "Studio" – khung tạo/sửa & cài đặt theo kiểu cấu hình tham số: thanh bước ngang (trên) · cây nhóm thu/mở (trái)
// · nhóm trường dạng accordion gọn (giữa, 2 trường/hàng, 3–4 trường số/hàng) · xem trước trực tiếp (phải).
// Hiệu ứng: chuyển mục mượt, scroll-spy tô mục đang xem, hiện dần khi cuộn; tôn trọng prefers-reduced-motion.
// Điện thoại: thanh bước + accordion, xem trước mở thành tấm trượt dưới.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, ChevronRight, Eye, X } from 'lucide-react'

export interface StudioGroup { k: string; label: string; hint?: string; cols?: 2 | 3 | 4; body: ReactNode; hidden?: boolean }
export interface StudioStep { k: string; label: string; groups: StudioGroup[] }
interface Props { title: string; steps: StudioStep[]; preview?: ReactNode; previewTitle?: string; footer?: ReactNode; onSubmit?: () => void; onClose?: () => void; inline?: boolean; testId?: string }

const reduce = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function Studio({ title, steps: all, preview, previewTitle = 'Xem trước', footer, onSubmit, onClose, inline, testId }: Props) {
  const steps = useMemo(() => all.map((s) => ({ ...s, groups: s.groups.filter((g) => !g.hidden) })).filter((s) => s.groups.length), [all])
  const uid = useId().replace(/:/g, ''), gid = (k: string) => `st-${uid}-${k}`
  const scroller = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(steps[0]?.groups[0]?.k ?? '')
  const [shut, setShut] = useState<Record<string, boolean>>({})           // nhóm đang thu gọn (giữa)
  const [treeShut, setTreeShut] = useState<Record<string, boolean>>({})   // bước đang thu gọn (cây trái)
  const [sheet, setSheet] = useState(false)
  const [seen, setSeen] = useState<Record<string, boolean>>({})          // nhóm đã hiện (giữ qua mỗi lần render)
  const root = useRef<HTMLDivElement>(null)
  const [fill, setFill] = useState<Record<string, [number, number, number]>>({})  // nhóm → [đã nhập, tổng, bắt buộc còn thiếu]
  const keys = steps.map((s) => s.groups.map((g) => g.k).join()).join('|')
  const stepOf = (gk: string) => steps.find((s) => s.groups.some((g) => g.k === gk))?.k ?? steps[0]?.k
  const curStep = stepOf(active), curIdx = steps.findIndex((s) => s.k === curStep)

  // scroll-spy: nhóm cuối cùng có mép trên đã qua 30% vùng nhìn; khoá ngắn sau khi bấm cây/phím tắt để không bị giật ngược
  const lock = useRef(0)
  useEffect(() => {
    const sc = inline ? null : scroller.current, target: HTMLElement | Window = sc ?? window
    let raf = 0
    const calc = () => { raf = 0; if (Date.now() < lock.current) return
      const els = steps.flatMap((x) => x.groups.map((g) => document.getElementById(gid(g.k)))).filter(Boolean) as HTMLElement[]; if (!els.length) return
      const top = sc ? sc.getBoundingClientRect().top : 0, h = sc ? sc.clientHeight : innerHeight, line = top + h * 0.3
      let k = els[0].dataset.k!; for (const e of els) if (e.getBoundingClientRect().top <= line) k = e.dataset.k!
      if (sc && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2 && els[els.length - 1].getBoundingClientRect().top < top + h) k = els[els.length - 1].dataset.k!
      setActive(k) }
    const on = () => { if (!raf) raf = requestAnimationFrame(calc) }
    target.addEventListener('scroll', on, { passive: true }); return () => { target.removeEventListener('scroll', on); if (raf) cancelAnimationFrame(raf) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys, inline])
  // hiện dần khi cuộn (lưu trong state để React không xoá lớp .in khi render lại)
  useEffect(() => {
    const host = (inline ? document.getElementById(`studio-${uid}`) : scroller.current); if (!host) return
    const els = [...host.querySelectorAll<HTMLElement>('.st-group')], all = () => setSeen(Object.fromEntries(els.map((e) => [e.dataset.k!, true])))
    if (reduce() || typeof IntersectionObserver === 'undefined') { all(); return }
    const io = new IntersectionObserver((es) => { const add: Record<string, boolean> = {}; es.forEach((e) => { if (e.isIntersecting) { add[(e.target as HTMLElement).dataset.k!] = true; io.unobserve(e.target) } }); if (Object.keys(add).length) setSeen((x) => ({ ...x, ...add })) }, { root: inline ? null : scroller.current, threshold: 0 })
    els.forEach((e) => io.observe(e)); const t = setTimeout(all, 2500); return () => { io.disconnect(); clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys, inline, uid])
  // mức hoàn thiện từng nhóm (đếm ô đã nhập) + phím tắt Ctrl/⌘+Enter lưu, Alt+↑/↓ chuyển nhóm
  useEffect(() => {
    const host = root.current; if (!host) return
    const calc = () => { const out: Record<string, [number, number, number]> = {}
      host.querySelectorAll<HTMLElement>('.st-group').forEach((sec) => { let a = 0, t = 0, miss = 0
        sec.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea').forEach((el) => {
          if (el.disabled || (el as HTMLInputElement).type === 'hidden' || (el as HTMLInputElement).type === 'file' || (el as HTMLInputElement).type === 'checkbox' || (el as HTMLInputElement).type === 'radio') return
          t++; const v = el.value.trim(), ok = !!v && v !== '0'; if (ok) a++; else if (/\*/.test(el.closest('label')?.textContent ?? '')) miss++ })
        out[sec.dataset.k!] = [a, t, miss] })
      setFill((x) => JSON.stringify(x) === JSON.stringify(out) ? x : out) }
    calc(); const t = setTimeout(calc, 300)
    host.addEventListener('input', calc); host.addEventListener('change', calc)
    return () => { clearTimeout(t); host.removeEventListener('input', calc); host.removeEventListener('change', calc) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys])
  useEffect(() => {
    const host = root.current; if (!host) return
    const flat = steps.flatMap((x) => x.groups.map((g) => g.k))
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && onSubmit) { e.preventDefault(); host.closest('form')?.requestSubmit() }
      else if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); const i = flat.indexOf(active), n = flat[Math.max(0, Math.min(flat.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]; if (n) go(n) }
    }
    host.addEventListener('keydown', k); return () => host.removeEventListener('keydown', k)
  })
  useEffect(() => { if (inline || !onClose) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && (sheet ? setSheet(false) : onClose()); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [inline, onClose, sheet])

  const go = (gk: string) => { lock.current = Date.now() + 1100; setShut((x) => ({ ...x, [gk]: false })); setActive(gk); requestAnimationFrame(() => document.getElementById(gid(gk))?.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'start' })) }
  const n2 = (i: number) => String(i + 1).padStart(2, '0')
  const tot = Object.values(fill).reduce((a, x) => [a[0] + x[0], a[1] + x[1]], [0, 0]), pctDone = tot[1] ? Math.round(tot[0] / tot[1] * 100) : 0
  const stepFill = (sk: string) => steps.find((x) => x.k === sk)!.groups.reduce((a, g) => { const f = fill[g.k]; return f ? [a[0] + f[0], a[1] + f[1], a[2] + f[2]] : a }, [0, 0, 0])
  const mark = (f?: number[]) => !f || !f[1] ? null : f[2] ? <span className="st-mark miss" title="Còn ô bắt buộc">!</span> : f[0] >= f[1] ? <span className="st-mark done" aria-label="Đã đủ"><Check className="w-3 h-3" /></span> : <span className="st-mark">{f[0]}/{f[1]}</span>

  const bar = <nav className="st-steps" aria-label="Các bước">{steps.map((s, i) => <button key={s.k} type="button" aria-current={s.k === curStep ? 'step' : undefined} className={i < curIdx ? 'done' : ''} onClick={() => go(s.groups[0].k)}><span className="st-n">{n2(i)}</span>{s.label}</button>)}<span className="st-count lg:hidden">Bước {curIdx + 1}/{steps.length}</span><span className="st-pct" aria-label={`Đã nhập ${pctDone}%`}>{pctDone}%</span><span className="st-progress" aria-hidden="true"><i style={{ width: `${pctDone}%` }} /></span></nav>
  const tree = <aside className="st-tree" aria-label="Danh mục">{steps.map((s, i) => <div key={s.k}>
      <button type="button" className="st-tree-h" aria-expanded={!treeShut[s.k]} onClick={() => setTreeShut((x) => ({ ...x, [s.k]: !x[s.k] }))}>{treeShut[s.k] ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}<span className="st-n">{n2(i)}</span><span className="flex-1 text-left">{s.label}</span>{mark(stepFill(s.k))}</button>
      <div className="st-fold" data-open={!treeShut[s.k]}><div>{s.groups.map((g) => <button key={g.k} type="button" className="st-tree-i" aria-current={g.k === active ? 'true' : undefined} onClick={() => go(g.k)}><span className="flex-1 text-left">{g.label}</span>{mark(fill[g.k])}</button>)}</div></div></div>)}</aside>
  const body = <div className="st-body">{steps.map((s, i) => <div key={s.k} className="st-stepblock">
      <div className="st-eyebrow">{n2(i)} / {s.label}</div>
      {s.groups.map((g) => <section key={g.k} id={gid(g.k)} data-k={g.k} className={`st-group st-reveal ${seen[g.k] ? 'in' : ''} ${g.k === active ? 'is-active' : ''}`}>
        <button type="button" className="st-group-h" aria-expanded={!shut[g.k]} onClick={() => setShut((x) => ({ ...x, [g.k]: !x[g.k] }))}><span>{g.label}{g.hint && <small>{g.hint}</small>}</span><ChevronDown className="w-4 h-4 st-chev" /></button>
        <div className="st-fold" data-open={!shut[g.k]}><div><div className={`st-grid st-cols-${g.cols ?? 2}`}>{g.body}</div></div></div>
      </section>)}</div>)}</div>
  const prev = preview && <aside className="st-preview" aria-label={previewTitle}><div className="st-eyebrow">{previewTitle}</div><div className="st-prev-card st-reveal in">{preview}</div></aside>
  const foot = (footer || preview) && <div className="st-foot">{preview && <button type="button" className="btn-ghost btn-md st-mprev" onClick={() => setSheet(true)}><Eye className="w-4 h-4" />Xem trước</button>}{footer}</div>
  const mobileSheet = sheet && preview && <div className="st-msheet-wrap lg:hidden" onClick={() => setSheet(false)}><div className="st-msheet" role="dialog" aria-label={previewTitle} onClick={(e) => e.stopPropagation()}><div className="sheet-grip" /><div className="flex items-center justify-between mb-2"><b className="text-ink">{previewTitle}</b><button type="button" className="icon-btn" aria-label="Đóng xem trước" onClick={() => setSheet(false)}><X className="w-5 h-5" /></button></div>{preview}</div></div>

  const grid = <div className="st-main" ref={root}>{tree}<div className="st-center" ref={scroller}>{body}</div>{prev}</div>
  const Wrap = (c: ReactNode) => onSubmit ? <form className="st-form" autoComplete="off" onSubmit={(e) => { e.preventDefault(); onSubmit() }}>{c}</form> : <div className="st-form">{c}</div>
  if (inline) return <div id={`studio-${uid}`} className="studio studio-inline" data-testid={testId}>{Wrap(<>{bar}{grid}{foot}</>)}{mobileSheet}</div>
  return createPortal(
    <div className="sheet-wrap studio-wrap" onClick={onClose}>
      <div className="sheet studio" role="dialog" aria-modal="true" aria-label={title} data-testid={testId} onClick={(e) => e.stopPropagation()}>
        {Wrap(<><div className="st-head"><h2 className="text-[18px] font-bold text-ink truncate">{title}</h2>{onClose && <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng"><X className="w-5 h-5" /></button>}</div>{bar}{grid}{foot}</>)}
        {mobileSheet}
      </div>
    </div>, document.body)
}

/** Nhãn hạn (đăng kiểm, bảo hiểm, bằng lái): xanh còn lâu · vàng ≤30 ngày · đỏ quá hạn. */
export function DueBadge({ label, date }: { label: string; date?: string }) {
  if (!date) return <span className="pill pill-mute">{label}: chưa nhập</span>
  const d = Math.round((new Date(date).getTime() - Date.now()) / 864e5)
  return <span className={`pill ${d < 0 ? 'pill-bad' : d <= 30 ? 'pill-warn' : 'pill-ok'}`}>{label} {date.split('-').reverse().join('/')}{d < 0 ? ` · quá ${-d} ngày` : d <= 30 ? ` · còn ${d} ngày` : ''}</span>
}
export const PrevRow = ({ l, v, tone }: { l: string; v: ReactNode; tone?: 'ok' | 'warn' | 'bad' }) => <div className="st-prow"><span>{l}</span><b className={tone ? `tone-${tone}` : ''}>{v}</b></div>
