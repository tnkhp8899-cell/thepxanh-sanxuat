import { useNavigate } from 'react-router'
import { ArrowLeft, CloudOff, RefreshCw, Cloud } from 'lucide-react'
import { useEffect, useState } from 'react'
import { syncState, useDB } from '../../core/store'
import { ThemeButton } from '../../ui/kit'

export function Header({ title, back }: { title: string; back?: boolean }) {
  const nav = useNavigate()
  return (
    <div className="safe-top sticky top-0 z-30 glass-bar"><div className="h-14 flex items-center justify-center relative px-14">
      {back && <button onClick={() => nav(-1)} className="absolute left-1.5 top-1.5 icon-btn" aria-label="Quay lại"><ArrowLeft className="w-6 h-6 text-ink" /></button>}
      <h1 className="text-[19px] font-bold text-ink truncate">{title}</h1>
      <div className="absolute right-1.5 top-1.5"><ThemeButton /></div>
    </div></div>
  )
}
export function useOnline() {
  const [on, setOn] = useState(navigator.onLine)
  useEffect(() => { const a = () => setOn(true), b = () => setOn(false); addEventListener('online', a); addEventListener('offline', b); return () => { removeEventListener('online', a); removeEventListener('offline', b) } }, [])
  return on
}
export function SyncPill({ compact = false }: { compact?: boolean }) {
  const online = useOnline(); const st = useDB(() => syncState()); const n = st.pending
  const t = st.lastOk ? new Date(st.lastOk).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''
  const kind = !online ? 'off' : st.lastErr ? 'err' : n || st.hint || !st.lastOk ? 'run' : 'ok'
  const title = kind === 'off' ? 'Ngoại tuyến – dữ liệu lưu trên máy, tự gửi khi có mạng' : kind === 'err' ? 'Chưa gửi được: ' + st.lastErr : kind === 'run' ? 'Đang đồng bộ với máy chủ' : `Đã đồng bộ lúc ${t}`
  if (compact) return <span title={title} role="status" aria-label={title} className="flex items-center gap-1 text-[11px]">{kind === 'ok' ? <Cloud className="w-5 h-5 text-[#22a447]" /> : kind === 'run' ? <RefreshCw className="w-5 h-5 text-primary animate-spin" /> : <><CloudOff className="w-5 h-5 text-[#c25e0c]" /><span className="text-[#c25e0c]">{n || ''}</span></>}</span>
  if (kind === 'off') return <span title={title} className="inline-flex items-center gap-1 text-[11px] bg-[#fff3e6] text-[#c25e0c] px-2 py-0.5 rounded-full"><CloudOff className="w-3 h-3" />Ngoại tuyến{n ? ` · ${n} chờ gửi` : ''}</span>
  if (kind === 'err') return <span title={title} className="inline-flex items-center gap-1 text-[11px] bg-[#fff3e6] text-[#c25e0c] px-2 py-0.5 rounded-full"><CloudOff className="w-3 h-3" />Chưa gửi được{n ? ` · ${n} chờ` : ''}</span>
  if (kind === 'run') return <span title={title} className="inline-flex items-center gap-1 text-[11px] bg-[#e8f0ff] text-primary px-2 py-0.5 rounded-full"><RefreshCw className="w-3 h-3 animate-spin" />Đang đồng bộ{n ? ` ${n}` : ''}</span>
  return <span title={title} className="inline-flex items-center gap-1 text-[11px] bg-[#e7f6ec] text-[#15803d] px-2 py-0.5 rounded-full"><Cloud className="w-3 h-3" />Đã đồng bộ {t}</span>
}
export function Flash({ msg }: { msg: string }) {
  if (!msg) return null
  return <div className="fixed z-50 left-1/2 -translate-x-1/2 bottom-24 bg-ink text-white text-sm px-4 py-2.5 rounded-xl shadow-lg max-w-[90%] text-center fade-in">{msg}</div>
}
export function useFlash() { const [m, setM] = useState(''); useEffect(() => { if (m) { const t = setTimeout(() => setM(''), 2600); return () => clearTimeout(t) } }, [m]); return [m, setM] as const }

/** Lái xe chưa được giao xe: hướng dẫn rõ ràng thay vì màn hình trống. */
export function NoVehicle({ title }: { title: string }) {
  return <div><Header title={title} back /><div className="px-3.5"><div className="card p-5 mt-2 text-center"><p className="font-semibold text-ink text-[16px]">Bạn chưa được giao xe</p><p className="text-[13.5px] text-muted mt-1">Nhờ chủ xe hoặc điều xe giao xe cho bạn (trên máy văn phòng: Lái xe › Danh sách › chọn tên bạn › Giao xe). Có xe rồi bạn ghi chi phí, báo sự cố cho xe đó.</p></div></div></div>
}
