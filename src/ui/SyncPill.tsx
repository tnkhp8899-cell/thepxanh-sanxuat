import { CloudOff, RefreshCw, Cloud } from 'lucide-react'
import { useEffect, useState } from 'react'
import { syncState, useDB } from '../core/store'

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
  return <span title={title} className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full">{kind === 'ok' ? <><Cloud className="w-3 h-3" />Đã đồng bộ {t}</> : kind === 'run' ? <><RefreshCw className="w-3 h-3 animate-spin" />Đang đồng bộ</> : <><CloudOff className="w-3 h-3" />{kind === 'off' ? 'Ngoại tuyến' : 'Chưa gửi được'}</>}</span>
}
