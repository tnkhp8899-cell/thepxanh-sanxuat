import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { Sparkles, Send, X, Volume2, VolumeX, Square, Mic } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import { DRIVER_CHIPS, DTOOLS, driverAnswer, driverRoute, type DTool } from './driverTools'
import { fetchLive } from '../gps/live'
import { refreshGpsKm } from '../gps/odo'
import { call } from '../../core/api'
import { ask, type Answer } from './qa'
import { runTool, CHIPS, TOOL_PERM, type Card } from './tools'
import { localRoute, serverRoute, multiRoute, followRoute, type Route } from './router'
import { can } from '../../core/perm'
import { BRAND } from '../../config'
const AiCard = lazy(() => import('./AiCard'))
const SUGGESTIONS = CHIPS.map((c) => c.q)
import { speak, stop, useSpeech, unlock } from '../../core/speech'
import { listen, voiceMode, type Listen } from '../../core/voice'

type Msg = { q: string; a: Answer; id: string; card?: Card }
/** Gợi ý theo trang đang mở (ngữ cảnh). */
const CTX: [RegExp, string, string[]][] = [
  [/\/owner\/xe/, 'Xe, dầu & nhắc hạn', ['Xe tốn dầu nhất so với định mức', 'Giấy tờ sắp hết hạn', 'Chi phí tháng này theo loại']],
  [/\/owner\/nhan-su/, 'Lái xe: công, lương, giờ lái', ['Điểm lái an toàn tháng này', 'Vi phạm giờ lái 7 ngày qua', 'Lái xe chạy nhiều nhất']],
  [/\/owner\/chuyen/, 'Điều xe & chuyến', ['Chuyến tháng này, đúng giờ bao nhiêu', 'Lái xe chạy nhiều nhất', 'Doanh thu 6 tháng gần đây']],
  [/\/owner\/(so-quy|cong-no)/, 'Thu chi & công nợ', ['Công nợ khách hàng', 'Chi phí tháng này theo loại', 'Lãi lỗ tháng này']],
  [/\/owner\/bao-cao/, 'Kết quả kinh doanh', ['Lãi lỗ tháng này', 'Xe lãi/lỗ nhiều nhất', 'Doanh thu 6 tháng gần đây']],
  [/\/owner\/(ban-do|canh-bao)/, 'Bản đồ & cảnh báo', ['Bao nhiêu xe đang chạy', 'Giấy tờ sắp hết hạn', 'Chi phí bất thường']],
  [/\/owner\/tai-san/, 'Tài sản giao lái xe', ['Chi phí tháng này theo loại', 'Lãi lỗ tháng này', 'Giấy tờ sắp hết hạn']],
  [/\/owner\/?$/, 'Tổng quan', ['Lãi lỗ tháng này', 'Chuyến tháng này, đúng giờ bao nhiêu', 'Giấy tờ sắp hết hạn']],
]
export function pageCtx(path: string) { const c = CTX.find(([re]) => re.test(path)); return c ? { label: c[1], sugg: c[2] } : { label: '', sugg: SUGGESTIONS.slice(0, 3) } }

type VS = 'idle' | 'listening' | 'thinking' | 'speaking'
const VS_LABEL: Record<VS, string> = { idle: 'Bấm để nói', listening: 'Đang nghe…', thinking: 'Đang nghĩ…', speaking: 'Đang trả lời…' }
/** Quả cầu giọng nói: sóng âm khi nghe, vòng xoay khi nghĩ, nhịp sóng khi đọc. */
function VoiceOrb({ vs, level, onClick, big }: { vs: VS; level: number; onClick: () => void; big?: boolean }) {
  const bars = [0.55, 0.85, 1, 0.85, 0.55]
  return (
    <button type="button" onClick={onClick} data-vs={vs} aria-label={vs === 'idle' ? 'Bấm để nói câu hỏi' : vs === 'listening' ? 'Đang nghe – bấm để dừng' : vs === 'thinking' ? 'Đang nghĩ – bấm để huỷ' : 'Đang trả lời – bấm để ngắt và hỏi tiếp'}
      className={`vo-orb relative shrink-0 rounded-full grid place-items-center text-white ${big ? 'w-[92px] h-[92px]' : 'w-[72px] h-[72px]'}`}>
      <span className="vo-ring" aria-hidden /><span className="vo-ring vo-ring2" aria-hidden />
      {vs === 'idle' && <Mic className={big ? 'w-9 h-9' : 'w-7 h-7'} />}
      {vs === 'thinking' && <span className="vo-spin" aria-hidden />}
      {(vs === 'listening' || vs === 'speaking') && <span className="flex items-center gap-[4px] h-9" aria-hidden>{bars.map((k, i) => <span key={i} className="vo-bar" style={vs === 'listening' ? { height: `${Math.max(16, Math.min(100, (0.18 + level * k) * 100))}%` } : { animationDelay: `${i * 0.12}s` }} />)}</span>}
    </button>
  )
}

export function AssistantChat({ compact = false, ctx, voice = false, cfgOpen, onCfg }: { compact?: boolean; ctx?: { label: string; sugg: string[] }; voice?: boolean; cfgOpen?: boolean; onCfg?: (b: boolean) => void }) {
  const { s, user } = useOwnerCtx(), sp = useSpeech(), isDrv = user.role === 'driver'
  const [msgs, setMsgs] = useState<Msg[]>([]), [q, setQ] = useState(''), [cfgIn, setCfgIn] = useState(false)
  void cfgOpen; void cfgIn; void onCfg; void setCfgIn
  const [vs, setVs] = useState<VS>('idle'), [level, setLevel] = useState(0), [partial, setPartial] = useState(''), [err, setErr] = useState('')
  const end = useRef<HTMLDivElement>(null), ctl = useRef<Listen | null>(null), speakId = useRef<string | null>(null), think = useRef(0)
  const mode = voice ? voiceMode() : 'none'
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [msgs, partial])
  useEffect(() => () => { stop(); ctl.current?.cancel(); clearTimeout(think.current) }, [])
  // Đọc xong → về trạng thái chờ
  useEffect(() => { if (vs === 'speaking' && !(sp.state.on && sp.state.id === speakId.current)) setVs('idle') }, [sp.state, vs])
  const seq = useRef(0)
  const lastR = useRef<Route | null>(null)
  const say1 = (id: string, text: string) => { if (sp.auto && sp.supported) { speakId.current = id; speak(text, id); setVs('speaking') } else setVs('idle') }
  const answer = async (text: string) => {
    const my = ++seq.current; setQ('')
    if (isDrv) { // App lái xe: chỉ dữ liệu của chính mình. Không hiểu câu → máy chủ chỉ PHÂN LOẠI câu hỏi (không gửi dữ liệu), trả lời vẫn tính trên máy.
      let t: DTool | null = driverRoute(text)
      if (!t && navigator.onLine) { setPartial(text); setVs('thinking'); try { const r = await call<{ tool?: string }>('POST', '/ai', { q: text.slice(0, 300) }, { timeout: 9000 }); if (r.tool && DTOOLS.includes(r.tool as DTool)) t = r.tool as DTool } catch { /* không mạng */ } setPartial('') }
      if (t === 'baoduong') await refreshGpsKm()
      if (my !== seq.current) return
      const card = driverAnswer(s, user, text, t), id = 'm' + Date.now(), a: Answer = { text: card.say, intent: 'driver' } as Answer
      setMsgs((m) => [...m, { q: text, a, id, card }]); say1(id, a.text); return
    }
    let rs: Route[] | null = multiRoute(text), r: Route | null = rs ? null : localRoute(text) ?? followRoute(text, lastR.current)
    if (!rs && !r && navigator.onLine) { setPartial(text); setVs('thinking'); r = await serverRoute(text); setPartial('') }
    if (!rs && r) rs = [r]
    if (rs?.some((x) => x.tool === 'where')) { setVs('thinking'); await fetchLive() }
    if (rs?.some((x) => x.tool === 'maint' || x.tool === 'brief')) await refreshGpsKm()
    if (my !== seq.current) return
    if (rs?.length) lastR.current = rs[rs.length - 1]
    const cards = (rs ?? []).map((x) => runTool(s, user, x.tool, x.period, { plate: x.plate, day: x.day })), base = 'm' + Date.now()
    if (!cards.length) { const a = ask(s, text); setMsgs((m) => [...m, { q: text, a, id: base }]); say1(base, a.text); return }
    setMsgs((m) => [...m, ...cards.map((card, i) => ({ q: i ? '' : text, a: { text: card.say, intent: card.tool } as Answer, id: base + '-' + i, card }))])
    say1(base + '-0', cards.map((c) => c.say).join(' '))
  }

  const send = (text: string) => { if (!text.trim()) return; unlock(); ctl.current?.cancel(); stop(); setErr(''); void answer(text) }
  const startListen = () => {
    setErr(''); setPartial(''); setLevel(0); setVs('listening')
    ctl.current = listen({
      onLevel: setLevel, onPartial: setPartial, onProcessing: () => setVs('thinking'),
      onDone: (t) => { ctl.current = null; setPartial(t); setVs('thinking'); think.current = window.setTimeout(() => { setPartial(''); void answer(t) }, 300) },
      onError: (m) => { ctl.current = null; setVs('idle'); setPartial(''); setErr(m) },
    }, mode)
  }
  const orbTap = () => {
    unlock() // iPhone: mở khoá tiếng trong lần chạm
    if (vs === 'idle') return startListen()
    if (vs === 'listening') return ctl.current?.stop()
    if (vs === 'thinking') { seq.current++; ctl.current?.cancel(); ctl.current = null; clearTimeout(think.current); setPartial(''); return setVs('idle') }
    stop(); startListen() // đang đọc → ngắt và nghe câu mới
  }
  const okQ = new Set(CHIPS.filter((c) => can(s.tenant, user, TOOL_PERM[c.tool])).map((c) => c.q))
  const sugg = isDrv ? DRIVER_CHIPS.map((c) => c.q).slice(0, compact ? 6 : 8) : [...new Set([...(ctx?.sugg ?? []), ...SUGGESTIONS])].filter((x) => okQ.has(x) || !SUGGESTIONS.includes(x)).slice(0, compact ? 6 : 8)
  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 overflow-auto scroll-thin px-3 py-2 space-y-3">
        {msgs.length === 0 && <div className="text-[13px] text-muted">{ctx?.label ? <>Đang xem <b className="text-ink">{ctx.label}</b>. </> : null}{voice && mode !== 'none' ? 'Bấm micro rồi hỏi bằng giọng nói, hoặc chọn câu gợi ý:' : (isDrv ? 'Hỏi nhanh về xe, chuyến, chi phí, ứng tiền, lương của bạn. Ví dụ:' : 'Hỏi nhanh bằng tiếng Việt về dữ liệu công ty. Ví dụ:')}</div>}
        {msgs.length === 0 && <div className="flex flex-wrap gap-1.5">{sugg.map((x) => <button key={x} onClick={() => send(x)} className="ai-chip min-h-8 text-[12.5px] rounded-full px-3 py-1 text-left">{x}</button>)}</div>}
        {msgs.map((m) => (
          <div key={m.id} className="space-y-1.5">
            {m.q && <div className="ml-auto max-w-[85%] w-fit bg-primary text-white text-[13px] rounded-2xl rounded-br-sm px-3 py-2">{m.q}</div>}
            <div className="ai-ans max-w-[98%] w-full border border-line text-[13px] rounded-2xl rounded-bl-sm px-3 py-2 whitespace-pre-line">
              {m.card ? <Suspense fallback={<div className="text-[13px]">{m.a.text}</div>}><AiCard card={m.card} /></Suspense> : m.a.text}
              {!m.card && m.a.table && m.a.table.rows.length > 0 && <table className="mt-2 w-full text-[12px]"><thead><tr>{m.a.table.head.map((h) => <th key={h} className="text-left text-muted font-medium pr-2">{h}</th>)}</tr></thead><tbody>{m.a.table.rows.map((r, j) => <tr key={j} className="border-t border-line">{r.map((c, k) => <td key={k} className="pr-2 py-0.5">{c}</td>)}</tr>)}</tbody></table>}
              {sp.supported && <div className="mt-1.5 -mb-0.5"><button type="button" onClick={() => { unlock(); if (sp.state.on && sp.state.id === m.id) { stop() } else { speakId.current = m.id; speak(m.a.text, m.id); setVs('speaking') } }} aria-label={sp.state.on && sp.state.id === m.id ? 'Dừng đọc' : 'Đọc câu trả lời'} className="inline-flex items-center gap-1 min-h-8 px-2 -ml-2 rounded-lg text-[12.5px] font-semibold text-primary hover:bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)]">{sp.state.on && sp.state.id === m.id ? <><Square className="w-3.5 h-3.5" fill="currentColor" />Dừng</> : <><Volume2 className="w-4 h-4" />Đọc lại</>}</button></div>}
            </div>
          </div>
        ))}
        {partial && <div className="ml-auto max-w-[85%] w-fit text-[13px] rounded-2xl rounded-br-sm px-3 py-2 border border-dashed border-primary/50 text-primary">{partial}…</div>}
        <div ref={end} />
      </div>
      {msgs.length > 0 && vs === 'idle' && <div className="flex gap-1.5 overflow-x-auto px-3 pb-1 scroll-thin">{sugg.map((x) => <button key={x} onClick={() => send(x)} className="ai-chip shrink-0 min-h-8 text-[12px] rounded-full px-2.5 py-1">{x}</button>)}</div>}
      {voice && mode !== 'none' && <div className="vo-dock flex flex-col items-center gap-1 pt-2.5 pb-1 border-t border-line">
        <VoiceOrb vs={vs} level={level} onClick={orbTap} big={msgs.length === 0} />
        <div className="text-[13px] font-semibold text-ink" role="status" aria-live="polite">{err || VS_LABEL[vs]}</div>
        <div className="text-[11.5px] text-muted h-4">{vs === 'listening' ? 'Nói xong em tự hiểu · bấm để dừng' : vs === 'speaking' ? 'Bấm để ngắt và hỏi tiếp' : vs === 'thinking' ? 'Bấm để huỷ' : ''}</div>
      </div>}
      <form onSubmit={(e) => { e.preventDefault(); send(q) }} className="flex items-center gap-2 p-3 border-t border-line">
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={isDrv ? 'Hoặc gõ: lương tháng này bao nhiêu?' : 'Hoặc gõ: tháng này xe nào lỗ nhất?'} aria-label="Câu hỏi cho trợ lý" />
        <button className="btn-primary px-3" aria-label="Gửi"><Send className="w-4 h-4" /></button>
      </form>
    </div>
  )
}
/** Trợ lý: mở từ nút nổi (neo góc phải dưới). Điện thoại → tấm trượt từ dưới lên. */
export default function AssistantPanel({ open, onClose, dockLeft = 228, from = 'menu' }: { open: boolean; onClose: () => void; dockLeft?: number; from?: 'menu' | 'fab' }) {
  const loc = useLocation(), ctx = loc.pathname.includes('/driver') ? undefined : pageCtx(loc.pathname), sp = useSpeech(), [cfg, setCfg] = useState(false)
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [open, onClose])
  if (!open) return null
  return (<>
    <div className="lg:hidden fixed inset-0 z-40 bg-black/35 fade-in" onClick={onClose} aria-hidden />
    <div role="dialog" aria-label="Trợ lý AI" style={{ ['--dock' as string]: dockLeft + 12 + 'px' }}
      className={`ai-panel fixed z-50 inset-x-0 bottom-0 h-[min(85svh,640px)] rounded-t-2xl lg:inset-x-auto ${from === 'fab' ? 'lg:right-5 lg:bottom-5' : 'lg:left-[var(--dock)] lg:bottom-3'} lg:w-[420px] lg:h-[min(640px,84vh)] lg:rounded-2xl shadow-2xl border border-line flex flex-col overflow-hidden fade-in safe-bottom`}>
      <div className="ai-head h-14 shrink-0 flex items-center gap-2 pl-4 pr-2 bg-gradient-to-r from-[#7b4ddb] to-[#1d6ff2] text-white"><Sparkles className="w-5 h-5 shrink-0" /><b className="text-[15px] whitespace-nowrap">Trợ lý {BRAND.name}</b><span className="flex-1 min-w-0" /><button type="button" onClick={() => { unlock(); sp.setAuto(!sp.auto) }} className="icon-btn !w-11 !h-11 shrink-0 rounded-full bg-white/15 hover:bg-white/25 text-white" aria-pressed={sp.auto} aria-label={sp.auto ? 'Tắt tiếng trợ lý' : 'Bật tiếng trợ lý'} title={sp.auto ? 'Đang tự đọc câu trả lời – bấm để tắt tiếng' : 'Đang tắt tiếng – bấm để bật'}>{sp.auto ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}</button><button onClick={() => { stop(); onClose() }} className="icon-btn !w-11 !h-11 shrink-0 ml-1 text-white" aria-label="Đóng"><X className="w-5 h-5" /></button></div>
      <AssistantChat compact ctx={ctx} voice cfgOpen={cfg} onCfg={setCfg} />
    </div>
  </>
  )
}
/** Nút nổi trợ lý – có trên mọi trang sau khi đăng nhập (chủ & nhân viên văn phòng). */
export function AssistantFab({ onClick, hidden }: { onClick: () => void; hidden?: boolean }) {
  // Khi đang cuộn xuống: nút lùi ra mép để không che nút/ô nhập; dừng cuộn ~0,9 giây là hiện lại
  const [away, setAway] = useState(false)
  useEffect(() => {
    let t = 0; const last = new WeakMap<EventTarget, number>()
    const on = (e: Event) => { const el = e.target as HTMLElement; if (el instanceof Element && el.closest('[role=dialog]')) return; const y = el.scrollTop ?? scrollY, p = last.get(el) ?? y; last.set(el, y); if (y > p + 2) setAway(true); clearTimeout(t); t = window.setTimeout(() => setAway(false), 900) }
    document.addEventListener('scroll', on, { capture: true, passive: true }); return () => { document.removeEventListener('scroll', on, { capture: true }); clearTimeout(t) }
  }, [])
  useEffect(() => { if (hidden) setAway(false) }, [hidden])
  if (hidden) return null
  return <button type="button" onClick={() => { unlock(); onClick() }} data-away={away || undefined} className="ai-fab fixed z-40 right-4 bottom-[calc(env(safe-area-inset-bottom)+16px)] lg:right-6 lg:bottom-6 w-12 h-12 lg:w-14 lg:h-14 rounded-full grid place-items-center text-white" aria-label="Mở trợ lý AI hỏi nhanh" title="Trợ lý AI – hỏi nhanh"><Sparkles className="w-6 h-6" /></button>
}
