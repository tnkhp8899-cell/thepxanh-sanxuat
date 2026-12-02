// Bộ thành phần giao diện dùng chung (theo chuẩn Nuthome, giữ thương hiệu FleetPro).
import { Component, useEffect, useId, useRef, useState, type CSSProperties, type ErrorInfo, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, Check, ChevronRight, Contrast, MoonStar, RotateCw, Sun, X, type LucideIcon } from 'lucide-react'
import { buzz, isDark, setThemeSmooth, usePrefs, type Theme } from '../core/prefs'

const THEMES: [Theme, string, string, LucideIcon][] = [
  ['light', 'Sáng', 'Luôn dùng nền sáng', Sun],
  ['dark', 'Tối', 'Luôn dùng nền tối, dịu mắt ban đêm', MoonStar],
  ['auto', 'Tự động', 'Theo cài đặt của điện thoại/máy tính', Contrast],
]

/** Nút giao diện: chạm = đổi Sáng/Tối, giữ (hoặc chuột phải) = chọn Sáng/Tối/Tự động. */
export function ThemeButton({ className = '' }: { className?: string }) {
  const p = usePrefs()
  const [open, setOpen] = useState(false)
  const timer = useRef(0), longed = useRef(false), box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', h); addEventListener('keydown', k)
    return () => { document.removeEventListener('pointerdown', h); removeEventListener('keydown', k) }
  }, [open])
  const Cur = p.theme === 'auto' ? Contrast : isDark() ? MoonStar : Sun
  const clear = () => clearTimeout(timer.current)
  return (
    <div className="relative" ref={box}>
      <button type="button" data-noripple className={`icon-btn ${className}`} aria-label="Giao diện sáng/tối (giữ để chọn Tự động)" aria-haspopup="menu" aria-expanded={open}
        onPointerDown={() => { longed.current = false; timer.current = window.setTimeout(() => { longed.current = true; buzz(15); setOpen(true) }, 500) }}
        onPointerUp={clear} onPointerLeave={clear} onPointerCancel={clear}
        onContextMenu={(e) => { e.preventDefault(); setOpen(true) }}
        onClick={() => { if (longed.current) return; buzz(); setThemeSmooth(isDark() ? 'light' : 'dark') }}>
        <span key={p.theme + String(isDark())} className="theme-ic"><Cur className="w-[21px] h-[21px]" /></span>
      </button>
      {open && <div role="menu" className="glass pop absolute right-0 top-12 z-[60] w-[250px] p-1.5 rounded-2xl">
        {THEMES.map(([k, l, d, I]) => <button key={k} type="button" role="menuitemradio" aria-checked={p.theme === k} onClick={() => { setThemeSmooth(k); setOpen(false) }}
          className={`w-full min-h-12 flex items-center gap-3 px-2.5 py-2 rounded-xl text-left ${p.theme === k ? 'bg-primary/10' : ''}`}>
          <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-primary/10 text-primary shrink-0"><I className="w-5 h-5" /></span>
          <span className="flex-1 min-w-0"><b className="block text-[14px] text-ink">{l}</b><small className="block text-[12px] text-muted">{d}</small></span>
          {p.theme === k && <Check className="w-4 h-4 text-primary" />}
        </button>)}
      </div>}
    </div>
  )
}

/** Công tắc bật/tắt: phát sáng màu thương hiệu khi bật. */
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} data-noripple className={`tg${on ? ' on' : ''}`}
      onClick={(e) => { e.stopPropagation(); buzz(8); onChange(!on) }}>
      <span className="tg-knob" />
    </button>
  )
}

/** Thanh trượt có bong bóng giá trị khi kéo. */
export function Slider({ value, onChange, min = 0, max = 100, step = 1, label, suffix = '' }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; suffix?: string }) {
  const pct = ((value - min) / (max - min)) * 100
  const [drag, setDrag] = useState(false)
  const last = useRef(value)
  return (
    <label className={`slider${drag ? ' drag' : ''}`}>
      <span className="flex justify-between text-[14px] text-ink"><span>{label}</span><b className="text-primary tabular-nums">{value}{suffix}</b></span>
      <span className="slider-box" style={{ '--p': `${pct}%` } as CSSProperties}>
        <span className="sl-bubble" aria-hidden="true">{value}{suffix}</span>
        <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={`${value}${suffix}`}
          onPointerDown={() => setDrag(true)} onPointerUp={() => setDrag(false)} onPointerCancel={() => setDrag(false)} onBlur={() => setDrag(false)}
          onChange={(e) => { const v = Number(e.target.value); if (v !== last.current) buzz(4); last.current = v; onChange(v) }} />
      </span>
    </label>
  )
}

/** Thao tác không hoàn tác được: phải nhấn giữ 1 giây, có vòng tiến trình quanh nút. */
export function HoldButton({ onConfirm, label, className = '', ms = 1000, children }: { onConfirm: () => void; label: string; className?: string; ms?: number; children: ReactNode }) {
  const [p, setP] = useState(0)
  const raf = useRef(0), t0 = useRef(0), done = useRef(false)
  const stop = () => { cancelAnimationFrame(raf.current); if (!done.current) setP(0) }
  const start = () => {
    done.current = false; t0.current = performance.now(); buzz(10)
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0.current) / ms); setP(k)
      if (k >= 1) { done.current = true; buzz([20, 40, 30]); onConfirm(); setTimeout(() => { setP(0); done.current = false }, 350); return }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  return (
    <button type="button" data-noripple className={`hold-btn ${p > 0 ? 'holding' : ''} ${className}`} aria-label={`${label}. Nhấn giữ 1 giây để xác nhận`} title="Nhấn giữ 1 giây"
      style={{ '--hp': p } as CSSProperties}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); start() }} onPointerUp={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); start() } }} onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') stop() }}>
      <span className="hold-ring" aria-hidden="true" />
      <span className="relative">{children}</span>
    </button>
  )
}

/** Tấm trượt từ dưới lên (kính mờ). */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const id = useId()
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={id} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="flex items-center justify-between gap-2 mb-1"><h2 id={id} className="text-[18px] font-bold text-ink">{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng"><X className="w-5 h-5" /></button></div>
        {children}
      </div>
    </div>, document.body)
}

/** Báo lỗi rõ nguyên nhân + nút Thử lại. */
export function ErrorState({ title = 'Không tải được nội dung', cause, onRetry, compact = false }: { title?: string; cause: string; onRetry?: () => void; compact?: boolean }) {
  return (
    <div role="alert" className={`flex flex-col items-center justify-center text-center gap-2 ${compact ? 'p-4' : 'p-8'} h-full`}>
      <span className="w-12 h-12 rounded-2xl bg-[#fdeeee] text-[#d9262c] flex items-center justify-center"><AlertTriangle className="w-6 h-6" /></span>
      <b className="text-[15px] text-ink">{title}</b>
      <p className="text-[13px] text-muted max-w-[320px]">Nguyên nhân: {cause}</p>
      {onRetry && <button type="button" onClick={onRetry} className="btn-primary min-h-11 px-5 mt-1 inline-flex items-center gap-2"><RotateCw className="w-4 h-4" />Thử lại</button>}
    </div>
  )
}
export function explainError(e: unknown) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'Điện thoại đang mất kết nối mạng. Kiểm tra Wi-Fi/4G rồi thử lại.'
  const m = String((e as Error)?.message ?? e)
  if (/dynamically imported module|Failed to fetch|Load failed|NetworkError|chunk/i.test(m)) return 'Không tải được phần mềm từ máy chủ (mạng yếu hoặc vừa có bản cập nhật).'
  if (/quota|IndexedDB/i.test(m)) return 'Bộ nhớ trình duyệt đầy hoặc bị chặn (chế độ ẩn danh).'
  return m.slice(0, 140) || 'Lỗi không xác định.'
}

/** Bắt lỗi khi hiển thị (vd. tải module thất bại) và cho phép thử lại. */
export class ErrorBoundary extends Component<{ children: ReactNode; title?: string; compact?: boolean; resetKey?: string }, { err: unknown; key?: string }> {
  state = { err: null as unknown, key: this.props.resetKey }
  static getDerivedStateFromError(err: unknown) { return { err } }
  // đổi trang (vd. bị chuyển về /login) → xoá lỗi cũ
  static getDerivedStateFromProps(p: { resetKey?: string }, s: { err: unknown; key?: string }) { return p.resetKey !== s.key ? { err: null, key: p.resetKey } : null }
  componentDidCatch(err: unknown, info: ErrorInfo) { console.error(err, info.componentStack) }
  render() {
    if (!this.state.err) return this.props.children
    const isChunk = /dynamically imported module|Failed to fetch|Load failed|chunk/i.test(String((this.state.err as Error)?.message))
    return <ErrorState title={this.props.title} compact={this.props.compact} cause={explainError(this.state.err)} onRetry={() => (isChunk ? location.reload() : this.setState({ err: null }))} />
  }
}

/** Nhóm thẻ cài đặt. */
export function Group({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      {title && <h3 className="px-1 mb-1.5 text-[12.5px] font-semibold uppercase tracking-wide text-muted">{title}</h3>}
      <div className="card divide-y divide-line overflow-hidden">{children}</div>
    </section>
  )
}
/** Một dòng trong nhóm: biểu tượng màu, tiêu đề, mô tả, chấm đỏ khi có mục mới. */
export function Row({ icon: I, color, title, desc, right, onClick, dot = false, danger = false }: { icon: LucideIcon; color: string; title: ReactNode; desc?: ReactNode; right?: ReactNode; onClick?: () => void; dot?: boolean; danger?: boolean }) {
  const body = <>
    <span className="row-ic relative" style={{ background: color }}><I className="w-[18px] h-[18px] text-white" strokeWidth={2.2} />{dot && <i className="new-dot" aria-label="Có mục mới" />}</span>
    <span className="flex-1 min-w-0"><span className={`block text-[14.5px] font-medium ${danger ? 'text-[#d9262c]' : 'text-ink'}`}>{title}</span>{desc && <span className="block text-[12.5px] text-muted">{desc}</span>}</span>
    {right ?? (onClick && <ChevronRight className="w-4 h-4 text-muted shrink-0" />)}
  </>
  return onClick
    ? <button type="button" onClick={onClick} className="row w-full text-left">{body}</button>
    : <div className="row">{body}</div>
}

// ---------- Thông báo nhanh (toast) dùng chung ----------
let toastMsg: { text: string; tone: 'ok' | 'err' } | null = null
const toastSubs = new Set<() => void>()
let toastTimer = 0
export function toast(text: string, tone: 'ok' | 'err' = 'ok') {
  toastMsg = { text, tone }; toastSubs.forEach((f) => f())
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { toastMsg = null; toastSubs.forEach((f) => f()) }, tone === 'err' ? 4200 : 2600)
}
export function ToastHost() {
  const [, force] = useState(0)
  useEffect(() => { const f = () => force((n) => n + 1); toastSubs.add(f); return () => { toastSubs.delete(f) } }, [])
  if (!toastMsg) return null
  return createPortal(<div role="status" className={`pointer-events-none fixed z-[80] inset-x-0 mx-auto w-fit bottom-[calc(env(safe-area-inset-bottom)+96px)] max-w-[min(92vw,520px)] text-center text-balance px-4 py-2.5 rounded-2xl text-[14px] font-medium text-white shadow-lg toast-in ${toastMsg.tone === 'err' ? 'bg-[#b91c1c]' : 'bg-[#10223f]'}`}>{toastMsg.text}</div>, document.body)
}

/** Ảnh lưu trên máy (IndexedDB)  */
export function Photo({ id, className = '', alt = '' }: { id?: string; className?: string; alt?: string }) {
  const [u, setU] = useState<string>(), [err, setErr] = useState('')
  useEffect(() => { let on = true; setErr(''); if (id) import('../core/photos').then((m) => m.photoURL(id)).then((x) => on && setU(x)).catch((e) => on && setErr(String(e?.message ?? e))); return () => { on = false } }, [id])
  if (!id) return <div className={`photo-ph ${className}`}>Chưa có ảnh</div>
  if (err) return <div className={`photo-ph ${className}`} title={err}>Không mở được ảnh</div>
  return u ? <img src={u} alt={alt} className={`object-cover ${className}`} loading="lazy" decoding="async" /> : <div className={`photo-ph animate-pulse ${className}`} />
}
