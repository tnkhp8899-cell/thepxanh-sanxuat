// App NV: báo sự cố (andon) – dừng máy, thiếu vật tư, chất lượng, an toàn. Quản đốc nhận chuông + thẻ đỏ, đóng khi xử lý xong.
import { useEffect, useState } from 'react'
import { Siren } from 'lucide-react'
import { sx } from '../../core/sx-api'
import { explainError, toast } from '../../ui/kit'

const LOAI: [string, string][] = [['dung-may', 'Dừng máy'], ['thieu-vat-tu', 'Thiếu vật tư'], ['chat-luong', 'Chất lượng'], ['an-toan', 'An toàn'], ['khac', 'Khác']]
const LY_DO = ['Hỏng cơ khí', 'Mất điện', 'Đứt dây', 'Chờ dây / vật tư', 'Đổi khuôn', 'Lỗi chất lượng']
type Ad = { id: string; loai: string; ly_do?: string; bat_dau: number; ket_thuc?: number; may_ma?: string }
export function SuCo({ may, lenhId }: { may: { id: string; ma: string; ten: string }[]; lenhId?: string }) {
  const [loai, setLoai] = useState('dung-may'), [mayId, setMay] = useState(''), [ly, setLy] = useState(''), [busy, setBusy] = useState(false), [ds, setDs] = useState<Ad[]>([])
  const tai = () => { sx.getPath<{ items: Ad[] }>('toi/andon').then((r) => setDs(r.items)).catch(() => {}) }
  useEffect(tai, [])
  const can = loai === 'dung-may' || loai === 'thieu-vat-tu'
  const gui = async () => {
    if (can && !mayId) return toast('Chọn máy', 'err')
    setBusy(true)
    try { await sx.postPath('toi/andon', { loai, may_id: mayId || undefined, ly_do: ly || undefined, lenh_id: lenhId || undefined }); toast('Đã báo – quản đốc nhận ngay'); setLy(''); tai() } catch (e) { toast(explainError(e), 'err') } finally { setBusy(false) }
  }
  return <section className="card p-4 space-y-2 border-l-[3px] border-l-[var(--bad)]">
    <b className="text-[15px] flex items-center gap-1.5"><Siren className="w-5 h-5 text-[var(--bad)]" />Báo sự cố</b>
    <div className="flex flex-wrap gap-1.5">{LOAI.map(([v, l]) => <button key={v} type="button" className={`btn-sm ${loai === v ? 'btn-primary' : 'btn-ghost'}`} style={loai === v ? { background: '#d9262c', borderColor: '#d9262c' } : undefined} onClick={() => setLoai(v)}>{l}</button>)}</div>
    <label className="block text-[13px]">Máy{can ? ' *' : ''}<select className="input mt-1" value={mayId} onChange={(e) => setMay(e.target.value)}><option value="">— chọn máy —</option>{may.map((m) => <option key={m.id} value={m.id}>{m.ma} · {m.ten}</option>)}</select></label>
    <label className="block text-[13px]">Lý do<input className="input mt-1" list="ly-do-andon" value={ly} onChange={(e) => setLy(e.target.value)} placeholder="vd Đứt dây" /><datalist id="ly-do-andon">{LY_DO.map((x) => <option key={x} value={x} />)}</datalist></label>
    <button type="button" disabled={busy} className="btn-primary w-full min-h-12 text-[15px]" style={{ background: "#d9262c", borderColor: "#d9262c" }} onClick={() => void gui()}>{busy ? 'Đang gửi…' : 'Báo ngay'}</button>
    {ds.length > 0 && <ul className="text-[13px] divide-y divide-line">{ds.map((a) => <li key={a.id} className="py-1 flex gap-2"><span className="flex-1">{a.may_ma ? a.may_ma + ' · ' : ''}{LOAI.find((x) => x[0] === a.loai)?.[1]}{a.ly_do ? ': ' + a.ly_do : ''}</span><span className={a.ket_thuc ? 'text-[var(--ok)]' : 'text-[var(--bad)] font-semibold'}>{a.ket_thuc ? 'Đã xử lý' : 'Đang chờ'}</span></li>)}</ul>}
  </section>
}
