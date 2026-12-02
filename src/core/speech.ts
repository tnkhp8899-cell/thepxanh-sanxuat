// Đọc to câu trả lời của trợ lý (tiếng Việt). Ưu tiên giọng miền Nam nếu máy có; người dùng chọn được giọng.
// Dùng giọng tiếng Việt có sẵn trên máy (Web Speech API) – miễn phí, chạy cả khi mất mạng nếu máy có giọng cài sẵn.
import { useEffect, useState } from 'react'
import { API, getToken } from './api'

/** 8 giọng miền Nam (4 nữ, 4 nam) qua máy chủ FleetPro → NÚT HOME. 'may' = giọng tiếng Việt có sẵn trên máy. */
export const SOUTH_VOICES = ['Thùy Dung', 'Thục Đoan', 'Mỹ Duyên', 'Kim Thanh', 'Adam', 'Thái Sơn', 'Minh Triết', 'Đức Trí'] as const
const K_SOUTH = 'fp-tts-south'
/** Luôn dùng giọng mặc định Thùy Dung (máy chủ), bỏ qua lựa chọn cũ đã lưu; lỗi/mất mạng → giọng tiếng Việt của máy. */
export const southVoice = (): string | null => 'Thùy Dung'
let southDownUntil = 0
export const southDown = () => Date.now() < southDownUntil
// iPhone: một thẻ âm thanh dùng chung, "mở khoá" trong lần chạm đầu → về sau tự phát được
let player: HTMLAudioElement | null = null
const SILENT = 'data:audio/mpeg;base64,SUQzBAAAAAAAIlRTU0UAAAAOAAADTGF2ZjYxLjcuMTAzAAAAAAAAAAAAAAD/84TAAAAAAAAAAAAASW5mbwAAAA8AAAAHAAACEAB0dHR0dHR0dHR0dHR0dIuLi4uLi4uLi4uLi4uLoqKioqKioqKioqKioqK6urq6urq6urq6urq6urrR0dHR0dHR0dHR0dHR0ejo6Ojo6Ojo6Ojo6Ojo//////////////////8AAAAATGF2YzYxLjE5AAAAAAAAAAAAAAAAJAQgAAAAAAAAAhAzzayVAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/8yTEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/8yTEIwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/8yTERgAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/8yTEaQAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/8yTEjAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/8yTErwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/8yTE0gAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU='
const audio = () => { if (!player) { player = new Audio(); player.setAttribute('playsinline', ''); player.preload = 'auto' } return player }
const cacheUrl = new Map<string, string>()
async function fetchSouth(text: string, v: string, ms = 20000): Promise<string> {
  const k = v + '|' + text, c = cacheUrl.get(k); if (c) return c
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms)
  try {
    const tok = getToken(), r = await fetch(`${API}/tts?t=${encodeURIComponent(text)}&v=${encodeURIComponent(v)}`, { headers: tok ? { authorization: 'Bearer ' + tok } : {}, signal: ctl.signal })
    if (!r.ok) throw new Error(String(r.status))
    const u = URL.createObjectURL(await r.blob()); cacheUrl.set(k, u); return u
  } finally { clearTimeout(tm) }
}

const K_VOICE = 'fp-tts-voice', K_AUTO = 'fp-tts-auto', K_RATE = 'fp-tts-rate'
const SOUTH = /(miền nam|mien nam|southern|south|sài gòn|sai gon|saigon|hcm|hồ chí minh|lannhi|linhsan|minhquang|ngoc ?huyen)/i
export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window
export const isSouthern = (v: SpeechSynthesisVoice) => SOUTH.test(v.name) || SOUTH.test(v.voiceURI)
export function viVoices(): SpeechSynthesisVoice[] {
  if (!ttsSupported()) return []
  return speechSynthesis.getVoices().filter((v) => /^vi([-_]|$)/i.test(v.lang))
}
/** Giọng sẽ dùng: giọng đã chọn → giọng miền Nam → giọng chất lượng cao (Enhanced/Premium/Natural/Online) → giọng vi-VN bất kỳ. */
export function pickVoice(): SpeechSynthesisVoice | undefined {
  const vs = viVoices(), saved = null as string | null // bỏ qua giọng máy đã chọn trước đây
  const score = (v: SpeechSynthesisVoice) => (isSouthern(v) ? 100 : 0) + (/(enhanced|premium|natural|neural|online)/i.test(v.name) ? 10 : 0) + (v.localService ? 2 : 0)
  return vs.find((v) => v.voiceURI === saved) ?? [...vs].sort((a, b) => score(b) - score(a))[0]
}
/** Đổi ký hiệu cho dễ nghe: 8.932.500đ → "8.932.500 đồng", km → ki-lô-mét, L/100km → lít trên 100 ki-lô-mét. */
export function speakable(t: string) {
  return t.replace(/L\/100\s?km/gi, ' lít trên 100 ki lô mét').replace(/(\d)\s?đ\b/g, '$1 đồng').replace(/(\d)\s?tr\b/g, '$1 triệu').replace(/(\d)\s?km\b/gi, '$1 ki lô mét').replace(/(\d)\s?g(\d{2})\b/g, '$1 giờ $2 phút')
    .replace(/[•·|→]/g, ', ').replace(/\s+/g, ' ').trim()
}
type St = { on: boolean; id: string | null }
let st: St = { on: false, id: null }
// Tự đọc câu trả lời: MẶC ĐỊNH BẬT; nút loa tắt/mở, nhớ theo từng máy
let autoOn = typeof localStorage === 'undefined' || localStorage.getItem(K_AUTO) !== '0'
const autoSubs = new Set<(b: boolean) => void>()
export const autoRead = () => autoOn
export function setAutoRead(b: boolean) { autoOn = b; localStorage.setItem(K_AUTO, b ? '1' : '0'); if (!b) stop(); autoSubs.forEach((f) => f(b)) }
const subs = new Set<(s: St) => void>()
const set = (s: St) => { st = s; subs.forEach((f) => f(s)) }
let gen = 0
export function stop() { gen++; try { speechSynthesis?.cancel() } catch { /* */ } try { if (player && !player.paused) player.pause() } catch { /* */ } set({ on: false, id: null }) }
/** iPhone: "mở khoá" giọng đọc ngay trong lần chạm, để lát nữa (sau khi nghe xong) được tự đọc câu trả lời. */
export function unlock() { try { const a = audio(); if (a.paused && !a.src.startsWith('blob:')) { a.src = SILENT; void a.play().catch(() => {}) } } catch { /* */ } try { if (!ttsSupported()) return; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'vi-VN'; speechSynthesis.speak(u) } catch { /* */ } }
export const speakingNow = () => st.on
/** Đọc to. Gọi TRỰC TIẾP trong sự kiện chạm/bấm (iPhone chỉ cho phát tiếng khi người dùng vừa chạm). */
export function speak(text: string, id = 'x') {
  if (st.on && st.id === id) return stop()
  stop()
  const t = speakable(text), v = southVoice()
  if (v && !southDown() && navigator.onLine) { void southSpeak(t, v, id); return }
  webSpeak(t, id)
}
/** Đọc bằng giọng miền Nam: chia câu ≤ 380 ký tự, tải trước câu kế tiếp; lỗi/quá lâu → giọng của máy (5 phút sau thử lại). */
async function southSpeak(t: string, v: string, id: string) {
  const my = gen, parts: string[] = []
  for (const x of t.match(/[^.!?;\n]+[.!?;\n]?/g) ?? [t]) { const y = x.trim(); if (!y) continue; if (parts.length && (parts[parts.length - 1] + ' ' + y).length <= 380) parts[parts.length - 1] += ' ' + y; else parts.push(y.slice(0, 380)) }
  set({ on: true, id })
  try {
    let next = fetchSouth(parts[0], v)
    for (let i = 0; i < parts.length; i++) {
      const url = await next; if (my !== gen) return
      if (i + 1 < parts.length) next = fetchSouth(parts[i + 1], v)
      const a = audio(); a.src = url
      await new Promise<void>((ok, no) => { a.onended = () => ok(); a.onerror = () => no(new Error('play')); a.play().catch(no) })
      if (my !== gen) return
    }
    set({ on: false, id: null })
  } catch {
    if (my !== gen) return
    southDownUntil = Date.now() + 5 * 60e3
    const rest = parts.join(' '); webSpeak(rest, id)
  }
}
function webSpeak(t: string, id: string) {
  if (!ttsSupported()) return
  // Câu dài: chia đoạn ngắn (Chrome Android/iOS hay ngắt khi câu > ~200 ký tự)
  const parts = t.match(/[^.!?;:\n]+[.!?;:\n]?/g)?.map((x) => x.trim()).filter(Boolean) ?? [t]
  const v = pickVoice(), rate = Number(localStorage.getItem(K_RATE) || '1')
  set({ on: true, id })
  parts.forEach((p, i) => {
    const u = new SpeechSynthesisUtterance(p); u.lang = v?.lang || 'vi-VN'; if (v) u.voice = v; u.rate = rate; u.pitch = 1
    if (i === parts.length - 1) { u.onend = () => set({ on: false, id: null }); u.onerror = () => set({ on: false, id: null }) }
    speechSynthesis.speak(u)
  })
}
export function useSpeech() {
  const [s, setS] = useState(st), [voices, setVoices] = useState<SpeechSynthesisVoice[]>(viVoices())
  const [southV, setSouthV] = useState<string | null>(southVoice), [auto, setAuto] = useState(autoOn), [voice, setVoice] = useState(() => localStorage.getItem(K_VOICE) || '')
  useEffect(() => { subs.add(setS); autoSubs.add(setAuto); return () => { subs.delete(setS); autoSubs.delete(setAuto) } }, [])
  useEffect(() => {
    if (!ttsSupported()) return
    const up = () => setVoices(viVoices()); up(); speechSynthesis.addEventListener?.('voiceschanged', up)
    return () => speechSynthesis.removeEventListener?.('voiceschanged', up)
  }, [])
  return {
    state: s, voices, auto, supported: ttsSupported() || typeof Audio !== 'undefined',
    current: southV && !southDown() ? `${southV} (miền Nam)` : (voices.find((v) => v.voiceURI === voice) ?? pickVoice())?.name,
    setAuto: setAutoRead,
    setVoice: (uri: string) => { localStorage.setItem(K_VOICE, uri); setVoice(uri) },
    voice,
    south: southV, setSouth: (v: string | null) => { localStorage.setItem(K_SOUTH, v ?? 'may'); setSouthV(v) },
  }
}
