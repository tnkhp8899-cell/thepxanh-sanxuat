// Bộ chọn công ty trên đầu trang (đa công ty). Chỉ hiện khi người dùng vào được từ 2 công ty, hoặc là chủ (để thêm công ty).
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Building2, Check, ChevronDown, Settings2 } from 'lucide-react'
import { chonCongTy, dsCongTy, type CongTy } from '../core/cong-ty'
import { toast, explainError } from './kit'

export default function CongTyChon({ chu, tenHienTai }: { chu: boolean; tenHienTai: string }) {
  const [ds, setDs] = useState<CongTy[]>([]), [cur, setCur] = useState(''), [mo, setMo] = useState(false), [busy, setBusy] = useState(false), nav = useNavigate()
  useEffect(() => { dsCongTy().then((r) => { setDs(r.items); setCur(r.hien_tai) }).catch(() => {}) }, [])
  if (ds.length < 2 && !chu) return null
  const ten = ds.find((c) => c.id === cur)?.ten ?? tenHienTai
  const chon = async (id: string) => { if (id === cur) return setMo(false); setBusy(true); try { await chonCongTy(id) } catch (e) { toast(explainError(e), 'err'); setBusy(false) } }
  return <div className="relative min-w-0 shrink-0">
    <button type="button" onClick={() => setMo(!mo)} aria-expanded={mo} aria-label="Chọn công ty" disabled={busy} className="flex items-center gap-1.5 min-h-11 px-2 rounded-xl hover:bg-bg max-w-[30vw] sm:max-w-[260px]">
      <Building2 className="w-[18px] h-[18px] text-primary shrink-0" /><span className="truncate text-[12.5px] font-semibold">{ten}</span><ChevronDown className="w-4 h-4 shrink-0" />
    </button>
    {mo && <div className="glass pop absolute left-0 mt-2 w-72 max-w-[90vw] rounded-2xl p-1.5 z-50 text-sm" role="menu">
      <div className="px-3 py-1.5 text-[12px] text-muted">Công ty đang xem – mỗi công ty sổ sách riêng</div>
      {ds.map((c) => <button key={c.id} type="button" role="menuitem" onClick={() => chon(c.id)} className="w-full text-left px-3 min-h-11 rounded-xl hover:bg-bg flex items-center gap-2">
        {c.id === cur ? <Check className="w-4 h-4 text-primary" /> : <span className="w-4" />}<span className="min-w-0 flex-1"><span className="block truncate font-medium">{c.ten}</span>{c.mst && <span className="block text-[11.5px] text-muted">MST {c.mst}</span>}</span></button>)}
      {chu && <button type="button" onClick={() => { setMo(false); nav('/owner/cong-ty', { viewTransition: true }) }} className="w-full text-left px-3 min-h-11 rounded-xl hover:bg-bg flex items-center gap-2 border-t border-line mt-1"><Settings2 className="w-4 h-4" />Quản lý các công ty</button>}
    </div>}
  </div>
}
