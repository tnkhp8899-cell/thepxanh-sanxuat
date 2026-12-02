// Quản trị: danh sách luồng chat với từng lái xe / nhân viên + khung chat. Mở thẳng 1 luồng bằng ?d=<mã lái xe>.
import { useSearchParams } from 'react-router'
import { ArrowLeft, MessageCircle } from 'lucide-react'
import { useOwnerCtx } from '../../apps/owner/ctx'
import ChatThread from './ChatThread'
import { threads } from './service'

const ago = (ms: number) => { const m = Math.round((Date.now() - ms) / 6e4); return m < 1 ? 'vừa xong' : m < 60 ? `${m} phút` : m < 1440 ? `${Math.round(m / 60)} giờ` : `${Math.round(m / 1440)} ngày` }
export default function OwnerChat() {
  const { s, user } = useOwnerCtx(), [sp, setSp] = useSearchParams(), cur = sp.get('d') ?? ''
  const th = threads(s), seen = new Set(th.map((t) => t.driverId))
  const rows = [...th.map((t) => ({ d: s.drivers.find((x) => x.id === t.driverId), t })), ...s.drivers.filter((d) => !seen.has(d.id)).map((d) => ({ d, t: undefined }))].filter((r) => r.d)
  const open = (id: string) => { const n = new URLSearchParams(sp); if (id) n.set('d', id); else n.delete('d'); setSp(n, { replace: true }) }
  const sel = s.drivers.find((d) => d.id === cur)
  return (
    <div className="card overflow-hidden grid lg:grid-cols-[320px_1fr] h-[min(72svh,680px)]" data-testid="owner-chat">
      <div className={`border-r border-line overflow-auto scroll-thin ${sel ? 'hidden lg:block' : ''}`}>
        <div className="px-3 py-2.5 text-[13px] text-muted border-b border-line">Tin nhắn lái xe / nhân viên gửi sẽ hiện ở đây, kèm âm báo.</div>
        {!rows.length && <p className="p-6 text-center text-muted text-[13.5px]">Chưa có lái xe nào.</p>}
        {rows.map(({ d, t }) => <button key={d!.id} type="button" onClick={() => open(d!.id)} className={`w-full text-left flex items-center gap-2.5 px-3 py-2.5 min-h-14 border-b border-line/60 ${cur === d!.id ? 'bg-[color-mix(in_srgb,var(--primary)_10%,transparent)]' : ''}`}>
          <span className="w-9 h-9 rounded-full text-white grid place-items-center font-bold shrink-0" style={{ background: d!.avatarColor || '#1d6ff2' }}>{d!.name.charAt(0).toUpperCase()}</span>
          <span className="flex-1 min-w-0"><b className="block text-ink text-[14px] truncate">{d!.name}</b><span className="block text-[12.5px] text-muted truncate">{t ? `${t.last.from === 'staff' ? 'Bạn: ' : ''}${t.last.text || '[Ảnh]'}` : 'Chưa nhắn tin'}</span></span>
          <span className="flex flex-col items-end gap-1 shrink-0">{t && <span className="text-[11px] text-muted">{ago(t.last.at)}</span>}{t && t.unread > 0 && <span className="min-w-5 h-5 px-1 rounded-full bg-[var(--bad)] text-white text-[11px] font-bold grid place-items-center">{t.unread}</span>}</span>
        </button>)}
      </div>
      {sel ? <div className="flex flex-col min-h-0">
        <div className="h-12 shrink-0 flex items-center gap-2 px-2 border-b border-line"><button type="button" className="icon-btn lg:hidden" aria-label="Quay lại danh sách" onClick={() => open('')}><ArrowLeft className="w-5 h-5" /></button><b className="text-ink text-[15px]">{sel.name}</b><span className="text-[12.5px] text-muted">{sel.phone}</span></div>
        <ChatThread s={s} driverId={sel.id} side="staff" me={user.name} meId={user.id} other={sel.name} className="flex-1" />
      </div> : <div className="hidden lg:flex items-center justify-center text-muted text-[14px] gap-2"><MessageCircle className="w-5 h-5" />Chọn một lái xe để xem tin nhắn</div>}
    </div>
  )
}
