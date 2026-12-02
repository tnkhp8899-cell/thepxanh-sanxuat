// Khung chat 1 luồng (dùng chung cho app lái xe và app quản trị).
import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Send } from 'lucide-react'
import type { Scoped } from '../../core/store'
import type { ChatMsg } from '../../core/types'
import { Photo, toast } from '../../ui/kit'
import PhotoPicker from '../../ui/PhotoPicker'
import { markRead, sendChat } from './service'

const t2 = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` }
export default function ChatThread({ s, driverId, side, me, meId, other, className = '' }: { s: Scoped; driverId: string; side: ChatMsg['from']; me: string; meId?: string; other: string; className?: string }) {
  const list = s.chats.filter((c) => c.driverId === driverId).sort((a, b) => a.at - b.at)
  const [text, setText] = useState(''), [ph, setPh] = useState<string[]>([]), [pick, setPick] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); markRead(s, driverId, side) }, [list.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const send = () => {
    if (!text.trim() && !ph.length) return
    sendChat(s, { driverId, from: side, byName: me, byUserId: meId, text, photoIds: ph }); setText(''); setPh([]); setPick(false)
    if (!navigator.onLine) toast('Đã lưu tin – sẽ gửi khi có mạng')
  }
  return (
    <div className={`flex flex-col min-h-0 ${className}`} data-testid="chat-thread">
      <div className="flex-1 min-h-0 overflow-auto scroll-thin px-3 py-2 space-y-2">
        {!list.length && <p className="text-center text-muted text-[13.5px] py-8">Chưa có tin nhắn. Gửi tin cho {other} – có thể kèm ảnh hoá đơn, ảnh xe.</p>}
        {list.map((c) => { const mine = c.from === side; return (
          <div key={c.id} className={`max-w-[85%] w-fit ${mine ? 'ml-auto' : ''}`}>
            <div className={`rounded-2xl px-3 py-2 text-[14px] whitespace-pre-wrap break-words ${mine ? 'bg-primary text-white rounded-br-sm' : 'bg-[color-mix(in_srgb,var(--line)_60%,transparent)] text-ink rounded-bl-sm'}`}>
              {!mine && <b className="block text-[12px] opacity-80">{c.byName}</b>}
              {c.text}
              {!!c.photoIds?.length && <div className="grid grid-cols-2 gap-1 mt-1.5">{c.photoIds.map((p) => <Photo key={p} id={p} className="w-full aspect-square rounded-lg" alt="Ảnh gửi kèm" />)}</div>}
            </div>
            <div className={`text-[11px] text-muted mt-0.5 ${mine ? 'text-right' : ''}`}>{t2(c.at)}{mine ? (c.readAt ? ' · Đã xem' : c.synced === false ? ' · Đang gửi' : ' · Đã gửi') : ''}</div>
          </div>) })}
        <div ref={end} />
      </div>
      {pick && <div className="px-3 pt-2 border-t border-line"><PhotoPicker ids={ph} onChange={setPh} label="Chụp / chọn ảnh" max={4} /></div>}
      <form className="flex items-end gap-2 p-2.5 border-t border-line" onSubmit={(e) => { e.preventDefault(); send() }}>
        <button type="button" className="icon-btn shrink-0" aria-label="Gửi kèm ảnh" aria-pressed={pick} onClick={() => setPick(!pick)}><ImagePlus className="w-6 h-6 text-primary" />{ph.length > 0 && <span className="absolute top-1 right-1 text-[10px] font-bold text-primary">{ph.length}</span>}</button>
        <textarea className="input flex-1 !min-h-11 max-h-28 resize-none py-2.5" rows={1} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Nhắn cho ${other}…`} aria-label="Nội dung tin nhắn" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
        <button type="submit" className="btn-primary shrink-0 !min-h-11 px-3.5" aria-label="Gửi tin nhắn" disabled={!text.trim() && !ph.length}><Send className="w-5 h-5" /></button>
      </form>
    </div>
  )
}
