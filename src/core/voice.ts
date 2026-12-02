// Nghe câu hỏi bằng giọng nói (tiếng Việt).
// - Trình duyệt có sẵn nhận giọng (Chrome/Edge máy tính, Chrome Android): dùng luôn, tự dừng khi người nói ngừng.
// - iPhone/iPad (Safari, app trên màn hình chính) và trình duyệt không hỗ trợ: ghi âm ngắn, tự phát hiện im lặng,
//   gửi lên máy chủ để chuyển thành chữ.
import { call } from './api'

type SR = { lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number; start(): void; stop(): void; abort(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null; onspeechend?: (() => void) | null }
const SRC = () => (window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition
export const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export type Mode = 'browser' | 'server' | 'none'
export function voiceMode(): Mode {
  if (typeof window === 'undefined') return 'none'
  if (SRC() && !isIOS()) return 'browser'
  return typeof navigator.mediaDevices?.getUserMedia === 'function' && typeof MediaRecorder !== 'undefined' ? 'server' : 'none'
}
export interface Listen { stop(): void; cancel(): void }
export interface ListenCb { onLevel?(v: number): void; onPartial?(t: string): void; onProcessing?(): void; onDone(t: string): void; onError(msg: string): void }

export function listen(cb: ListenCb, mode = voiceMode()): Listen {
  if (mode === 'browser') return listenBrowser(cb)
  if (mode === 'server') return listenServer(cb)
  cb.onError('Máy này chưa hỗ trợ nói – vui lòng gõ câu hỏi'); return { stop() {}, cancel() {} }
}
function listenBrowser(cb: ListenCb): Listen {
  const C = SRC()!, r = new C(); let text = '', done = false, cancelled = false
  r.lang = 'vi-VN'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1
  r.onresult = (e) => { text = Array.from(e.results).map((x) => x[0].transcript).join(' ').trim(); cb.onPartial?.(text) }
  r.onerror = (e) => { if (done || cancelled) return; done = true; cb.onError(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Chưa cho phép dùng micro – bấm biểu tượng ổ khoá trên thanh địa chỉ để cho phép' : e.error === 'no-speech' ? 'Em chưa nghe rõ – bấm micro và nói lại nha' : e.error === 'network' ? 'Mất mạng – không nhận được giọng nói' : 'Không nghe được – thử lại hoặc gõ câu hỏi') }
  r.onend = () => { if (done || cancelled) return; done = true; if (text) cb.onDone(text); else cb.onError('Em chưa nghe rõ – bấm micro và nói lại nha') }
  // nhịp sóng giả lập (trình duyệt không cho đọc mức âm khi đang nhận giọng)
  const iv = window.setInterval(() => cb.onLevel?.(0.25 + Math.random() * 0.5), 120)
  const end = () => clearInterval(iv); const oe = r.onend; r.onend = () => { end(); oe?.() }
  try { r.start() } catch { end(); cb.onError('Không mở được micro') }
  return { stop: () => { try { r.stop() } catch { /* */ } }, cancel: () => { cancelled = true; end(); try { r.abort() } catch { /* */ } } }
}
function listenServer(cb: ListenCb): Listen {
  let stream: MediaStream | null = null, rec: MediaRecorder | null = null, ac: AudioContext | null = null, raf = 0, cancelled = false, stopped = false
  const chunks: BlobPart[] = []
  const cleanup = () => { cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); void ac?.close().catch(() => {}); stream = null; ac = null }
  const finish = () => { if (stopped) return; stopped = true; if (rec && rec.state !== 'inactive') rec.stop(); else cleanup() }
  // iPhone: AudioContext phải tạo ngay trong lần chạm
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  try { ac = new AC() } catch { ac = null }
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then((s) => {
    if (cancelled) { s.getTracks().forEach((t) => t.stop()); return }
    stream = s
    const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find((m) => MediaRecorder.isTypeSupported?.(m)) || ''
    rec = new MediaRecorder(s, mime ? { mimeType: mime } : undefined)
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
    rec.onstop = async () => {
      cleanup(); if (cancelled) return
      const blob = new Blob(chunks, { type: rec?.mimeType || mime || 'audio/mp4' })
      if (blob.size < 2500 || !heard) return cb.onError('Em chưa nghe rõ – bấm micro và nói lại nha')
      cb.onProcessing?.()
      try {
        const b64 = await new Promise<string>((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] || ''); fr.onerror = no; fr.readAsDataURL(blob) })
        const r = await call<{ text: string }>('POST', '/stt', { audio: b64, mime: blob.type }, { timeout: 30000 })
        if (cancelled) return
        if (r.text) cb.onDone(r.text); else cb.onError('Em chưa nghe rõ – bấm micro và nói lại nha')
      } catch (e) { if (!cancelled) cb.onError((e as Error).message || 'Không gửi được giọng nói') }
    }
    rec.start(250)
    // Tự phát hiện đã nói xong: có tiếng → im ~1,3 giây thì dừng; không nói gì 7 giây → dừng; tối đa 20 giây
    let heard = false, quietSince = 0, floor = 0.012
    const t0 = performance.now()
    if (ac) {
      void ac.resume?.()
      const src = ac.createMediaStreamSource(s), an = ac.createAnalyser(); an.fftSize = 1024; src.connect(an)
      const buf = new Float32Array(an.fftSize)
      const tick = () => {
        an.getFloatTimeDomainData(buf); let sum = 0; for (const v of buf) sum += v * v
        const rms = Math.sqrt(sum / buf.length), now = performance.now(); cb.onLevel?.(Math.min(1, rms * 9))
        if (now - t0 < 600) floor = Math.max(floor, rms * 1.6) // đo tiếng ồn nền lúc đầu
        if (rms > Math.max(0.02, floor * 1.4)) { heard = true; quietSince = 0 } else if (heard && !quietSince) quietSince = now
        if ((heard && quietSince && now - quietSince > 1300) || (!heard && now - t0 > 7000) || now - t0 > 20000) return finish()
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    } else { heard = true; window.setTimeout(finish, 6000) }
  }).catch((e: Error) => { cleanup(); if (!cancelled) cb.onError(e?.name === 'NotAllowedError' ? 'Chưa cho phép dùng micro – vào Cài đặt › Safari (hoặc trình duyệt) › Micro để cho phép' : 'Không mở được micro') })
  return { stop: () => { finish() }, cancel: () => { cancelled = true; if (rec && rec.state !== 'inactive') rec.stop(); cleanup() } }
}
