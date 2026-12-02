// Chọn ngân hàng: danh sách NAPAS/VietQR đầy đủ có logo, gõ để tìm (tên, mã, BIN, tên đầy đủ, không cần dấu).
import { useMemo, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { BANKS, bankOf } from '../core/vietqr'

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
export const BankLogo = ({ bin, className = 'w-9 h-9' }: { bin?: string; className?: string }) => {
  const b = bankOf(bin); const [bad, setBad] = useState(false)
  return b && !bad ? <img src={b.logo} alt="" loading="lazy" className={`${className} object-contain rounded-md bg-white border border-line shrink-0`} onError={() => setBad(true)} /> : <span className={`${className} rounded-md bg-[var(--color-line)] shrink-0 grid place-items-center text-[10px] font-bold`}>{b?.code.slice(0, 4) ?? '?'}</span>
}
export default function BankPicker({ value, onChange }: { value: string; onChange: (bin: string) => void }) {
  const [q, setQ] = useState(''), cur = bankOf(value)
  const list = useMemo(() => { const k = fold(q.trim()); return BANKS.filter((b) => !k || fold(`${b.name} ${b.code} ${b.bin} ${b.full}`).includes(k)) }, [q])
  return (
    <div className="space-y-1.5">
      {cur && <div className="flex items-center gap-2 p-2 rounded-xl border-2 border-primary"><BankLogo bin={cur.bin} /><span className="min-w-0 flex-1"><b className="block text-[14px]">{cur.name}</b><span className="block text-[11.5px] text-muted truncate">{cur.full}</span></span><Check className="w-5 h-5 text-primary" /></div>}
      <label className="relative block"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Tìm trong ${BANKS.length} ngân hàng (VD: vcb, techcom, mb…)`} aria-label="Tìm ngân hàng" /></label>
      <ul role="listbox" aria-label="Danh sách ngân hàng" className="max-h-[260px] overflow-auto scroll-thin rounded-xl border border-line divide-y divide-line/70">
        {list.map((b) => <li key={b.bin} role="option" aria-selected={b.bin === value}><button type="button" className={`w-full text-left flex items-center gap-2 px-2 py-1.5 min-h-11 ${b.bin === value ? 'bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)]' : ''}`} onClick={() => { onChange(b.bin); setQ('') }}>
          <BankLogo bin={b.bin} className="w-8 h-8" /><span className="min-w-0 flex-1"><b className="block text-[13.5px]">{b.name} <span className="text-muted font-normal">({b.code})</span></b><span className="block text-[11.5px] text-muted truncate">{b.full}</span></span></button></li>)}
        {!list.length && <li className="p-3 text-center text-muted text-[13px]">Không tìm thấy ngân hàng</li>}
      </ul>
    </div>
  )
}
